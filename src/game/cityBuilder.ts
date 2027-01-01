import * as THREE from 'three';
import { RouteDef } from './types';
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
  laneOffset: number;
  dir: 1 | -1;
  baseSpeed: number;
  currentSpeed: number;
  type: VehicleType;
  tailMat: THREE.MeshBasicMaterial;
  sirenBar?: THREE.MeshBasicMaterial;
}

interface TrafficSignalGate {
  s: number;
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
  ) => void;
  setNightFactor: (factor: number) => void;
  setWetness: (rainFactor: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeVehicleMesh(
  type: VehicleType,
  headMat: THREE.MeshBasicMaterial,
): { group: THREE.Group; tailMat: THREE.MeshBasicMaterial; sirenMat?: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
  let sirenMat: THREE.MeshBasicMaterial | undefined;
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.65 });

  let len = 4.35;
  let wid = 1.78;
  let h = 1.38;
  let bodyColor = 0xe2e8f0;

  if (type === 'car') {
    const palette = [0xe2e8f0, 0x334155, 0x991b1b, 0x1e3a8a, 0x475569, 0x0f766e, 0xd4d4d8, 0x713f12];
    bodyColor = palette[Math.floor(Math.random() * palette.length)];
  } else if (type === 'taxi') {
    bodyColor = 0x2563eb;
  } else if (type === 'transjakarta') {
    len = 11.6; wid = 2.48; h = 2.98; bodyColor = 0x0284c7;
  } else if (type === 'city_bus') {
    len = 9.6; wid = 2.38; h = 2.82; bodyColor = 0xea580c;
  } else if (type === 'truck') {
    len = 7.6; wid = 2.34; h = 3.1; bodyColor = 0x475569;
  } else if (type === 'motorcycle') {
    len = 1.9; wid = 0.66; h = 1.25; bodyColor = 0x1f2937;
  } else if (type === 'logistics') {
    len = 5.6; wid = 2.04; h = 2.42; bodyColor = 0xf8fafc;
  } else if (type === 'ambulance') {
    len = 5.3; wid = 2.02; h = 2.34; bodyColor = 0xffffff;
  } else if (type === 'police') {
    len = 4.55; wid = 1.85; h = 1.5; bodyColor = 0x1e293b;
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
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 }),
    );
    whiteTop.position.y = 0.4 + h * 0.76;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.74, len - 0.6), glassMat);
    winBand.position.y = 2.08;
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.26, 2.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    acPod.position.set(0, 0.4 + h + 0.12, 0);
    g.add(whiteTop, winBand, acPod);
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

  // Wheels + Alloy Rims
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.24, 8);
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

  // Headlights & dynamic brake taillights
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
  water.position.y = 0.08;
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
  const rand = seededRand(route.id === 'jabodebek_cibubur' ? 202601 : 202602);

  // Expansive ground plane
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
    new THREE.PlaneGeometry(Math.max(6200, size.x + 3800), Math.max(7200, size.z + 3800)),
    groundMat,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center.x, 0, center.z);
  ground.receiveShadow = true;
  group.add(ground);

  // High-res Cracked Asphalt Boulevard Road with drainage & tire polish
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughness,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.05,
    roughness: 0.86,
    metalness: 0.08,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });

  const roadSegLen = 18;
  const roadCount = Math.ceil(track.totalLength / roadSegLen);
  const roadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(26, 0.24, roadSegLen + 0.28), roadMat, roadCount);
  roadInst.receiveShadow = true;
  const sideWalkInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.36, roadSegLen + 0.22), sidewalkMat, roadCount * 2);

  // Streetlamps
  const lampSpacing = 54;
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

  // Fast sampled track centerline coordinates for global building & landmark clearance guard
  const clearanceStep = 14;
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

    [-14.6, 14.6].forEach((swOff, idx) => {
      dummy.position.set(pos.x + right.x * swOff, 0.18 + altRoad * 0.8, pos.z + right.z * swOff);
      lookTarget.set(dummy.position.x + tan.x, 0.18 + altRoad * 0.8, dummy.position.z + tan.z);
      dummy.lookAt(lookTarget);
      dummy.updateMatrix();
      sideWalkInst.setMatrixAt(i * 2 + idx, dummy.matrix);
    });
  }

  for (let i = 0; i < lampCount; i++) {
    const s = i * lampSpacing + 12;
    track.centerCurve.getPointAt(THREE.MathUtils.clamp(s / track.totalLength, 0.001, 0.999), pos);
    track.centerCurve.getTangentAt(THREE.MathUtils.clamp(s / track.totalLength, 0.001, 0.999), tan).normalize();
    tan.y = 0;
    tan.normalize();
    right.crossVectors(tan, up).normalize();
    [-14.4, 14.4].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, 3.8, pos.z + right.z * off);
      dummy.rotation.set(0, 0, 0);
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

  for (let s = 260; s < track.totalLength - 220; s += 380) {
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

    const bar = new THREE.Mesh(new THREE.BoxGeometry(27, 0.45, 0.45), gantryMat);
    bar.position.y = 6.2;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), gantryMat);
    legL.position.set(-13.2, 3.1, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), gantryMat);
    legR.position.set(13.2, 3.1, 0);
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
      const r = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), rM);
      r.position.set(sx, 6.75, 0.22);
      const y = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), yM);
      y.position.set(sx, 6.2, 0.22);
      const gr = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), gM);
      gr.position.set(sx, 5.65, 0.22);
      gate.add(boxG, r, y, gr);
    });

    const halte = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 14), tjMat);
    halte.position.set(16.5, 1.6, 48);
    gate.add(halte);

    const jpo = new THREE.Mesh(
      new THREE.BoxGeometry(31, 0.9, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 }),
    );
    jpo.position.set(0, 6.1, -65);
    gate.add(jpo);

    group.add(gate);
    trafficGates.push({ s, redMats, yellowMats, greenMats });
  }

  // Diverse Building Materials (5 distinct visual silhouettes — NOT plain uniform boxes!)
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

  // Instanced buildings + pitched roofs + mechanical crowns
  const glassInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), glassMat, 200);
  const crownInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.68, 0.12, 0.68), roofMechMat, 200);
  const aptInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), aptMat, 160);
  const commInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), commMat, 200);
  const resInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), resMat, 220);
  const roofCapInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.76, 0.45, 4), roofTerracottaMat, 220);

  // Tropical Roadside Trees
  const maxTrees = 380;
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

  const stepCount = 96;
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
        const tx = pos.x + right.x * (side * (18.6 + rand() * 3.5));
        const tz = pos.z + right.z * (side * (18.6 + rand() * 3.5));
        if (isClearOfTrack(tx, tz, 17)) {
          const sc = 0.8 + rand() * 0.6;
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

      for (let row = 0; row < 2; row++) {
        const distOut = (row === 0 ? 48 : 104) + rand() * 28;
        const bx = pos.x + right.x * (side * distOut) + (rand() - 0.5) * 14;
        const bz = pos.z + right.z * (side * distOut) + (rand() - 0.5) * 14;
        const w = 18 + rand() * 22;
        const d = 18 + rand() * 22;
        const yaw = Math.atan2(tan.x, tan.z);
        // Never allow any procedural building or roof to intrude on viaducts or stations!
        const minClear = Math.max(w, d) * 0.62 + 22;
        if (!isClearOfTrack(bx, bz, minClear)) continue;

        if (density >= 0.8 && gi < 200 && rand() < 0.72) {
          const h = (row === 0 ? 45 : 75) + rand() * (density * 115);
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w, h, d);
          dummy.updateMatrix();
          glassInst.setMatrixAt(gi, dummy.matrix);
          tintColor.setHSL(0.56 + rand() * 0.08, 0.14, 0.78 + rand() * 0.2);
          glassInst.setColorAt(gi, tintColor);

          // Stepped mechanical crown on skyscraper roof
          dummy.position.set(bx, h + 3.5, bz);
          dummy.scale.set(w, 55, d);
          dummy.updateMatrix();
          crownInst.setMatrixAt(gi, dummy.matrix);
          gi++;
        } else if (density >= 0.62 && ai < 160 && rand() < 0.45) {
          const h = 28 + rand() * 44;
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w * 0.95, h, d * 0.8);
          dummy.updateMatrix();
          aptInst.setMatrixAt(ai, dummy.matrix);
          tintColor.setHSL(0.08 + rand() * 0.1, 0.06, 0.82 + rand() * 0.15);
          aptInst.setColorAt(ai, tintColor);
          ai++;
        } else if (density >= 0.5 && ci < 200 && rand() < 0.68) {
          const h = 14 + rand() * 24;
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w * 1.12, h, d * 1.05);
          dummy.updateMatrix();
          commInst.setMatrixAt(ci, dummy.matrix);
          tintColor.setHSL(0.07 + rand() * 0.1, 0.1, 0.74 + rand() * 0.22);
          commInst.setColorAt(ci, tintColor);
          ci++;
        } else if (ri < 220) {
          const h = 6 + rand() * 10;
          dummy.position.set(bx, h / 2, bz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(w * 0.68, h, d * 0.72);
          dummy.updateMatrix();
          resInst.setMatrixAt(ri, dummy.matrix);
          tintColor.setHSL(0.08 + rand() * 0.08, 0.14, 0.78 + rand() * 0.18);
          resInst.setColorAt(ri, tintColor);

          // Terracotta Indonesian pitched roof (limas)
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

  // ===== REAL-WORLD GEOGRAPHIC RECONSTRUCTIONS =====
  // Animated KRL Commuterline train running at Manggarai ground level!
  let krlTrain: THREE.Group | null = null;
  let krlBaseZ = 0;
  let krlCenterX = 0;
  let krlPhase = 0;

  // Tol Jagorawi parallel highway corridor along Cibubur (Harjamukti -> Cawang)
  if (route.id === 'jabodebek_cibubur') {
    const tollPts = route.stations.slice(0, 5).map((st) => new THREE.Vector3(st.x + 28, 0.35, st.z));
    for (let i = 0; i < tollPts.length - 1; i++) {
      const a = tollPts[i];
      const b = tollPts[i + 1];
      const len = a.distanceTo(b);
      const mid = a.clone().lerp(b, 0.5);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, len + 8), roadMat);
      seg.position.copy(mid);
      seg.lookAt(b);
      const barrier = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 1.1, len + 8),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 }),
      );
      barrier.position.set(mid.x, 0.9, mid.z);
      barrier.lookAt(b.x, 0.9, b.z);
      group.add(seg, barrier);
    }
    // Green Tol Jagorawi overhead sign gantry
    const signGantry = new THREE.Group();
    signGantry.position.set(route.stations[1].x + 28, 0, route.stations[1].z - 120);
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
  }

  // Signature Authentic District Landmarks & Waterways (strictly offset perpendicular to track tangent!)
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

    if (st.landmark === 'manggarai') {
      const canal = buildCanalSegment(st.x - right.x * 46, st.z - right.z * 46, 340, 26, stYaw, waterMat, embankmentMat);
      group.add(canal);

      const sluiceX = st.x - right.x * 46;
      const sluiceZ = st.z - right.z * 46;
      const sluice = new THREE.Mesh(new THREE.BoxGeometry(30, 5.2, 4.5), embankmentMat);
      sluice.position.set(sluiceX, 2.8, sluiceZ);
      sluice.rotation.y = stYaw;
      group.add(sluice);

      const pasarayaX = st.x + right.x * 68;
      const pasarayaZ = st.z + right.z * 68;
      const pasaraya = new THREE.Mesh(new THREE.BoxGeometry(44, 28, 52), commMat);
      pasaraya.position.set(pasarayaX, 14, pasarayaZ);
      pasaraya.rotation.y = stYaw;
      const pSign = new THREE.Mesh(
        new THREE.BoxGeometry(45, 2.4, 53),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, emissive: 0x0d9488, emissiveIntensity: 0.4 }),
      );
      pSign.position.set(pasarayaX, 24, pasarayaZ);
      pSign.rotation.y = stYaw;
      group.add(pasaraya, pSign);

      const shedX = st.x + right.x * 48;
      const shedZ = st.z + right.z * 48;
      const krlShed = new THREE.Mesh(
        new THREE.BoxGeometry(32, 11, 88),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
      );
      krlShed.position.set(shedX, 5.5, shedZ);
      krlShed.rotation.y = stYaw;
      group.add(krlShed);

      krlTrain = new THREE.Group();
      const krlMat = new THREE.MeshStandardMaterial({ map: textures.krlLivery, roughness: 0.35, metalness: 0.5 });
      for (let c = 0; c < 4; c++) {
        const car = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.4, 17.5), krlMat);
        car.position.z = c * 18.2 - 27;
        krlTrain.add(car);
      }
      krlCenterX = st.x + right.x * 36;
      krlBaseZ = st.z + right.z * 36;
      krlTrain.position.set(krlCenterX, 1.85, krlBaseZ);
      krlTrain.rotation.y = stYaw;
      group.add(krlTrain);
    } else if (st.landmark === 'dukuh_atas' || st.landmark === 'sudirman_hi') {
      if (st.landmark === 'dukuh_atas') {
        const bkbX = st.x - right.x * 52;
        const bkbZ = st.z - right.z * 52;
        const bkb = buildCanalSegment(bkbX, bkbZ, 320, 28, stYaw, waterMat, embankmentMat);
        group.add(bkb);

        // Sweeping JPM Serambi Temu pedestrian skybridge raised safely above viaduct & train envelope (y >= 19.6m!)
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

      const h = st.landmark === 'dukuh_atas' ? 205 : 172;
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
      const tSide = st.landmark === 'dukuh_atas' ? 66 : -68;
      lm.position.set(st.x + right.x * tSide, 0, st.z + right.z * tSide);
      lm.rotation.y = stYaw;
      group.add(lm);
    } else if (st.landmark === 'pancoran') {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(4, 25, 4), embankmentMat);
      arch.position.set(0, 12.5, 0);
      arch.rotation.z = -0.32;
      const fig = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 10, 6),
        new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.8, roughness: 0.3 }),
      );
      fig.position.set(4.8, 26, 0);
      fig.rotation.z = -1.1;
      lm.add(arch, fig);
      lm.position.set(st.x + right.x * 46, 0, st.z + right.z * 46);
      group.add(lm);
    } else if (st.landmark === 'tmii') {
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(20, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.58, roughness: 0.3 }),
      );
      shell.scale.set(1.3, 0.9, 1.0);
      lm.add(shell);
      lm.position.set(st.x + right.x * 64, 0, st.z + right.z * 64);
      group.add(lm);
    } else if (st.landmark === 'velodrome') {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(30, 34, 16, 22),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.28 }),
      );
      bowl.position.y = 8;
      const roof = new THREE.Mesh(
        new THREE.TorusGeometry(24, 6, 10, 26),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }),
      );
      roof.rotation.x = Math.PI / 2;
      roof.position.y = 16;
      lm.add(bowl, roof);
      lm.position.set(st.x + right.x * 72, 0, st.z + right.z * 72);
      group.add(lm);
    } else if (st.landmark === 'kelapa_gading') {
      // Strictly perpendicular to Boulevard Utara & Boulevard Selatan diagonal track!
      // Keeps Pegangsaan Dua, Boulevard Utara, and Boulevard Selatan platforms & rails 100% OPEN with zero wall blocking!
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
      // SPBU red-white fuel canopy well clear on the opposite side of the boulevard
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
    }
  });

  // Animated Traffic Vehicles Pool (9 types + dynamic brake lights!)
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

  const maxVehicles = 96;
  const vehicles: MovingVehicle[] = [];
  for (let i = 0; i < maxVehicles; i++) {
    const type = typeWeights[i % typeWeights.length];
    const built = makeVehicleMesh(type, vehicleHeadMat);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const laneIdx = i % 3;
    const laneOffset = dir * (4.2 + laneIdx * 3.1);
    const baseSpeed =
      type === 'motorcycle' ? 14 + rand() * 5 :
      type === 'transjakarta' || type === 'city_bus' || type === 'truck' ? 8.5 + rand() * 3.5 :
      type === 'ambulance' || type === 'police' ? 15.5 + rand() * 4 :
      11.5 + rand() * 5;
    group.add(built.group);
    vehicles.push({
      mesh: built.group,
      s: rand() * track.totalLength,
      laneOffset,
      dir,
      baseSpeed,
      currentSpeed: baseSpeed,
      type,
      tailMat: built.tailMat,
      sirenBar: built.sirenMat,
    });
  }

  let simClock = 0;

  const updateTraffic = (
    dt: number,
    rushFactor: number,
    nightFactor: number,
    rainFactor: number,
    densityScale: number,
  ) => {
    simClock += dt;

    // Gentle scrolling ripple on Jakarta river/canal water
    textures.waterMap.offset.y += dt * 0.14;

    // Move KRL Commuterline at Manggarai
    if (krlTrain) {
      krlPhase += dt * 0.18;
      krlTrain.position.z = krlBaseZ + Math.sin(krlPhase) * 85;
      krlTrain.position.x = krlCenterX;
    }

    const cycle = 21.5;
    const activeRedS: number[] = [];
    trafficGates.forEach((gate, idx) => {
      const phase = (simClock + idx * 5.2) % cycle;
      const isGreen = phase < 12;
      const isYellow = phase >= 12 && phase < 14.5;
      const isRed = phase >= 14.5;
      if (isRed) activeRedS.push(gate.s);
      gate.greenMats.forEach((m) => m.color.setHex(isGreen ? 0x22c55e : 0x062412));
      gate.yellowMats.forEach((m) => m.color.setHex(isYellow ? 0xf59e0b : 0x261c05));
      gate.redMats.forEach((m) => m.color.setHex(isRed ? 0xef4444 : 0x260909));
    });

    const glow = Math.max(nightFactor, rainFactor * 0.7);
    vehicleHeadMat.color.setRGB(0.85 + glow * 0.15, 0.85 + glow * 0.12, 0.75 + glow * 0.1);

    const activeCount = Math.min(maxVehicles, Math.round(maxVehicles * (0.5 + rushFactor * 0.42) * densityScale));

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      v.mesh.visible = i < activeCount;
      if (!v.mesh.visible) continue;

      let mustStop = false;
      if (v.type !== 'ambulance' && v.type !== 'police') {
        for (const rS of activeRedS) {
          const distAhead = v.dir === 1 ? rS - v.s : v.s - rS;
          if (distAhead > 4 && distAhead < 24) {
            mustStop = true;
            break;
          }
        }
      }

      const rainSlow = 1 - rainFactor * 0.2;
      const rushSlow = 1 - rushFactor * 0.25;
      const targetSpeed = mustStop ? 0 : v.baseSpeed * rainSlow * rushSlow;
      v.currentSpeed = THREE.MathUtils.damp(v.currentSpeed, targetSpeed, 3.8, dt);

      // Dynamic bright brake lights when braking/stopped!
      v.tailMat.color.setHex(mustStop || v.currentSpeed < targetSpeed - 1.5 ? 0xff1f1f : nightFactor > 0.35 ? 0xdc2626 : 0x6b1414);

      v.s += v.dir * v.currentSpeed * dt;
      if (v.s > track.totalLength - 4) v.s = 6;
      if (v.s < 4) v.s = track.totalLength - 6;

      track.centerCurve.getPointAt(THREE.MathUtils.clamp(v.s / track.totalLength, 0.001, 0.999), pos);
      track.centerCurve.getTangentAt(THREE.MathUtils.clamp(v.s / track.totalLength, 0.001, 0.999), tan).normalize();
      tan.y = 0;
      tan.normalize();
      right.crossVectors(tan, up).normalize();

      v.mesh.position.set(pos.x + right.x * v.laneOffset, 0.24, pos.z + right.z * v.laneOffset);
      lookTarget.set(v.mesh.position.x + tan.x * v.dir, 0.24, v.mesh.position.z + tan.z * v.dir);
      v.mesh.lookAt(lookTarget);

      if (v.sirenBar) {
        const flash = Math.sin(simClock * 14 + i) > 0;
        if (v.type === 'ambulance') v.sirenBar.color.setHex(flash ? 0xef4444 : 0xf8fafc);
        else v.sirenBar.color.setHex(flash ? 0x3b82f6 : 0xef4444);
      }
    }
  };

  const setNightFactor = (factor: number) => {
    glassMat.emissiveIntensity = factor * 1.18;
    aptMat.emissiveIntensity = factor * 0.92;
    commMat.emissiveIntensity = factor * 0.95;
    lampBulbMat.emissiveIntensity = 0.1 + factor * 2.2;
  };

  const setWetness = (rainFactor: number) => {
    roadMat.roughness = THREE.MathUtils.lerp(0.86, 0.2, rainFactor);
    roadMat.metalness = THREE.MathUtils.lerp(0.08, 0.4, rainFactor);
    groundMat.roughness = THREE.MathUtils.lerp(0.94, 0.52, rainFactor);
  };

  return {
    group,
    updateTraffic,
    setNightFactor,
    setWetness,
    dispose: () => {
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
