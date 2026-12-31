import * as THREE from 'three';
import { WeatherType } from './types';

export interface EnvironmentRig {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rainPoints: THREE.Points;
  update: (
    dt: number,
    timeHour: number,
    weather: WeatherType,
    focusPos: THREE.Vector3,
    rainMaxParticles: number,
  ) => { nightFactor: number; rainFactor: number };
  dispose: () => void;
}

export function createEnvironmentRig(scene: THREE.Scene, isSoftwareGl: boolean): EnvironmentRig {
  const group = new THREE.Group();

  // Warm key directional light (sun / moon) following train focus for crisp local shadows
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.2);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 260;
  sunLight.shadow.camera.left = -85;
  sunLight.shadow.camera.right = 85;
  sunLight.shadow.camera.top = 85;
  sunLight.shadow.camera.bottom = -85;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  group.add(sunLight, sunLight.target);

  // Cool sky / warm ground hemisphere fill (never flat white ambient alone)
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x3b4252, 0.85);
  group.add(hemiLight);

  // Soft rim fill opposite sun
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
  rimLight.position.set(-80, 60, -80);
  group.add(rimLight);

  // Visible Sun & Moon discs
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(28, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff7cc, fog: false }),
  );
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(18, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false }),
  );
  group.add(sunDisc, moonDisc);

  // Horizon-matched FogExp2
  const fog = new THREE.FogExp2(0x9abde0, 0.0012);
  scene.fog = fog;
  scene.background = new THREE.Color(0x88b5e0);

  // Procedural Rain particle system centered around the camera/train
  const maxDrops = 1650;
  const rainGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(maxDrops * 3);
  for (let i = 0; i < maxDrops; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 90;
    positions[i * 3 + 1] = Math.random() * 55;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xcbd5e1,
    size: 0.36,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  group.add(rainPoints);

  const skyColor = new THREE.Color();
  const daySky = new THREE.Color(0x7cb0de);
  const dawnSky = new THREE.Color(0xe69c75);
  const duskSky = new THREE.Color(0xd97b54);
  const nightSky = new THREE.Color(0x0b1324);
  const cloudySky = new THREE.Color(0x7a8899);
  const rainySky = new THREE.Color(0x3a4656);
  const fogSky = new THREE.Color(0x9aa5b1);

  const update = (
    dt: number,
    timeHour: number,
    weather: WeatherType,
    focusPos: THREE.Vector3,
    rainMaxParticles: number,
  ): { nightFactor: number; rainFactor: number } => {
    const h = ((timeHour % 24) + 24) % 24;
    // Sun elevation angle (-1 midnight .. +1 noon)
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunElev = Math.sin(sunAngle);
    const isDay = sunElev > 0;
    const nightFactor = THREE.MathUtils.clamp(1 - THREE.MathUtils.smoothstep(sunElev, -0.18, 0.25), 0, 1);

    // Base sky color by time of day
    if (h >= 5 && h < 7.5) {
      const t = (h - 5) / 2.5;
      skyColor.copy(nightSky).lerp(dawnSky, THREE.MathUtils.clamp(t * 1.4, 0, 1)).lerp(daySky, Math.max(0, t - 0.35) / 0.65);
    } else if (h >= 7.5 && h < 16.5) {
      skyColor.copy(daySky);
    } else if (h >= 16.5 && h < 19.2) {
      const t = (h - 16.5) / 2.7;
      skyColor.copy(daySky).lerp(duskSky, Math.min(1, t * 1.5)).lerp(nightSky, Math.max(0, t - 0.45) / 0.55);
    } else {
      skyColor.copy(nightSky);
    }

    // Blend sky for weather
    let rainFactor = 0;
    let fogDensity = 0.00085 + nightFactor * 0.0004;
    if (weather === 'berawan') {
      skyColor.lerp(cloudySky, 0.35 * (1 - nightFactor * 0.65));
      fogDensity = 0.0012;
    } else if (weather === 'mendung') {
      skyColor.lerp(cloudySky, 0.68 * (1 - nightFactor * 0.5));
      fogDensity = 0.0018;
    } else if (weather === 'hujan') {
      rainFactor = 1;
      skyColor.lerp(rainySky, 0.78 * (1 - nightFactor * 0.35));
      fogDensity = 0.0028;
    } else if (weather === 'kabut') {
      skyColor.lerp(fogSky, 0.72 * (1 - nightFactor * 0.4));
      fogDensity = 0.0046;
    }

    (scene.background as THREE.Color).copy(skyColor);
    fog.color.copy(skyColor);
    fog.density = fogDensity;

    // Position sun & moon relative to focusPos
    const sunDist = 140;
    const skyR = 950;
    const sx = Math.cos(sunAngle);
    const sy = Math.sin(sunAngle);
    sunDisc.visible = sy > -0.08 && rainFactor < 0.8 && weather !== 'mendung';
    sunDisc.position.set(focusPos.x + sx * skyR, Math.max(-40, sy * skyR), focusPos.z - 320);

    moonDisc.visible = sy < 0.15;
    moonDisc.position.set(focusPos.x - sx * skyR, Math.max(-40, -sy * skyR), focusPos.z - 320);

    if (isDay) {
      sunLight.position.set(focusPos.x + sx * sunDist, Math.max(30, sy * sunDist), focusPos.z + 65);
      sunLight.color.set(h < 7.2 || h > 16.8 ? 0xffb380 : 0xfff6e0);
      sunLight.intensity = THREE.MathUtils.lerp(2.3, 0.9, rainFactor * 0.85 + (weather === 'mendung' ? 0.55 : 0));
      hemiLight.color.set(weather === 'hujan' ? 0x64748b : 0x93c5fd);
      hemiLight.groundColor.set(0x3f4752);
      hemiLight.intensity = THREE.MathUtils.lerp(0.9, 0.52, rainFactor * 0.5);
    } else {
      sunLight.position.set(focusPos.x - sx * sunDist, 95, focusPos.z + 65);
      sunLight.color.set(0x9bb8eb);
      sunLight.intensity = 0.42;
      hemiLight.color.set(0x1e293b);
      hemiLight.groundColor.set(0x0f172a);
      hemiLight.intensity = 0.34;
    }
    sunLight.target.position.copy(focusPos);

    // Rain animation
    rainPoints.visible = rainFactor > 0.05;
    if (rainPoints.visible) {
      rainPoints.position.set(focusPos.x, focusPos.y - 12, focusPos.z);
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const active = Math.min(maxDrops, rainMaxParticles);
      rainGeo.setDrawRange(0, active);
      for (let i = 0; i < active; i++) {
        let py = arr[i * 3 + 1] - 34 * dt;
        if (py < -8) {
          py = 46;
          arr[i * 3] = (Math.random() - 0.5) * 90;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 90;
        }
        arr[i * 3 + 1] = py;
      }
      posAttr.needsUpdate = true;
    }

    return { nightFactor, rainFactor };
  };

  return {
    group,
    sunLight,
    hemiLight,
    rainPoints,
    update,
    dispose: () => {
      rainGeo.dispose();
      rainMat.dispose();
      sunDisc.geometry.dispose();
      (sunDisc.material as THREE.Material).dispose();
      moonDisc.geometry.dispose();
      (moonDisc.material as THREE.Material).dispose();
    },
  };
}
