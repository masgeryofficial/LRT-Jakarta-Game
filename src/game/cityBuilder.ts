import * as THREE from 'three';
import { GraphicsQuality, RouteDef, TrafficCondition } from './types';
import { BuiltTrack } from './trackBuilder';
import { ProceduralTexturePack } from './textures';

type VehicleType =
  | 'car'
  | 'taxi'
  | 'transjakarta'
  | 'city_bus'
  | 'truck'
  | 'motorcycle'
  | 'logistics'
  | 'ambulance'
  | 'police';

interface MovingVehicle {
  mesh: THREE.Group;
  s: number;
  laneIdx: number;
  laneOffset: number;
  dir: 1 | -1;
  lengthM: number;
  baseSpeed: number;
  currentSpeed: number;
  type: VehicleType;
  tailMat: THREE.MeshBasicMaterial;
  sirenBar?: THREE.MeshBasicMaterial;
}

interface TrafficSignalGate {
  s: number;
  group: THREE.Group;
  redMats: THREE.MeshBasicMaterial[];
  yellowMats: THREE.MeshBasicMaterial[];
  greenMats: THREE.MeshBasicMaterial[];
}

export interface BuiltCity {
  group: THREE.Group;
  updateTraffic: (
    dt: number,
    rushFactor: number,
    nightFactor: number,
    rainFactor: number,
    densityScale: number,
    playerS?: number,
    drawDistance?: number,
    trafficCondition?: TrafficCondition,
  ) => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setNightFactor: (factor: number) => void;
  setWetness: (rainFactor: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 214748646;
  return () => {
    s = (s * 16807) % 214748647;
    return (s - 1) / 214748646;
  };
}

function makeSignboardTexture(title: string, subtitle: string, bgHex: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(subtitle, 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getVehicleLength(type: VehicleType): number {
  if (type === 'transjakarta') return 11.6;
  if (type === 'city_bus') return 9.6;
  if (type === 'truck') return 7.6;
  if (type === 'logistics') return 5.6;
  if (type === 'ambulance') return 5.3;
  if (type === 'police') return 4.55;
  if (type === 'motorcycle') return 1.9;
  return 4.35;
}

function makeVehicleMesh(
  type: VehicleType,
  headMat: THREE.MeshBasicMaterial,
  rand: () => number,
): { group: THREE.Group; tailMat: THREE.MeshBasicMaterial; sirenMat?: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
  let sirenMat: THREE.MeshBasicMaterial | undefined;
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.65 });

  const len = getVehicleLength(type);
  let wid = 1.78;
  let h = 1.38;
  let bodyColor = 0xe2e8f0;

  if (type === 'car') {
    const palette = [0xe2e8f0, 0x334155, 0x991b1b, 0x1e3a8a, 0x475569, 0x0f766e, 0xd4d4d8, 0x713f12];
    bodyColor = palette[Math.floor(rand() * palette.length)];
  } else if (type === 'taxi') {
    bodyColor = 0x2563eb;
  } else if (type === 'transjakarta') {
    wid = 2.48;
    h = 2.98;
    bodyColor = 0x0284c7;
  } else if (type === 'city_bus') {
    wid = 2.38;
    h = 2.82;
    bodyColor = 0xea580c;
  } else if (type === 'truck') {
    wid = 2.34;
    h = 3.1;
    bodyColor = 0x475569;
  } else if (type === 'motorcycle') {
    wid = 0.66;
    h = 1.25;
    bodyColor = 0x1f2937;
  } else if (type === 'logistics') {
    wid = 2.04;
    h = 2.42;
    bodyColor = 0xf8fafc;
  } else if (type === 'ambulance') {
    wid = 2.02;
    h = 2.34;
    bodyColor = 0xffffff;
  } else if (type === 'police') {
    wid = 1.85;
    h = 1.5;
    bodyColor = 0x1e293b;
  }

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.3, metalness: 0.4 });
  const lower = new THREE.Mesh(new THREE.BoxGeometry(wid, h * 0.56, len), bodyMat);
  lower.position.y = 0.4 + (h * 0.56) / 2;
  g.add(lower);

  if (type === 'car' || type === 'taxi' || type === 'police') {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, h * 0.44, len * 0.54), glassMat);
    cabin.position.set(0, 0.4 + h * 0.74, -0.14);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.82, 0.08, len * 0.46), bodyMat);
    roof.position.set(0, 0.4 + h * 0.96, -0.14);
    g.add(cabin, roof);
    if (type === 'taxi') {
      const topSign = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.18), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      topSign.position.set(0, 0.4 + h + 0.06, 0);
      g.add(topSign);
    }
    if (type === 'police') {
      sirenMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.26), sirenMat);
      bar.position.set(0, 0.4 + h + 0.06, 0.1);
      g.add(bar);
    }
  } else if (type === 'transjakarta') {
    const whiteTop = new THREE.Mesh(
      new THREE.BoxGeometry(wid + 0.04, h * 0.42, len),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 }),
    );
    whiteTop.position.y = 0.4 + h * 0.76;
    const orangeBand = new THREE.Mesh(
      new THREE.BoxGeometry(wid + 0.05, 0.24, len - 0.1),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 }),
    );
    orangeBand.position.y = 0.4 + h * 0.48;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.74, len - 0.5), glassMat);
    winBand.position.y = 2.1;
    const acPod1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.26, 2.1), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    acPod1.position.set(0, 0.4 + h + 0.12, -2.2);
    const acPod2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.26, 2.1), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    acPod2.position.set(0, 0.4 + h + 0.12, 2.0);
    g.add(whiteTop, orangeBand, winBand, acPod1, acPod2);
  } else if (type === 'city_bus') {
    const creamTop = new THREE.Mesh(
      new THREE.BoxGeometry(wid + 0.04, h * 0.44, len),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.42 }),
    );
    creamTop.position.y = 0.4 + h * 0.76;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.72, len - 0.5), glassMat);
    winBand.position.y = 2.05;
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 1.8), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
    acPod.position.set(0, 0.4 + h + 0.1, 0);
    g.add(creamTop, winBand, acPod);
  } else if (type === 'truck') {
    const cabColors = [0xdc2626, 0x0284c7, 0xf59e0b, 0x16a34a];
    const cabColor = cabColors[Math.floor(rand() * cabColors.length)];
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.94, h * 0.64, 2.05),
      new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.35, metalness: 0.25 }),
    );
    cab.position.set(0, 0.4 + h * 0.46, len * 0.5 - 1.15);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, 0.58, 0.12), glassMat);
    cabGlass.position.set(0, 0.4 + h * 0.62, len * 0.5 - 0.11);
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(wid + 0.04, h * 0.72, len - 2.35),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6, metalness: 0.18 }),
    );
    cargo.position.set(0, 0.4 + h * 0.58, -1.05);
    g.add(cab, cabGlass, cargo);
  } else if (type === 'logistics') {
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(wid + 0.04, h * 0.66, len - 1.55),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 }),
    );
    cargo.position.set(0, 0.4 + h * 0.56, -0.75);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.82, 0.5, 0.12), glassMat);
    cabGlass.position.set(0, 0.4 + h * 0.54, len * 0.5 - 0.1);
    g.add(cargo, cabGlass);
  } else if (type === 'ambulance') {
    const redStripe = new THREE.Mesh(
      new THREE.BoxGeometry(wid + 0.04, 0.3, len - 0.2),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }),
    );
    redStripe.position.y = 1.28;
    sirenMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.28), sirenMat);
    bar.position.set(0, 0.4 + h + 0.08, 1.4);
    g.add(redStripe, bar);
  } else if (type === 'motorcycle') {
    const rider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.38), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 }));
    rider.position.set(0, 1.25, -0.05);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 }));
    helmet.position.set(0, 1.72, 0.02);
    g.add(rider, helmet);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.24, 6);
  rimGeo.rotateZ(Math.PI / 2);
  [-wid / 2, wid / 2].forEach((wx) => {
    [-len * 0.32, len * 0.32].forEach((wz) => {
      const wh = new THREE.Mesh(wheelGeo, darkMat);
      wh.position.set(type === 'motorcycle' ? 0 : wx, 0.32, wz);
      const rm = new THREE.Mesh(rimGeo, rimMat);
      rm.position.copy(wh.position);
      g.add(wh, rm);
    });
  });

  const hlGeo = new THREE.BoxGeometry(wid * 0.26, 0.14, 0.08);
  [-wid * 0.28, wid * 0.28].forEach((lx) => {
    const hl = new THREE.Mesh(hlGeo, headMat);
    hl.position.set(lx, 0.85, len / 2 + 0.02);
    const tl = new THREE.Mesh(hlGeo, tailMat);
    tl.position.set(lx, 0.85, -len / 2 - 0.02);
    g.add(hl, tl);
  });

  return { group: g, tailMat, sirenMat };
}

/** Build a Jakarta River / Canal (Kali Ciliwung / Banjir Kanal Barat) with concrete embankment walls */
function buildCanalSegment(
  x: number,
  z: number,
  length: number,
  width: number,
  rotY: number,
  waterMat: THREE.Material,
  wallMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(width, length), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.09;
  g.add(water);
  [-width / 2 - 0.8, width / 2 + 0.8].forEach((wx) => {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, length), wallMat);
    bank.position.set(wx, 0.55, 0);
    g.add(bank);
  });
  return g;
}

export function buildJakartaCity(
  route: RouteDef,
  track: BuiltTrack,
  textures: ProceduralTexturePack,
): BuiltCity {
  const group = new THREE.Group();
  const rand = seededRand(
    route.id === 'jabodebek_cibubur' ? 202601 : route.id === 'jabodebek_bekasi' ? 202603 : 202602,
  );
  const signTextures: THREE.CanvasTexture[] = [];

  // Expansive ground plane adapted dynamically to longer 9km+ routes
  const box = new THREE.Box3();
  route.stations.forEach((st) => box.expandByPoint(new THREE.Vector3(st.x, 0, st.z)));
  const center = new THREE.Vector3();
  box.getCenter(center);
  const size = new THREE.Vector3();
  box.getSize(size);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.groundCityMap,
    roughness: 0.94,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(8400, size.x + 4800), Math.max(12400, size.z + 4800)),
    groundMat,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center.x, 0, center.z);
  ground.receiveShadow = true;
  group.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughness,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.05,
    roughness: 0.86,
    metalness: 0.08,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });

  const roadSegLen = 22;
  const roadCount = Math.ceil(track.totalLength / roadSegLen);
  const roadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(27, 0.24, roadSegLen + 0.34), roadMat, roadCount);
  roadInst.receiveShadow = true;
  const sideWalkInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.36, roadSegLen + 0.24), sidewalkMat, roadCount * 2);

  // Streetlamps (instanced across extended corridor)
  const lampSpacing = 62;
  const lampCount = Math.floor(track.totalLength / lampSpacing);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.4 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 0.12,
    roughness: 0.2,
  });
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 7.6, 6), poleMat, lampCount * 2);
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.18, 0.32), lampBulbMat, lampCount * 2);

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const lookTarget = new THREE.Vector3();

  // Global track centerline clearance lookup across long routes
  const clearanceStep = 16;
  const clearanceSamples = Math.ceil(track.totalLength / clearanceStep) + 1;
  const trackXZ = new Float32Array(clearanceSamples * 2);
  for (let k = 0; k < clearanceSamples; k++) {
    const sC = Math.min(track.totalLength - 0.5, k * clearanceStep);
    track.centerCurve.getPointAt(sC / track.totalLength, pos);
    trackXZ[k * 2] = pos.x;
    trackXZ[k * 2 + 1] = pos.z;
  }
  const isClearOfTrack = (wx: number, wz: number, minDist: number): boolean => {
    const minSq = minDist * minDist;
    for (let k = 0; k < clearanceSamples; k++) {
      const dx = wx - trackXZ[k * 2];
      const dz = wz - trackXZ[k * 2 + 1];
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  for (let i = 0; i < roadCount; i++) {
    const s = Math.min(track.totalLength - 1, (i + 0.5) * roadSegLen);
    track.centerCurve.getPointAt(s / track.totalLength, pos);
    track.centerCurve.getTangentAt(s / track.totalLength, tan).normalize();
    tan.y = 0;
    tan.normalize();
    right.crossVectors(tan, up).normalize();

    const altRoad = i % 2 === 0 ? 0 : -0.016;
    dummy.position.set(pos.x, 0.12 + altRoad, pos.z);
    lookTarget.set(pos.x + tan.x, 0.12 + altRoad, pos.z + tan.z);
    dummy.lookAt(lookTarget);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    roadInst.setMatrixAt(i, dummy.matrix);

    [-15.1, 15.1].forEach((swOff, idx) => {
      dummy.position.set(pos.x + right.x * swOff, 0.18 + altRoad * 0.8, pos.z + right.z * swOff);
      lookTarget.set(dummy.position.x + tan.x, 0.18 + altRoad * 0.8, dummy.position.z + tan.z);
      dummy.lookAt(lookTarget);
      dummy.updateMatrix();
      sideWalkInst.setMatrixAt(i * 2 + idx, dummy.matrix);
    });
  }

  for (let i = 0; i < lampCount; i++) {
    const s = i * lampSpacing + 14;
    track.centerCurve.getPointAt(THREE.MathUtils.clamp(s / track.totalLength, 0.001, 0.999), pos);
    track.centerCurve.getTangentAt(THREE.MathUtils.clamp(s / track.totalLength, 0.001, 0.999), tan).normalize();
    tan.y = 0;
    tan.normalize();
    right.crossVectors(tan, up).normalize();
    [-14.9, 14.9].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, 3.8, pos.z + right.z * off);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      dummy.position.set(pos.x + right.x * (off * 0.9), 7.6, pos.z + right.z * (off * 0.9));
      lookTarget.set(dummy.position.x + tan.x, 7.6, dummy.position.z + tan.z);
      dummy.lookAt(lookTarget);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i * 2 + idx, dummy.matrix);
    });
  }

  [roadInst, sideWalkInst, poleInst, bulbInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  });

  // Traffic Light Gantries, Zebra Crossings, TransJakarta Shelters & JPO Footbridges
  const trafficGates: TrafficSignalGate[] = [];
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
  const tjMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.25 });

  for (let s = 340; s < track.totalLength - 280; s += 540) {
    track.centerCurve.getPointAt(s / track.totalLength, pos);
    track.centerCurve.getTangentAt(s / track.totalLength, tan).normalize();
    tan.y = 0;
    tan.normalize();

    const gate = new THREE.Group();
    gate.position.set(pos.x, 0, pos.z);
    gate.lookAt(pos.x + tan.x, 0, pos.z + tan.z);

    const zebraMat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (let zx = -10.5; zx <= 10.5; zx += 2.6) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.8), zebraMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(zx, 0.30, 0);
      gate.add(strip);
    }

    const bar = new THREE.Mesh(new THREE.BoxGeometry(28, 0.45, 0.45), gantryMat);
    bar.position.y = 6.2;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), gantryMat);
    legL.position.set(-13.8, 3.1, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), gantryMat);
    legR.position.set(13.8, 3.1, 0);
    gate.add(bar, legL, legR);

    const redMats: THREE.MeshBasicMaterial[] = [];
    const yellowMats: THREE.MeshBasicMaterial[] = [];
    const greenMats: THREE.MeshBasicMaterial[] = [];
    [-6.5, 6.5].forEach((sx) => {
      const rM = new THREE.MeshBasicMaterial({ color: 0x331111 });
      const yM = new THREE.MeshBasicMaterial({ color: 0x332b08 });
      const gM = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      redMats.push(rM);
      yellowMats.push(yM);
      greenMats.push(gM);
      const boxG = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.4), gantryMat);
      boxG.position.set(sx, 6.2, 0);
      const r = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), rM);
      r.position.set(sx, 6.75, 0.22);
      const y = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), yM);
      y.position.set(sx, 6.2, 0.22);
      const gr = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), gM);
      gr.position.set(sx, 5.65, 0.22);
      // Reverse-facing lenses so vehicles approaching from opposite direction see signal state
      const rB = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), rM);
      rB.position.set(sx, 6.75, -0.22);
      rB.rotation.y = Math.PI;
      const yB = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), yM);
      yB.position.set(sx, 6.2, -0.22);
      yB.rotation.y = Math.PI;
      const grB = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), gM);
      grB.position.set(sx, 5.65, -0.22);
      grB.rotation.y = Math.PI;
      gate.add(boxG, r, y, gr, rB, yB, grB);
    });

    const halte = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 14), tjMat);
    halte.position.set(17.2, 1.6, 48);
    gate.add(halte);

    const jpo = new THREE.Mesh(
      new THREE.BoxGeometry(32, 0.9, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 }),
    );
    jpo.position.set(0, 6.1, -65);
    gate.add(jpo);

    group.add(gate);
    trafficGates.push({ s, group: gate, redMats, yellowMats, greenMats });
  }

  // Diverse Building Materials + Instanced LOD Pools sized cleanly for 9km+ routes!
  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.buildingGlassDay,
    emissive: 0xffffff,
    emissiveMap: textures.buildingGlassNight,
    emissiveIntensity: 0,
    roughness: 0.18,
    metalness: 0.7,
  });
  const aptMat = new THREE.MeshStandardMaterial({
    map: textures.buildingApartmentDay,
    emissive: 0xffffff,
    emissiveMap: textures.buildingApartmentNight,
    emissiveIntensity: 0,
    roughness: 0.62,
    metalness: 0.14,
  });
  const commMat = new THREE.MeshStandardMaterial({
    map: textures.buildingCommercial,
    emissive: 0xffffff,
    emissiveMap: textures.buildingCommercialNight,
    emissiveIntensity: 0,
    roughness: 0.56,
    metalness: 0.18,
  });
  const resMat = new THREE.MeshStandardMaterial({
    map: textures.buildingResidential,
    roughness: 0.82,
    metalness: 0.05,
  });
  const roofTerracottaMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 });
  const roofMechMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: textures.waterMap,
    roughness: 0.18,
    metalness: 0.4,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const embankmentMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    roughness: 0.9,
  });

  const maxGlass = 360;
  const maxApt = 280;
  const maxComm = 360;
  const maxRes = 420;
  const maxTrees = 720;

  const glassInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), glassMat, maxGlass);
  const crownInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.68, 0.12, 0.68), roofMechMat, maxGlass);
  const aptInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), aptMat, maxApt);
  const commInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), commMat, maxComm);
  const resInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), resMat, maxRes);
  const roofCapInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.76, 0.45, 4), roofTerracottaMat, maxRes);

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.34, 4.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 }),
    maxTrees,
  );
  const canopyInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(2.8, 0),
    new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.88 }),
    maxTrees,
  );

  let gi = 0;
  let ai = 0;
  let ci = 0;
  let ri = 0;
  let ti = 0;
  const tintColor = new THREE.Color();

  const stepCount = 200;
  for (let i = 0; i < stepCount; i++) {
    const s = (i / stepCount) * track.totalLength;
    track.centerCurve.getPointAt(THREE.MathUtils.clamp(s / track.totalLength, 0.001, 0.999), pos);
    track.centerCurve.getTangentAt(THREE.MathUtils.clamp(s / track.totalLength, 0.001, 0.999), tan).normalize();
    tan.y = 0;
    tan.normalize();
    right.crossVectors(tan, up).normalize();

    let density = 0.55;
    let bestD = Infinity;
    route.stations.forEach((st, idx) => {
      const d = Math.abs(track.stationDistances[idx] - s);
      if (d < bestD) {
        bestD = d;
        density = st.districtDensity;
      }
    });

    [-1, 1].forEach((side) => {
      if (ti < maxTrees && rand() > 0.14) {
        const tx = pos.x + right.x * (side * (19.2 + rand() * 4.2));
        const tz = pos.z + right.z * (side * (19.2 + rand() * 4.2));
        if (isClearOfTrack(tx, tz, 17.5)) {
          const sc = 0.8 + rand() * 0.65;
          dummy.position.set(tx, 2.1 * sc, tz);
          dummy.rotation.set(0, rand() * Math.PI, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          trunkInst.setMatrixAt(ti, dummy.matrix);
          dummy.position.set(tx, 5.2 * sc, tz);
          dummy.scale.set(sc * (0.9 + rand() * 0.35), sc * (0.85 + rand() * 0.35), sc * (0.9 + rand() * 0.35));
          dummy.updateMatrix();
          canopyInst.setMatrixAt(ti, dummy.matrix);
          tintColor.setHSL(0.32 + rand() * 0.06, 0.36 + rand() * 0.15, 0.28 + rand() * 0.1);
          canopyInst.setColorAt(ti, tintColor);
          ti++;
        }
      }

      // Asymmetric variation factor so left (-1) and right (+1) city heights/styles never look mirror-cloned!
      const asymBias = side > 0 ? 1.12 : 0.88;
      for (let row = 0; row < 2; row++) {
        const distOut = (row === 0 ? 48 : 108) + rand() * 32;
        const bx = pos.x + right.x * (side * distOut) + (rand() - 0.5) * 16;
        const bz = pos.z + right.z * (side * distOut) + (rand() - 0.5) * 16;
        const w = 18 + rand() * 24;
        const d = 18 + rand() * 24;
        const yaw = Math.atan2(tan.x, tan.z);
        const minClear = Math.max(w, d) * 0.64 + 23;
        if (!isClearOfTrack(bx, bz, minClear)) continue;

        if (density >= 0.78 && gi < maxGlass && rand() < (side > 0 ? 0.74 : 0.52)) {
          const h = ((row === 0 ? 45 : 75) + rand() * (density * 115)) * asymBias;
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w, h, d);
          dummy.updateMatrix();
          glassInst.setMatrixAt(gi, dummy.matrix);
          tintColor.setHSL(0.56 + rand() * 0.08, 0.14, 0.78 + rand() * 0.2);
          glassInst.setColorAt(gi, tintColor);

          dummy.position.set(bx, h + 3.5, bz);
          dummy.scale.set(w, 55, d);
          dummy.updateMatrix();
          crownInst.setMatrixAt(gi, dummy.matrix);
          gi++;
        } else if (density >= 0.6 && ai < maxApt && rand() < 0.46) {
          const h = (26 + rand() * 44) * asymBias;
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w * 0.95, h, d * 0.8);
          dummy.updateMatrix();
          aptInst.setMatrixAt(ai, dummy.matrix);
          tintColor.setHSL(0.08 + rand() * 0.1, 0.06, 0.82 + rand() * 0.15);
          aptInst.setColorAt(ai, tintColor);
          ai++;
        } else if (density >= 0.48 && ci < maxComm && rand() < 0.68) {
          const h = 14 + rand() * 24;
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w * 1.12, h, d * 1.05);
          dummy.updateMatrix();
          commInst.setMatrixAt(ci, dummy.matrix);
          tintColor.setHSL(0.07 + rand() * 0.1, 0.1, 0.74 + rand() * 0.22);
          commInst.setColorAt(ci, tintColor);
          ci++;
        } else if (ri < maxRes) {
          const h = 6 + rand() * 10;
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w * 0.68, h, d * 0.72);
          dummy.updateMatrix();
          resInst.setMatrixAt(ri, dummy.matrix);
          tintColor.setHSL(0.08 + rand() * 0.08, 0.14, 0.78 + rand() * 0.18);
          resInst.setColorAt(ri, tintColor);

          dummy.position.set(bx, h + h * 0.22, bz);
          dummy.rotation.set(0, yaw + Math.PI / 4, 0);
          dummy.scale.set(w * 0.74, h * 0.9, d * 0.76);
          dummy.updateMatrix();
          roofCapInst.setMatrixAt(ri, dummy.matrix);
          ri++;
        }
      }
    });
  }

  glassInst.count = gi;
  crownInst.count = gi;
  aptInst.count = ai;
  commInst.count = ci;
  resInst.count = ri;
  roofCapInst.count = ri;
  trunkInst.count = ti;
  canopyInst.count = ti;
  [glassInst, crownInst, aptInst, commInst, resInst, roofCapInst, trunkInst, canopyInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  });

  // ===== REALISTIC CORRIDOR LANDMARKS, BRIDGES, RIVERS & SEPARATE KRL TRACK =====
  let krlTrain: THREE.Group | null = null;
  let krlAnchorPos = new THREE.Vector3();
  let krlAnchorTan = new THREE.Vector3(0, 0, -1);
  let krlPhase = 0;

  // Tol Jagorawi parallel highway corridor along Cibubur (Harjamukti -> Cawang)
  if (route.id === 'jabodebek_cibubur') {
    const tollPts = route.stations.slice(0, 5).map((st) => new THREE.Vector3(st.x + 30, 0.35, st.z));
    for (let i = 0; i < tollPts.length - 1; i++) {
      const a = tollPts[i];
      const b = tollPts[i + 1];
      const len = a.distanceTo(b);
      const mid = a.clone().lerp(b, 0.5);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, len + 12), roadMat);
      seg.position.copy(mid);
      seg.lookAt(b);
      const barrier = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 1.1, len + 12),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 }),
      );
      barrier.position.set(mid.x, 0.9, mid.z);
      barrier.lookAt(b.x, 0.9, b.z);
      group.add(seg, barrier);
    }
    const signGantry = new THREE.Group();
    signGantry.position.set(route.stations[1].x + 30, 0, route.stations[1].z - 160);
    const sBar = new THREE.Mesh(
      new THREE.BoxGeometry(18, 2.2, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 }),
    );
    sBar.position.y = 7.2;
    [-9.2, 9.2].forEach((sx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), gantryMat);
      leg.position.set(sx, 3.8, 0);
      signGantry.add(leg);
    });
    signGantry.add(sBar);
    group.add(signGantry);

    // Mid-corridor perpendicular Kali Ciliwung crossing near Ciliwung Station
    const ciliwungSt = route.stations[5];
    if (ciliwungSt) {
      const riverCross = buildCanalSegment(ciliwungSt.x, ciliwungSt.z + 180, 360, 26, Math.PI / 2.2, waterMat, embankmentMat);
      group.add(riverCross);
    }

    // Roadway overpass flyover flanking Simpang Cawang cleanly below viaduct deck
    const cawangSt = route.stations[4];
    if (cawangSt) {
      const flyover = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 340), roadMat);
      flyover.position.set(cawangSt.x - 42, 6.4, cawangSt.z);
      flyover.rotation.y = 0.42;
      group.add(flyover);
    }
  }

  // Separate Matraman -> Manggarai Ground-Level KRL Commuter Line Track Corridor (+right side)
  if (route.id === 'jakarta_kg_manggarai') {
    const matIdx = route.stations.findIndex((s) => s.id === 'matraman');
    const mgrIdx = route.stations.findIndex((s) => s.id === 'manggarai');
    if (matIdx >= 0 && mgrIdx > matIdx) {
      const sStart = track.stationDistances[matIdx] - 80;
      const sEnd = track.stationDistances[mgrIdx] + 220;
      const krlSpanLen = Math.max(400, sEnd - sStart);
      const krlSegs = Math.ceil(krlSpanLen / 35);
      const ballastMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.94 });
      const krlRailMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.28 });

      for (let ks = 0; ks < krlSegs; ks++) {
        const sSample = THREE.MathUtils.clamp(sStart + (ks + 0.5) * 35, 10, track.totalLength - 10);
        track.centerCurve.getPointAt(sSample / track.totalLength, pos);
        track.centerCurve.getTangentAt(sSample / track.totalLength, tan).normalize();
        tan.y = 0;
        tan.normalize();
        right.crossVectors(tan, up).normalize();

        const cx = pos.x + right.x * 36;
        const cz = pos.z + right.z * 36;
        const kYaw = Math.atan2(tan.x, tan.z);

        const ballast = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.36, 36), ballastMat);
        ballast.position.set(cx, 0.18, cz);
        ballast.rotation.y = kYaw;
        group.add(ballast);

        [-2.8, -1.4, 1.4, 2.8].forEach((rOff) => {
          const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 36), krlRailMat);
          rMesh.position.set(cx + right.x * rOff, 0.42, cz + right.z * rOff);
          rMesh.rotation.y = kYaw;
          group.add(rMesh);
        });

        if (ks % 2 === 0) {
          const portal = new THREE.Group();
          portal.position.set(cx, 0, cz);
          portal.rotation.y = kYaw;
          const pL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 6.2, 0.26), gantryMat);
          pL.position.set(-4.6, 3.1, 0);
          const pR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 6.2, 0.26), gantryMat);
          pR.position.set(4.6, 3.1, 0);
          const cross = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 0.24), gantryMat);
          cross.position.set(0, 6.1, 0);
          portal.add(pL, pR, cross);
          group.add(portal);
        }
      }

      // Dedicated articulated KRL Commuterline moving along its own separate track corridor
      const sKrlMid = (sStart + sEnd) * 0.52;
      track.centerCurve.getPointAt(THREE.MathUtils.clamp(sKrlMid / track.totalLength, 0.01, 0.99), pos);
      track.centerCurve.getTangentAt(THREE.MathUtils.clamp(sKrlMid / track.totalLength, 0.01, 0.99), krlAnchorTan).normalize();
      krlAnchorTan.y = 0;
      krlAnchorTan.normalize();
      right.crossVectors(krlAnchorTan, up).normalize();
      krlAnchorPos.set(pos.x + right.x * 36, 1.9, pos.z + right.z * 36);

      krlTrain = new THREE.Group();
      const krlMat = new THREE.MeshStandardMaterial({ map: textures.krlLivery, roughness: 0.32, metalness: 0.52 });
      const krlRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 });
      for (let c = 0; c < 5; c++) {
        const car = new THREE.Mesh(new THREE.BoxGeometry(2.85, 3.35, 17.5), krlMat);
        car.position.z = c * 18.2 - 36.4;
        const ac = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 3.2), krlRoofMat);
        ac.position.set(0, 1.82, car.position.z);
        krlTrain.add(car, ac);
      }
      krlTrain.position.copy(krlAnchorPos);
      krlTrain.rotation.y = Math.atan2(krlAnchorTan.x, krlAnchorTan.z);
      group.add(krlTrain);
    }
  }

  // Signature Authentic District Landmarks & Asymmetric Two-Way Corridor Environments
  route.stations.forEach((st, stIdx) => {
    const lm = new THREE.Group();
    const sDist = track.stationDistances[stIdx];
    const uSt = THREE.MathUtils.clamp(sDist / track.totalLength, 0.002, 0.998);
    track.centerCurve.getPointAt(uSt, pos);
    track.centerCurve.getTangentAt(uSt, tan).normalize();
    tan.y = 0;
    tan.normalize();
    right.crossVectors(tan, up).normalize();
    const stYaw = Math.atan2(tan.x, tan.z);

    if (st.landmark === 'matraman') {
      // ASYMMETRIC LEFT (-right): Gedung Mie Gacoan Matraman (iconic crimson/cyan signboard + dining pavilion)
      const gacoanX = st.x - right.x * 46;
      const gacoanZ = st.z - right.z * 46;
      if (isClearOfTrack(gacoanX, gacoanZ, 30)) {
        const gacoanGroup = new THREE.Group();
        gacoanGroup.position.set(gacoanX, 0, gacoanZ);
        gacoanGroup.rotation.y = stYaw;

        const baseDeck = new THREE.Mesh(
          new THREE.BoxGeometry(28, 0.5, 36),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
        );
        baseDeck.position.y = 0.25;
        const mainHall = new THREE.Mesh(
          new THREE.BoxGeometry(19, 8.8, 25),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 }),
        );
        mainHall.position.set(-2, 4.9, 0);
        const neonBand = new THREE.Mesh(
          new THREE.BoxGeometry(20.2, 1.4, 26.2),
          new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.45 }),
        );
        neonBand.position.set(-2, 8.5, 0);
        const cyanRoofTrim = new THREE.Mesh(
          new THREE.BoxGeometry(20.6, 0.65, 26.6),
          new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.4 }),
        );
        cyanRoofTrim.position.set(-2, 9.6, 0);

        const gacoanTex = makeSignboardTexture('MIE GACOAN', 'CABANG MATRAMAN · PEDASNYA NAGIH', '#be185d', '#06b6d4');
        signTextures.push(gacoanTex);
        const signMat = new THREE.MeshBasicMaterial({ map: gacoanTex });
        const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.6, 15.5), signMat);
        signBoard.position.set(8.2, 7.6, 0);

        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(7.5, 0.3, 18),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
        );
        canopy.position.set(10.5, 4.0, 0);

        gacoanGroup.add(baseDeck, mainHall, neonBand, cyanRoofTrim, signBoard, canopy);
        group.add(gacoanGroup);
      }

      // ASYMMETRIC RIGHT (+right): Kompleks Olahraga / GOR Matraman (dome stadium + court apron)
      const gorX = st.x + right.x * 64;
      const gorZ = st.z + right.z * 64;
      if (isClearOfTrack(gorX, gorZ, 36)) {
        const gorGroup = new THREE.Group();
        gorGroup.position.set(gorX, 0, gorZ);
        gorGroup.rotation.y = stYaw;

        const fieldCourt = new THREE.Mesh(
          new THREE.BoxGeometry(34, 0.4, 52),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
        );
        fieldCourt.position.set(-8, 0.2, -12);
        const trackOval = new THREE.Mesh(
          new THREE.BoxGeometry(38, 0.26, 56),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 }),
        );
        trackOval.position.set(-8, 0.14, -12);

        const stadiumBody = new THREE.Mesh(
          new THREE.BoxGeometry(32, 13, 40),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 }),
        );
        stadiumBody.position.set(6, 6.5, 22);
        const stadiumRoof = new THREE.Mesh(
          new THREE.CylinderGeometry(16, 18, 38, 12, 1, false, 0, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.35 }),
        );
        stadiumRoof.rotation.z = Math.PI / 2;
        stadiumRoof.rotation.y = Math.PI / 2;
        stadiumRoof.position.set(6, 13.0, 22);

        const gorTex = makeSignboardTexture('KOMPLEKS OLAHRAGA', 'GOR & STADION MATRAMAN', '#0369a1', '#facc15');
        signTextures.push(gorTex);
        const gorSign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 13), new THREE.MeshBasicMaterial({ map: gorTex }));
        gorSign.position.set(-10.5, 10.2, 22);

        gorGroup.add(trackOval, fieldCourt, stadiumBody, stadiumRoof, gorSign);
        group.add(gorGroup);
      }
    } else if (st.landmark === 'proklamasi') {
      // ASYMMETRIC LEFT (-right): Pasar Rumput multi-level district + Sungai Ciliwung embankment
      const pasarRumputX = st.x - right.x * 58;
      const pasarRumputZ = st.z - right.z * 58;
      if (isClearOfTrack(pasarRumputX, pasarRumputZ, 34)) {
        const prGroup = new THREE.Group();
        prGroup.position.set(pasarRumputX, 0, pasarRumputZ);
        prGroup.rotation.y = stYaw;
        const marketLow = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 54), commMat);
        marketLow.position.y = 7;
        const towerUpper = new THREE.Mesh(new THREE.BoxGeometry(24, 34, 40), aptMat);
        towerUpper.position.set(-2, 31, 0);
        const prTex = makeSignboardTexture('PASAR RUMPUT', 'KAWASAN NIAGA & RUSUN', '#92400e', '#fbbf24');
        signTextures.push(prTex);
        const prSign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.0, 14), new THREE.MeshBasicMaterial({ map: prTex }));
        prSign.position.set(17.5, 11.2, 0);
        prGroup.add(marketLow, towerUpper, prSign);
        group.add(prGroup);
      }

      // River canal parallel strictly on LEFT (-right) side between Matraman and Manggarai
      const canalLeft = buildCanalSegment(st.x - right.x * 32, st.z - right.z * 32, 460, 20, stYaw, waterMat, embankmentMat);
      group.add(canalLeft);

      // ASYMMETRIC RIGHT (+right): Kawasan Polisi Militer (Pomdam) walled official zone + flagpole
      const pmX = st.x + right.x * 62;
      const pmZ = st.z + right.z * 62;
      if (isClearOfTrack(pmX, pmZ, 34)) {
        const pmGroup = new THREE.Group();
        pmGroup.position.set(pmX, 0, pmZ);
        pmGroup.rotation.y = stYaw;
        const hq = new THREE.Mesh(
          new THREE.BoxGeometry(26, 12, 42),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
        );
        hq.position.y = 6;
        const trimBand = new THREE.Mesh(
          new THREE.BoxGeometry(26.6, 2.2, 42.6),
          new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35 }),
        );
        trimBand.position.y = 11.2;
        const perimeterWall = new THREE.Mesh(
          new THREE.BoxGeometry(1.0, 3.2, 54),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 }),
        );
        perimeterWall.position.set(-16, 1.6, 0);
        const pmTex = makeSignboardTexture('POLISI MILITER', 'AREA KOMANDO POMDAM', '#1e3a8a', '#facc15');
        signTextures.push(pmTex);
        const pmSign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.6, 12.5), new THREE.MeshBasicMaterial({ map: pmTex }));
        pmSign.position.set(-16.6, 3.8, 0);
        pmGroup.add(hq, trimBand, perimeterWall, pmSign);
        group.add(pmGroup);
      }
    } else if (st.landmark === 'manggarai') {
      // ASYMMETRIC LEFT (-right): Sungai Ciliwung & Pintu Air Manggarai
      const canal = buildCanalSegment(st.x - right.x * 46, st.z - right.z * 46, 520, 26, stYaw, waterMat, embankmentMat);
      group.add(canal);

      const sluiceX = st.x - right.x * 46;
      const sluiceZ = st.z - right.z * 46;
      const sluice = new THREE.Mesh(new THREE.BoxGeometry(30, 5.2, 4.5), embankmentMat);
      sluice.position.set(sluiceX, 2.8, sluiceZ);
      sluice.rotation.y = stYaw;
      group.add(sluice);

      // ASYMMETRIC RIGHT (+right): Pasaraya Manggarai + KRL Depot Shed alongside separate KRL track
      const pasarayaX = st.x + right.x * 74;
      const pasarayaZ = st.z + right.z * 74;
      const pasaraya = new THREE.Mesh(new THREE.BoxGeometry(44, 30, 56), commMat);
      pasaraya.position.set(pasarayaX, 15, pasarayaZ);
      pasaraya.rotation.y = stYaw;
      const pasTex = makeSignboardTexture('PASARAYA', 'PUSAT BELANJA MANGGARAI', '#0f766e', '#fbbf24');
      signTextures.push(pasTex);
      const pSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 4.2, 20),
        new THREE.MeshBasicMaterial({ map: pasTex }),
      );
      pSign.position.set(pasarayaX - right.x * 22.4, 24, pasarayaZ - right.z * 22.4);
      pSign.rotation.y = stYaw;
      group.add(pasaraya, pSign);

      const shedX = st.x + right.x * 36;
      const shedZ = st.z + right.z * 36;
      const krlShed = new THREE.Mesh(
        new THREE.BoxGeometry(20, 10, 96),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
      );
      krlShed.position.set(shedX, 5.0, shedZ);
      krlShed.rotation.y = stYaw;
      group.add(krlShed);
    } else if (st.landmark === 'dukuh_atas' || st.landmark === 'sudirman_hi') {
      if (st.landmark === 'dukuh_atas') {
        const bkbX = st.x - right.x * 54;
        const bkbZ = st.z - right.z * 54;
        const bkb = buildCanalSegment(bkbX, bkbZ, 380, 28, stYaw, waterMat, embankmentMat);
        group.add(bkb);

        const jpm = new THREE.Group();
        jpm.position.set(st.x, 19.8, st.z);
        jpm.rotation.y = stYaw;
        const jpmDeck = new THREE.Mesh(
          new THREE.BoxGeometry(58, 1.6, 6.0),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.3 }),
        );
        const jpmArch = new THREE.Mesh(
          new THREE.TorusGeometry(22, 0.65, 8, 24, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.5 }),
        );
        jpm.add(jpmDeck, jpmArch);
        group.add(jpm);
      }

      const h = st.landmark === 'dukuh_atas' ? 210 : 176;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(34, h, 34), glassMat);
      tower.position.y = h / 2;
      const step = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), glassMat);
      step.position.y = h + 12;
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 2.2, 36, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }),
      );
      spire.position.y = h + 42;
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      beacon.position.y = h + 60;
      lm.add(tower, step, spire, beacon);
      const tSide = st.landmark === 'dukuh_atas' ? 68 : -70;
      lm.position.set(st.x + right.x * tSide, 0, st.z + right.z * tSide);
      lm.rotation.y = stYaw;
      group.add(lm);
    } else if (st.landmark === 'pancoran') {
      // Prominent elevated Monumen Patung Dirgantara (Patung Pancoran) clearly visible from cab & passenger windows!
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(6.5, 8.2, 3.6, 16),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }),
      );
      pedestal.position.set(0, 1.8, 0);
      const crescentCurve = new THREE.Mesh(
        new THREE.TorusGeometry(15, 1.85, 10, 20, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }),
      );
      crescentCurve.position.set(-4, 15.5, 0);
      crescentCurve.rotation.z = -0.35;

      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x5c4734, metalness: 0.78, roughness: 0.34 });
      const statueBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 7.6, 8), bronzeMat);
      statueBody.position.set(7.5, 29.8, 0);
      statueBody.rotation.z = -1.12;
      const statueHead = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), bronzeMat);
      statueHead.position.set(11.0, 31.6, 0);
      const armPoint = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 5.5, 8), bronzeMat);
      armPoint.position.set(13.8, 32.8, 0);
      armPoint.rotation.z = -1.18;

      lm.add(pedestal, crescentCurve, statueBody, statueHead, armPoint);
      lm.position.set(st.x + right.x * 42, 0, st.z + right.z * 42);
      lm.rotation.y = stYaw;
      group.add(lm);
    } else if (st.landmark === 'tmii') {
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(22, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.58, roughness: 0.3 }),
      );
      shell.scale.set(1.3, 0.9, 1.0);
      lm.add(shell);
      lm.position.set(st.x + right.x * 64, 0, st.z + right.z * 64);
      group.add(lm);
    } else if (st.landmark === 'velodrome') {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(30, 34, 16, 20),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.28 }),
      );
      bowl.position.y = 8;
      const roof = new THREE.Mesh(
        new THREE.TorusGeometry(24, 6, 8, 22),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }),
      );
      roof.rotation.x = Math.PI / 2;
      roof.position.y = 16;
      lm.add(bowl, roof);
      lm.position.set(st.x + right.x * 72, 0, st.z + right.z * 72);
      group.add(lm);
    } else if (st.landmark === 'kelapa_gading') {
      const mallOff = 74;
      const mallX = st.x - right.x * mallOff;
      const mallZ = st.z - right.z * mallOff;
      if (isClearOfTrack(mallX, mallZ, 52)) {
        const mall = new THREE.Mesh(new THREE.BoxGeometry(50, 20, 76), commMat);
        mall.position.y = 10;
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(51, 2.2, 77),
          new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.42 }),
        );
        band.position.y = 17.5;
        lm.add(mall, band);
        lm.position.set(mallX, 0, mallZ);
        lm.rotation.y = stYaw;
        group.add(lm);
      }
      const spbuX = st.x + right.x * 52;
      const spbuZ = st.z + right.z * 52;
      if (isClearOfTrack(spbuX, spbuZ, 38)) {
        const spbuGroup = new THREE.Group();
        const spbu = new THREE.Mesh(
          new THREE.BoxGeometry(16, 1.2, 10),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
        );
        spbu.position.y = 5.2;
        spbuGroup.add(spbu);
        spbuGroup.position.set(spbuX, 0, spbuZ);
        spbuGroup.rotation.y = stYaw;
        group.add(spbuGroup);
      }
    } else if (st.id === 'equestrian') {
      const arena = new THREE.Mesh(
        new THREE.BoxGeometry(44, 0.8, 72),
        new THREE.MeshStandardMaterial({ color: 0xc8a97e, roughness: 0.95 }),
      );
      arena.position.set(0, 0.4, 0);
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(12, 14, 52),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }),
      );
      stand.position.set(24, 7, 0);
      lm.add(arena, stand);
      lm.position.set(st.x + right.x * 62, 0, st.z + right.z * 62);
      lm.rotation.y = stYaw;
      group.add(lm);
    } else if (st.id === 'kp_rambutan') {
      const term = new THREE.Mesh(
        new THREE.BoxGeometry(28, 1.4, 62),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 }),
      );
      term.position.set(st.x - right.x * 52, 7.5, st.z - right.z * 52);
      term.rotation.y = stYaw;
      group.add(term);
    } else if (st.id === 'harjamukti') {
      const cjX = st.x - right.x * 62;
      const cjZ = st.z - right.z * 62;
      if (isClearOfTrack(cjX, cjZ, 44)) {
        const cj = new THREE.Mesh(new THREE.BoxGeometry(42, 18, 64), commMat);
        cj.position.set(cjX, 9, cjZ);
        cj.rotation.y = stYaw;
        const cjSign = new THREE.Mesh(
          new THREE.BoxGeometry(43, 2, 65),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35 }),
        );
        cjSign.position.set(cjX, 16, cjZ);
        cjSign.rotation.y = stYaw;
        group.add(cj, cjSign);
      }
    } else if (st.id === 'halim') {
      // Hub Integrasi Kereta Cepat Whoosh Halim flanking viaduct
      const hX = st.x + right.x * 66;
      const hZ = st.z + right.z * 66;
      if (isClearOfTrack(hX, hZ, 46)) {
        const hGroup = new THREE.Group();
        hGroup.position.set(hX, 0, hZ);
        hGroup.rotation.y = stYaw;
        const concourse = new THREE.Mesh(
          new THREE.BoxGeometry(36, 15, 78),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.25 }),
        );
        concourse.position.y = 7.5;
        const whooshRoof = new THREE.Mesh(
          new THREE.BoxGeometry(40, 2.2, 84),
          new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3, metalness: 0.4 }),
        );
        whooshRoof.position.y = 16.0;
        const hTex = makeSignboardTexture('HUB HALIM', 'INTEGRASI KERETA CEPAT WHOOSH', '#0f172a', '#ef4444');
        signTextures.push(hTex);
        const hSign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 22), new THREE.MeshBasicMaterial({ map: hTex }));
        hSign.position.set(-18.4, 11.2, 0);
        hGroup.add(concourse, whooshRoof, hSign);
        group.add(hGroup);
      }
    }
  });

  // ===== ANIMATED LANE-ORGANIZED TRAFFIC VEHICLES (ZERO OVERLAPPING!) =====
  const vehicleHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff7ed });
  const typeWeights: VehicleType[] = [
    'car', 'car', 'car', 'car',
    'motorcycle', 'motorcycle', 'motorcycle',
    'taxi', 'taxi',
    'transjakarta',
    'city_bus',
    'truck',
    'logistics',
    'ambulance',
    'police',
  ];

  // Partition vehicles into 6 dedicated non-overlapping directional lanes (dir ±1, lane 0..2)
  const maxVehicles = 128;
  const laneBuckets: MovingVehicle[][] = [[], [], [], [], [], []];
  const vehicles: MovingVehicle[] = [];
  for (let i = 0; i < maxVehicles; i++) {
    const type = typeWeights[i % typeWeights.length];
    const built = makeVehicleMesh(type, vehicleHeadMat, rand);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    // TransJakarta & City Buses strictly keep inner bus/heavy lanes; motorcycles outer/shoulder lane
    const laneIdx =
      type === 'transjakarta' || type === 'city_bus'
        ? 0
        : type === 'motorcycle'
          ? 2
          : (i % 2) + 1;
    const laneOffset = dir * (4.1 + laneIdx * 3.15);
    const baseSpeed =
      type === 'motorcycle' ? 14.5 + rand() * 4.0 :
      type === 'transjakarta' || type === 'city_bus' || type === 'truck' ? 9.0 + rand() * 3.0 :
      type === 'ambulance' || type === 'police' ? 15.5 + rand() * 3.5 :
      12.0 + rand() * 4.2;

    const bucketIdx = (dir === 1 ? 0 : 3) + laneIdx;
    const slotInLane = laneBuckets[bucketIdx].length;
    const sInit = ((slotInLane + 0.5) / 22) * track.totalLength;

    group.add(built.group);
    const v: MovingVehicle = {
      mesh: built.group,
      s: sInit,
      laneIdx,
      laneOffset,
      dir,
      lengthM: getVehicleLength(type),
      baseSpeed,
      currentSpeed: baseSpeed,
      type,
      tailMat: built.tailMat,
      sirenBar: built.sirenMat,
    };
    vehicles.push(v);
    laneBuckets[bucketIdx].push(v);
  }

  let simClock = 0;
  let trafficTick = 0;
  let lastGateBucket = -1;
  let currentQuality: GraphicsQuality = 'medium';
  const activeSet = new Set<MovingVehicle>();
  const activeRedS: number[] = [];
  const visibleInBucket: MovingVehicle[] = [];

  const setGraphicsQuality = (quality: GraphicsQuality) => {
    currentQuality = quality;
    const showSecondaryProps = quality !== 'low';
    trunkInst.visible = quality !== 'low' || ti > 0;
    canopyInst.visible = true;
    crownInst.visible = showSecondaryProps;
    trafficGates.forEach((g, idx) => {
      g.group.visible = quality === 'low' ? idx % 2 === 0 : true;
    });
  };

  const updateTraffic = (
    dt: number,
    rushFactor: number,
    nightFactor: number,
    rainFactor: number,
    densityScale: number,
    playerS = track.totalLength * 0.5,
    drawDistance = 1450,
    trafficCondition: TrafficCondition = 'auto',
  ) => {
    simClock += dt;
    trafficTick += 1;
    textures.waterMap.offset.y += dt * 0.14;

    if (krlTrain) {
      krlPhase += dt * 0.16;
      const offset = Math.sin(krlPhase) * 260;
      krlTrain.position.set(
        krlAnchorPos.x + krlAnchorTan.x * offset,
        1.9,
        krlAnchorPos.z + krlAnchorTan.z * offset,
      );
    }

    const cycle = 21.5;
    const gateBucket = Math.floor(simClock * 4);
    if (gateBucket !== lastGateBucket) {
      lastGateBucket = gateBucket;
      activeRedS.length = 0;
      for (let idx = 0; idx < trafficGates.length; idx++) {
        const gate = trafficGates[idx];
        if (!gate.group.visible) continue;
        const phase = (simClock + idx * 5.2) % cycle;
        const isGreen = phase < 12;
        const isYellow = phase >= 12 && phase < 14.5;
        const isRed = phase >= 14.5;
        if (isRed) activeRedS.push(gate.s);
        const gHex = isGreen ? 0x22c55e : 0x062412;
        const yHex = isYellow ? 0xf59e0b : 0x261c05;
        const rHex = isRed ? 0xef4444 : 0x260909;
        for (let m = 0; m < gate.greenMats.length; m++) gate.greenMats[m].color.setHex(gHex);
        for (let m = 0; m < gate.yellowMats.length; m++) gate.yellowMats[m].color.setHex(yHex);
        for (let m = 0; m < gate.redMats.length; m++) gate.redMats[m].color.setHex(rHex);
      }
    }

    const glow = Math.max(nightFactor, rainFactor * 0.7);
    vehicleHeadMat.color.setRGB(0.86 + glow * 0.14, 0.86 + glow * 0.12, 0.78 + glow * 0.12);

    const effectiveCond: 'lancar' | 'ramai' | 'macet' =
      trafficCondition === 'auto'
        ? rushFactor > 0.88
          ? 'macet'
          : rushFactor > 0.52
            ? 'ramai'
            : 'lancar'
        : trafficCondition;

    const condDensity = effectiveCond === 'macet' ? 1.0 : effectiveCond === 'ramai' ? 0.76 : 0.44;
    const condSpeedMul = effectiveCond === 'macet' ? 0.36 : effectiveCond === 'ramai' ? 0.85 : 1.18;
    const condHeadway = effectiveCond === 'macet' ? 3.0 : effectiveCond === 'ramai' ? 6.2 : 9.0;

    const qualityFactor = currentQuality === 'low' ? 0.48 : currentQuality === 'medium' ? 0.72 : currentQuality === 'high' ? 0.88 : 1.0;
    const activeCount = Math.min(
      maxVehicles,
      Math.max(16, Math.round(maxVehicles * condDensity * densityScale * qualityFactor)),
    );
    const activeCullRadius = Math.max(580, Math.min(drawDistance * 0.72, 1380));

    // Reuse pre-allocated Set to avoid per-frame GC stalls
    activeSet.clear();
    for (let i = 0; i < activeCount; i++) {
      activeSet.add(vehicles[i]);
    }

    const updateDistantCurves = trafficTick % 2 === 0;
    for (let bIdx = 0; bIdx < laneBuckets.length; bIdx++) {
      const bucket = laneBuckets[bIdx];
      visibleInBucket.length = 0;
      for (let j = 0; j < bucket.length; j++) {
        const v = bucket[j];
        if (!activeSet.has(v)) {
          v.mesh.visible = false;
          continue;
        }
        visibleInBucket.push(v);
      }

      if (visibleInBucket.length === 0) continue;
      // Sort along travel direction so index k is cleanly behind index k+1
      if (visibleInBucket.length > 1) {
        visibleInBucket.sort((a, b) => (a.dir === 1 ? a.s - b.s : b.s - a.s));
      }

      for (let k = 0; k < visibleInBucket.length; k++) {
        const v = visibleInBucket[k];
        let mustSlowOrStop = false;
        let capSpeed = v.baseSpeed;

        if (v.type !== 'ambulance' && v.type !== 'police') {
          for (let r = 0; r < activeRedS.length; r++) {
            const rS = activeRedS[r];
            const distAhead = v.dir === 1 ? rS - v.s : v.s - rS;
            if (distAhead > 4 && distAhead < 24) {
              mustSlowOrStop = true;
              break;
            }
          }
        }

        // Maintain safe longitudinal headway gap behind leader in same lane (zero passing-through!)
        const leader = visibleInBucket[(k + 1) % visibleInBucket.length];
        if (leader !== v) {
          let gapAhead = v.dir === 1 ? leader.s - v.s : v.s - leader.s;
          if (gapAhead < 0) gapAhead += track.totalLength;
          const minSafeGap = (v.lengthM + leader.lengthM) * 0.5 + condHeadway;
          if (gapAhead < minSafeGap) {
            mustSlowOrStop = true;
          } else if (gapAhead < minSafeGap + 14) {
            capSpeed = Math.min(capSpeed, Math.max(2.2, leader.currentSpeed * 0.92));
          }
        }

        const rainSlow = 1 - rainFactor * 0.18;
        const targetSpeed = mustSlowOrStop ? 0 : capSpeed * condSpeedMul * rainSlow;
        v.currentSpeed = THREE.MathUtils.damp(v.currentSpeed, targetSpeed, 4.2, dt);

        v.s += v.dir * v.currentSpeed * dt;
        if (v.s > track.totalLength - 4) v.s = 6;
        if (v.s < 4) v.s = track.totalLength - 6;

        // Distance-based LOD culling: hide meshes beyond active radius while advancing logical position
        const distFromPlayer = Math.abs(v.s - playerS);
        const vis = distFromPlayer <= activeCullRadius;
        v.mesh.visible = vis;
        if (!vis) continue;

        // Distant vehicles update curve matrix every 2nd frame to cut spline lookup cost sharply
        if (distFromPlayer > 360 && !updateDistantCurves) continue;

        v.tailMat.color.setHex(
          mustSlowOrStop || v.currentSpeed < 2.2 || v.currentSpeed < targetSpeed - 1.5
            ? 0xff1f1f
            : nightFactor > 0.35
              ? 0xdc2626
              : 0x6b1414,
        );

        const u = THREE.MathUtils.clamp(v.s / track.totalLength, 0.001, 0.999);
        track.centerCurve.getPointAt(u, pos);
        track.centerCurve.getTangentAt(u, tan).normalize();
        tan.y = 0;
        tan.normalize();
        right.crossVectors(tan, up).normalize();

        v.mesh.position.set(pos.x + right.x * v.laneOffset, 0.24, pos.z + right.z * v.laneOffset);
        lookTarget.set(v.mesh.position.x + tan.x * v.dir, 0.24, v.mesh.position.z + tan.z * v.dir);
        v.mesh.lookAt(lookTarget);

        if (v.sirenBar) {
          const flash = Math.sin(simClock * 14 + k) > 0;
          if (v.type === 'ambulance') v.sirenBar.color.setHex(flash ? 0xef4444 : 0xf8fafc);
          else v.sirenBar.color.setHex(flash ? 0x3b82f6 : 0xef4444);
        }
      }
    }
  };

  const setNightFactor = (factor: number) => {
    glassMat.emissiveIntensity = factor * 1.45;
    aptMat.emissiveIntensity = factor * 1.15;
    commMat.emissiveIntensity = factor * 1.18;
    lampBulbMat.emissiveIntensity = 0.14 + factor * 2.8;
  };

  const setWetness = (rainFactor: number) => {
    roadMat.roughness = THREE.MathUtils.lerp(0.86, 0.2, rainFactor);
    roadMat.metalness = THREE.MathUtils.lerp(0.08, 0.4, rainFactor);
    groundMat.roughness = THREE.MathUtils.lerp(0.94, 0.52, rainFactor);
  };

  return {
    group,
    updateTraffic,
    setGraphicsQuality,
    setNightFactor,
    setWetness,
    dispose: () => {
      signTextures.forEach((t) => t.dispose());
      group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    },
  };
}
