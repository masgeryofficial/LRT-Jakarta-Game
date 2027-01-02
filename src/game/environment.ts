import * as THREE from 'three';
import { GraphicsQuality, LightingMode, WeatherType } from './types';

export interface EnvironmentRig {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rainPoints: THREE.Points;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  update: (
    dt: number,
    timeHour: number,
    weather: WeatherType,
    focusPos: THREE.Vector3,
    rainMaxParticles: number,
    renderer?: THREE.WebGLRenderer,
    reflectionsEnabled?: boolean,
    lightingMode?: LightingMode,
  ) => { nightFactor: number; rainFactor: number };
  dispose: () => void;
}

export function createEnvironmentRig(scene: THREE.Scene, isSoftwareGl: boolean): EnvironmentRig {
  const group = new THREE.Group();

  // Warm key directional light following train focus for crisp local shadows
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.25);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(isSoftwareGl ? 512 : 1024, isSoftwareGl ? 512 : 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 280;
  sunLight.shadow.camera.left = -95;
  sunLight.shadow.camera.right = 95;
  sunLight.shadow.camera.top = 95;
  sunLight.shadow.camera.bottom = -95;
  sunLight.shadow.bias = -0.0007;
  sunLight.shadow.normalBias = 0.05;
  group.add(sunLight, sunLight.target);

  // Cool sky / warm ground hemisphere fill
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x3b4252, 0.85);
  group.add(hemiLight);

  // Soft rim fill opposite sun
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.48);
  rimLight.position.set(-80, 60, -80);
  group.add(rimLight);

  // Night Sky Gradient Dome + Starfield (radius < low drawDistance 950 so never clipped!)
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    transparent: true,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x060c1a) },
      uMid: { value: new THREE.Color(0x10203d) },
      uHorizon: { value: new THREE.Color(0x1d3458) },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform float uOpacity;
      varying vec3 vLocalPos;
      void main() {
        float h = clamp(normalize(vLocalPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
        col = mix(col, uZenith, smoothstep(0.28, 0.88, h));
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(810, 20, 14), skyDomeMat);
  skyDome.renderOrder = -2;
  group.add(skyDome);

  // Static nocturnal starfield across upper dome
  const starCount = 560;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.12 + Math.random() * 0.88);
    const r = 785;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe2ecff,
    size: 2.3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    sizeAttenuation: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.renderOrder = -1;
  starPoints.frustumCulled = false;
  group.add(starPoints);

  // Visible Sun & Moon discs + subtle lunar halo
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(24, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff7cc, fog: false }),
  );
  const moonGroup = new THREE.Group();
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(16, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xf1f5f9, fog: false }),
  );
  const moonHalo = new THREE.Mesh(
    new THREE.RingGeometry(17, 32, 24),
    new THREE.MeshBasicMaterial({
      color: 0xbfdbfe,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );
  moonGroup.add(moonDisc, moonHalo);
  group.add(sunDisc, moonGroup);

  // Horizon-matched FogExp2
  const fog = new THREE.FogExp2(0x9abde0, 0.0012);
  scene.fog = fog;
  scene.background = new THREE.Color(0x88b5e0);

  // Procedural PMREM environment map generator for real metallic clearcoat & window glass reflections!
  let pmremGen: THREE.PMREMGenerator | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;
  let lastEnvKey = '';
  const envScene = new THREE.Scene();
  const envSkyMat = new THREE.MeshBasicMaterial({ color: 0x87b6e0, side: THREE.BackSide });
  const envGroundMat = new THREE.MeshBasicMaterial({ color: 0x454e59 });
  const envSunMat = new THREE.MeshBasicMaterial({ color: 0xfff8db });
  const envDome = new THREE.Mesh(new THREE.SphereGeometry(20, 14, 10), envSkyMat);
  const envFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), envGroundMat);
  envFloor.rotation.x = -Math.PI / 2;
  envFloor.position.y = -4;
  const envSun = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), envSunMat);
  envSun.position.set(10, 12, 6);
  envScene.add(envDome, envFloor, envSun);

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
  const nightSky = new THREE.Color(0x0b1528);
  const cloudySky = new THREE.Color(0x7a8899);
  const rainySky = new THREE.Color(0x3a4656);
  const fogSky = new THREE.Color(0x9aa5b1);

  const update = (
    dt: number,
    timeHour: number,
    weather: WeatherType,
    focusPos: THREE.Vector3,
    rainMaxParticles: number,
    renderer?: THREE.WebGLRenderer,
    reflectionsEnabled = true,
    lightingMode: LightingMode = 'seimbang',
  ): { nightFactor: number; rainFactor: number } => {
    const h = ((timeHour % 24) + 24) % 24;
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunElev = Math.sin(sunAngle);
    const isDay = sunElev > 0;
    const nightFactor = THREE.MathUtils.clamp(1 - THREE.MathUtils.smoothstep(sunElev, -0.18, 0.25), 0, 1);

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

    let rainFactor = 0;
    let fogDensity = 0.0008 + nightFactor * 0.00028;
    if (weather === 'berawan') {
      skyColor.lerp(cloudySky, 0.35 * (1 - nightFactor * 0.65));
      fogDensity = 0.00115;
    } else if (weather === 'mendung') {
      skyColor.lerp(cloudySky, 0.68 * (1 - nightFactor * 0.5));
      fogDensity = 0.00175;
    } else if (weather === 'hujan') {
      rainFactor = 1;
      skyColor.lerp(rainySky, 0.78 * (1 - nightFactor * 0.35));
      fogDensity = 0.0024;
    } else if (weather === 'kabut') {
      skyColor.lerp(fogSky, 0.72 * (1 - nightFactor * 0.4));
      fogDensity = 0.0042;
    }

    (scene.background as THREE.Color).copy(skyColor);
    fog.color.copy(skyColor);
    fog.density = fogDensity;

    // Position nocturnal gradient sky dome & starfield centered at focusPos
    const domeOpacity = nightFactor * (weather === 'kabut' ? 0.35 : 0.92);
    skyDome.visible = domeOpacity > 0.04;
    if (skyDome.visible) {
      skyDome.position.copy(focusPos);
      skyDomeMat.uniforms.uOpacity.value = domeOpacity;
      skyDomeMat.uniforms.uHorizon.value.setHex(rainFactor > 0.4 ? 0x162235 : 0x1e3356);
    }

    const starVis =
      nightFactor > 0.3 &&
      rainFactor < 0.6 &&
      weather !== 'mendung' &&
      weather !== 'kabut';
    starPoints.visible = starVis;
    if (starVis) {
      starPoints.position.copy(focusPos);
      starMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.3) * 1.35 * (weather === 'berawan' ? 0.5 : 1), 0, 0.9);
    }

    // Refresh procedural PMREM reflection map at most once per full sim hour or weather change
    if (!reflectionsEnabled) {
      if (scene.environment !== null) scene.environment = null;
    } else if (renderer && !isSoftwareGl) {
      const envKey = `${Math.floor(h)}_${weather}`;
      if (envKey !== lastEnvKey || scene.environment === null) {
        lastEnvKey = envKey;
        if (!pmremGen) pmremGen = new THREE.PMREMGenerator(renderer);
        envSkyMat.color.copy(skyColor);
        envGroundMat.color.setHex(nightFactor > 0.6 ? 0x1c2638 : 0x454f5e);
        envSun.visible = isDay && rainFactor < 0.7;
        envSunMat.color.setHex(h < 7.2 || h > 16.8 ? 0xffb380 : 0xfff8db);
        const old = envRT;
        envRT = pmremGen.fromScene(envScene, 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = nightFactor > 0.7 ? 0.65 : 0.88;
        old?.dispose();
      }
    }

    const sunDist = 145;
    const skyR = 740;
    const sx = Math.cos(sunAngle);
    const sy = Math.sin(sunAngle);
    sunDisc.visible = sy > -0.08 && rainFactor < 0.8 && weather !== 'mendung';
    sunDisc.position.set(focusPos.x + sx * skyR, Math.max(-40, sy * skyR), focusPos.z - 220);

    moonGroup.visible = sy < 0.15 && rainFactor < 0.85;
    moonGroup.position.set(focusPos.x - sx * skyR, Math.max(-40, -sy * skyR), focusPos.z - 220);
    moonGroup.lookAt(focusPos);

    // Texel-snap shadow camera anchor to 1.0 m world grid to eliminate shadow edge swimming/flickering
    const snapX = Math.round(focusPos.x);
    const snapY = Math.round(focusPos.y);
    const snapZ = Math.round(focusPos.z);

    const modeBoost = lightingMode === 'sinematik' ? 1.16 : lightingMode === 'hemat' ? 0.86 : 1.0;

    if (isDay) {
      sunLight.position.set(snapX + sx * sunDist, Math.max(30, sy * sunDist), snapZ + 65);
      sunLight.color.set(h < 7.2 || h > 16.8 ? 0xffb380 : 0xfff6e0);
      sunLight.intensity =
        THREE.MathUtils.lerp(2.4, 0.92, rainFactor * 0.85 + (weather === 'mendung' ? 0.55 : 0)) * modeBoost;
      hemiLight.color.set(weather === 'hujan' ? 0x64748b : 0x93c5fd);
      hemiLight.groundColor.set(0x3f4752);
      hemiLight.intensity = THREE.MathUtils.lerp(0.92, 0.52, rainFactor * 0.5) * modeBoost;
      rimLight.intensity = lightingMode === 'hemat' ? 0.2 : 0.48 * modeBoost;
    } else {
      // Balanced crisp nocturnal moonlight + sky ambient fill
      sunLight.position.set(snapX - sx * sunDist, 98, snapZ + 65);
      sunLight.color.set(0xa8c5f0);
      sunLight.intensity = 0.58 * modeBoost;
      hemiLight.color.set(0x3b5998);
      hemiLight.groundColor.set(0x1e293b);
      hemiLight.intensity = 0.62 * modeBoost;
      rimLight.intensity = lightingMode === 'hemat' ? 0.14 : 0.36 * modeBoost;
    }
    sunLight.target.position.set(snapX, snapY, snapZ);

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

  let currentShadowSize = isSoftwareGl ? 512 : 1024;
  const setGraphicsQuality = (quality: GraphicsQuality) => {
    const wantCast = !isSoftwareGl && quality !== 'low';
    sunLight.castShadow = wantCast;
    rimLight.intensity = quality === 'low' ? 0 : 0.48;
    const nextSize = isSoftwareGl
      ? 512
      : quality === 'ultra'
        ? 1536
        : quality === 'high'
          ? 1024
          : 512;
    if (nextSize !== currentShadowSize) {
      currentShadowSize = nextSize;
      sunLight.shadow.mapSize.set(nextSize, nextSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  };

  return {
    group,
    sunLight,
    hemiLight,
    rainPoints,
    setGraphicsQuality,
    update,
    dispose: () => {
      envRT?.dispose();
      pmremGen?.dispose();
      envDome.geometry.dispose();
      envSkyMat.dispose();
      envFloor.geometry.dispose();
      envGroundMat.dispose();
      envSun.geometry.dispose();
      envSunMat.dispose();
      skyDome.geometry.dispose();
      skyDomeMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      sunDisc.geometry.dispose();
      (sunDisc.material as THREE.Material).dispose();
      moonDisc.geometry.dispose();
      (moonDisc.material as THREE.Material).dispose();
      moonHalo.geometry.dispose();
      (moonHalo.material as THREE.Material).dispose();
    },
  };
}
