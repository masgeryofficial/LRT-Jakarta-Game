import * as THREE from 'three';
import { RouteDef, TrainId } from './types';
import { TRAIN_SPECS } from './data/routes';
import { BuiltTrack } from './trackBuilder';
import { getCarBenchZones, getCarDoorLocalZ, getTrainsetDoorWorldOffsetsZ } from './trainBuilder';

type Gender = 'male' | 'female';
type HumanRole = 'worker' | 'student' | 'casual' | 'elder' | 'child' | 'staff' | 'security';
type StationPose =
  | 'walk'
  | 'sit'
  | 'phone'
  | 'talk'
  | 'wait_psd'
  | 'wait_corner'
  | 'concourse'
  | 'boarder'
  | 'alighter'
  | 'street';

interface StationHuman {
  stationIdx: number;
  side: -1 | 1;
  gender: Gender;
  role: HumanRole;
  pose: StationPose;
  baseX: number;
  baseZ: number;
  targetDoorZ: number;
  heightScale: number;
  phase: number;
  walkSpeed: number;
  hasBag: boolean;
  hasHijab: boolean;
  hasSkirt: boolean;
  hasLongHair: boolean;
  skinHex: number;
  hairHex: number;
  topHex: number;
  bottomHex: number;
  bagHex: number;
  boardingProgress: number;
  talkPartnerYaw?: number;
  // Precomputed spline frame for stationary poses (eliminates per-frame CatmullRom lookups!)
  cachedPos?: THREE.Vector3;
  cachedTan?: THREE.Vector3;
  cachedRight?: THREE.Vector3;
}

export interface BuiltStationHumans {
  group: THREE.Group;
  update: (
    dt: number,
    trainS: number,
    activeStationIdx: number,
    doorsOpen: boolean,
    platformSide: -1 | 1,
    rushFactor: number,
    densityScale: number,
  ) => void;
  dispose: () => void;
}

interface CarriageRider {
  carIndex: number;
  gender: Gender;
  role: HumanRole;
  seated: boolean;
  vestibuleDoorSide: -1 | 1 | 0; // Non-zero if near doorway for subtle alighting step
  localX: number;
  localZ: number;
  baseYaw: number;
  heightScale: number;
  phase: number;
  hasBag: boolean;
  hasHijab: boolean;
  hasSkirt: boolean;
  hasLongHair: boolean;
  holdsStrap: -1 | 0 | 1; // -1 left hand up, +1 right hand up
  skinHex: number;
  hairHex: number;
  topHex: number;
  bottomHex: number;
  bagHex: number;
  stepOutOffset: number;
  swayZ: number;
  swayX: number;
}

export type CarriageUpdateMode = 'hidden' | 'throttled' | 'full';

export interface BuiltCarriagePassengers {
  groups: THREE.Group[]; // One group parented inside each train car
  update: (
    dt: number,
    accelMs2: number,
    lateralSway: number,
    doorProgress: number,
    platformSide: -1 | 1,
    rushFactor: number,
    densityScale: number,
    mode?: CarriageUpdateMode,
  ) => void;
  dispose: () => void;
}

// Color palettes reflecting realistic everyday Indonesian commuters (pria & wanita)
const SKIN_TONES = [0xe6be9e, 0xd9a27c, 0xc88d64, 0xecd0b6, 0xb87c54, 0xdfb18d];
const MALE_HAIR = [0x151210, 0x201814, 0x2b211b, 0x3a2f28];
const FEMALE_HAIR = [0x14100e, 0x231915, 0x35241b, 0x1e1b18];
const HIJAB_COLORS = [0x6b21a8, 0x0f766e, 0x9f1239, 0x1e3a8a, 0x475569, 0xb45309, 0xbe185d, 0x334155, 0x5b21b6];
const MALE_TOPS = [0xf8fafc, 0x1e3a8a, 0x334155, 0x0f766e, 0x475569, 0x1d4ed8, 0x27272a, 0x3f6212, 0x7c2d12];
const FEMALE_TOPS = [0xfef2f2, 0xfdf2f8, 0xe0f2fe, 0xbe185d, 0x0d9488, 0x7e22ce, 0xf59e0b, 0x1d4ed8, 0xe11d48, 0x047857, 0xf8fafc];
const MALE_BOTTOMS = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f3f46, 0x292524, 0x0f172a];
const FEMALE_BOTTOMS = [0x1e293b, 0x475569, 0x581c87, 0x831843, 0x115e59, 0x334155, 0x44403c];
const BAG_COLORS = [0x27272a, 0x3b2f2f, 0x1e293b, 0x7c2d12, 0x4c1d95, 0x0f172a];

/**
 * Generates a realistic neutral-toned human face texture so men & women look natural up close
 * inside train carriages and on curved station platforms (never blank spheres!).
 * Note: Three.js SphereGeometry places UV u=0.5 along +X, so we rotate head geometry -PI/2 on Y
 * so the painted face aligns straight with local +Z (forward heading!).
 */
function createHumanFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Base neutral skin multiplier (multiplied cleanly by per-instance skinTone color!)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle forehead/cheek shading
  const grad = ctx.createRadialGradient(64, 62, 16, 64, 64, 58);
  grad.addColorStop(0, 'rgba(255,250,245,0.2)');
  grad.addColorStop(1, 'rgba(130,90,65,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Soft cheeks
  ctx.fillStyle = 'rgba(220,130,120,0.18)';
  ctx.beginPath();
  ctx.ellipse(47, 72, 9, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(81, 72, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows
  ctx.strokeStyle = 'rgba(35,24,18,0.78)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(43, 52);
  ctx.quadraticCurveTo(51, 49, 58, 52);
  ctx.moveTo(70, 52);
  ctx.quadraticCurveTo(77, 49, 85, 52);
  ctx.stroke();

  // Eyes (whites + dark irises + subtle lash line)
  [51, 77].forEach((ex) => {
    ctx.fillStyle = '#f8f8f6';
    ctx.beginPath();
    ctx.ellipse(ex, 60, 5.2, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#241812';
    ctx.beginPath();
    ctx.arc(ex, 60, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(ex - 0.8, 59.1, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(24,16,12,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ex - 5.2, 59.5);
    ctx.quadraticCurveTo(ex, 56.2, ex + 5.2, 59.5);
    ctx.stroke();
  });

  // Subtle nose bridge & nostril shading
  ctx.fillStyle = 'rgba(110,70,50,0.22)';
  ctx.beginPath();
  ctx.ellipse(64, 68, 2.8, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(90,55,40,0.38)';
  ctx.beginPath();
  ctx.arc(61.5, 73.5, 1.3, 0, Math.PI * 2);
  ctx.arc(66.5, 73.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Natural gentle mouth/lips
  ctx.strokeStyle = 'rgba(135,68,62,0.75)';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(56, 83);
  ctx.quadraticCurveTo(64, 86.2, 72, 83);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface HumanPartPool {
  headInst: THREE.InstancedMesh;
  neckInst: THREE.InstancedMesh;
  hairShortInst: THREE.InstancedMesh;
  hairLongInst: THREE.InstancedMesh;
  hijabDrapeInst: THREE.InstancedMesh;
  maleTorsoInst: THREE.InstancedMesh;
  femaleTorsoInst: THREE.InstancedMesh;
  pelvisInst: THREE.InstancedMesh;
  skirtInst: THREE.InstancedMesh;
  armLInst: THREE.InstancedMesh;
  armRInst: THREE.InstancedMesh;
  handLInst: THREE.InstancedMesh;
  handRInst: THREE.InstancedMesh;
  legLInst: THREE.InstancedMesh;
  legRInst: THREE.InstancedMesh;
  shoeLInst: THREE.InstancedMesh;
  shoeRInst: THREE.InstancedMesh;
  bagInst: THREE.InstancedMesh;
  phoneInst: THREE.InstancedMesh;
  all: THREE.InstancedMesh[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  faceTex: THREE.CanvasTexture;
}

function createHumanPool(count: number): HumanPartPool {
  const faceTex = createHumanFaceTexture();

  // Head rotated so face UV center points strictly along local +Z (balanced segments for Android!)
  const headGeo = new THREE.SphereGeometry(0.108, 10, 8);
  headGeo.rotateY(-Math.PI / 2);
  headGeo.scale(0.91, 1.07, 0.96);

  const neckGeo = new THREE.CylinderGeometry(0.044, 0.052, 0.088, 6);

  // Short hair / cap dome
  const hairShortGeo = new THREE.SphereGeometry(0.118, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hairShortGeo.scale(0.94, 1.05, 1.02);

  // Long hair flowing cleanly behind head & shoulders for women
  const hairLongGeo = new THREE.CylinderGeometry(0.095, 0.118, 0.30, 8);
  hairLongGeo.scale(1.05, 1.0, 0.56);

  // Layered modern Indonesian hijab drape covering head & upper shoulders gracefully
  const hijabDrapeGeo = new THREE.CylinderGeometry(0.112, 0.195, 0.30, 8);
  hijabDrapeGeo.scale(1.02, 1.0, 0.84);

  // Distinct MALE vs FEMALE torso silhouettes
  const maleTorsoGeo = new THREE.CylinderGeometry(0.198, 0.155, 0.47, 8);
  maleTorsoGeo.scale(1.08, 1.0, 0.68);

  const femaleTorsoGeo = new THREE.CylinderGeometry(0.158, 0.132, 0.44, 8);
  femaleTorsoGeo.scale(1.04, 1.0, 0.72);

  const pelvisGeo = new THREE.CylinderGeometry(0.148, 0.142, 0.14, 8);
  pelvisGeo.scale(1.08, 1.0, 0.74);

  // Flowing skirt/gamis silhouette for women wearing skirts
  const skirtGeo = new THREE.CylinderGeometry(0.145, 0.22, 0.48, 8);
  skirtGeo.scale(1.06, 1.0, 0.82);

  const armGeo = new THREE.CapsuleGeometry(0.041, 0.36, 4, 6);
  armGeo.translate(0, -0.21, 0);
  const handGeo = new THREE.SphereGeometry(0.039, 6, 5);
  const legGeo = new THREE.CapsuleGeometry(0.053, 0.56, 4, 6);
  legGeo.translate(0, -0.33, 0);
  const shoeGeo = new THREE.BoxGeometry(0.105, 0.068, 0.215);
  const bagGeo = new THREE.BoxGeometry(0.22, 0.30, 0.115);
  const phoneGeo = new THREE.BoxGeometry(0.055, 0.105, 0.013);

  const skinFaceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.65, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  const hijabMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.03 });
  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.04 });
  const armMat = new THREE.MeshStandardMaterial({ roughness: 0.74 });
  const legMat = new THREE.MeshStandardMaterial({ roughness: 0.80 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1b212c, roughness: 0.52 });
  const bagMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
  const phoneMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd });

  const headInst = new THREE.InstancedMesh(headGeo, skinFaceMat, count);
  const neckInst = new THREE.InstancedMesh(neckGeo, skinMat, count);
  const hairShortInst = new THREE.InstancedMesh(hairShortGeo, hairMat, count);
  const hairLongInst = new THREE.InstancedMesh(hairLongGeo, hairMat, count);
  const hijabDrapeInst = new THREE.InstancedMesh(hijabDrapeGeo, hijabMat, count);
  const maleTorsoInst = new THREE.InstancedMesh(maleTorsoGeo, torsoMat, count);
  const femaleTorsoInst = new THREE.InstancedMesh(femaleTorsoGeo, torsoMat, count);
  const pelvisInst = new THREE.InstancedMesh(pelvisGeo, legMat, count);
  const skirtInst = new THREE.InstancedMesh(skirtGeo, legMat, count);
  const armLInst = new THREE.InstancedMesh(armGeo, armMat, count);
  const armRInst = new THREE.InstancedMesh(armGeo, armMat, count);
  const handLInst = new THREE.InstancedMesh(handGeo, skinMat, count);
  const handRInst = new THREE.InstancedMesh(handGeo, skinMat, count);
  const legLInst = new THREE.InstancedMesh(legGeo, legMat, count);
  const legRInst = new THREE.InstancedMesh(legGeo, legMat, count);
  const shoeLInst = new THREE.InstancedMesh(shoeGeo, shoeMat, count);
  const shoeRInst = new THREE.InstancedMesh(shoeGeo, shoeMat, count);
  const bagInst = new THREE.InstancedMesh(bagGeo, bagMat, count);
  const phoneInst = new THREE.InstancedMesh(phoneGeo, phoneMat, count);

  const all = [
    headInst,
    neckInst,
    hairShortInst,
    hairLongInst,
    hijabDrapeInst,
    maleTorsoInst,
    femaleTorsoInst,
    pelvisInst,
    skirtInst,
    armLInst,
    armRInst,
    handLInst,
    handRInst,
    legLInst,
    legRInst,
    shoeLInst,
    shoeRInst,
    bagInst,
    phoneInst,
  ];
  all.forEach((im) => {
    im.frustumCulled = false;
  });

  return {
    headInst,
    neckInst,
    hairShortInst,
    hairLongInst,
    hijabDrapeInst,
    maleTorsoInst,
    femaleTorsoInst,
    pelvisInst,
    skirtInst,
    armLInst,
    armRInst,
    handLInst,
    handRInst,
    legLInst,
    legRInst,
    shoeLInst,
    shoeRInst,
    bagInst,
    phoneInst,
    all,
    geometries: [
      headGeo,
      neckGeo,
      hairShortGeo,
      hairLongGeo,
      hijabDrapeGeo,
      maleTorsoGeo,
      femaleTorsoGeo,
      pelvisGeo,
      skirtGeo,
      armGeo,
      handGeo,
      legGeo,
      shoeGeo,
      bagGeo,
      phoneGeo,
    ],
    materials: [skinFaceMat, skinMat, hairMat, hijabMat, torsoMat, armMat, legMat, shoeMat, bagMat, phoneMat],
    faceTex,
  };
}

function applyIdentityColors(
  pool: HumanPartPool,
  i: number,
  p: {
    skinHex: number;
    hairHex: number;
    topHex: number;
    bottomHex: number;
    bagHex: number;
  },
): void {
  const c = new THREE.Color();
  c.setHex(p.skinHex);
  pool.headInst.setColorAt(i, c);
  pool.neckInst.setColorAt(i, c);
  pool.handLInst.setColorAt(i, c);
  pool.handRInst.setColorAt(i, c);

  c.setHex(p.hairHex);
  pool.hairShortInst.setColorAt(i, c);
  pool.hairLongInst.setColorAt(i, c);
  pool.hijabDrapeInst.setColorAt(i, c);

  c.setHex(p.topHex);
  pool.maleTorsoInst.setColorAt(i, c);
  pool.femaleTorsoInst.setColorAt(i, c);
  pool.armLInst.setColorAt(i, c);
  pool.armRInst.setColorAt(i, c);

  c.setHex(p.bottomHex);
  pool.pelvisInst.setColorAt(i, c);
  pool.skirtInst.setColorAt(i, c);
  pool.legLInst.setColorAt(i, c);
  pool.legRInst.setColorAt(i, c);

  c.setHex(p.bagHex);
  pool.bagInst.setColorAt(i, c);
}

function flushInstanceColors(pool: HumanPartPool): void {
  pool.all.forEach((im) => {
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });
}

function hideInstance(pool: HumanPartPool, i: number, dummy: THREE.Object3D): void {
  dummy.position.set(0, -100, 0);
  dummy.scale.set(0.001, 0.001, 0.001);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  pool.all.forEach((im) => im.setMatrixAt(i, dummy.matrix));
}

function poseHumanAt(
  pool: HumanPartPool,
  i: number,
  dummy: THREE.Object3D,
  opts: {
    x: number;
    footY: number;
    z: number;
    yaw: number;
    scale: number;
    gender: Gender;
    hasHijab: boolean;
    hasLongHair: boolean;
    hasSkirt: boolean;
    hasBag: boolean;
    seated: boolean;
    walkSwing: number;
    breath: number;
    headPitch: number;
    headYawOffset: number;
    armLRx: number;
    armRRx: number;
    armLRz?: number;
    armRRz?: number;
    showPhone: boolean;
    swayPitch?: number;
    swayRoll?: number;
  },
): void {
  const sc = opts.scale;
  const isFemale = opts.gender === 'female';
  const shoulderHalf = (isFemale ? 0.195 : 0.228) * sc;
  const forwardX = Math.sin(opts.yaw);
  const forwardZ = Math.cos(opts.yaw);
  const sideX = Math.cos(opts.yaw);
  const sideZ = -Math.sin(opts.yaw);

  // Subtle inertia sway shift for standing passengers inside moving train
  const pitch = opts.swayPitch ?? 0;
  const roll = opts.swayRoll ?? 0;
  const hipY = opts.footY + (opts.seated ? 0.48 : 0.72) * sc;
  const torsoShiftX = sideX * Math.sin(roll) * 0.12 * sc + forwardX * Math.sin(pitch) * 0.12 * sc;
  const torsoShiftZ = sideZ * Math.sin(roll) * 0.12 * sc + forwardZ * Math.sin(pitch) * 0.12 * sc;
  const shoulderY = hipY + (isFemale ? 0.49 : 0.52) * sc + opts.breath;
  const neckY = shoulderY + 0.055 * sc;
  const headY = neckY + 0.138 * sc;

  dummy.scale.set(sc, sc, sc);

  // Pelvis & Optional Flowing Skirt
  dummy.position.set(opts.x, hipY + 0.06 * sc, opts.z);
  dummy.rotation.set(0, opts.yaw, 0);
  dummy.updateMatrix();
  pool.pelvisInst.setMatrixAt(i, dummy.matrix);

  if (opts.hasSkirt && !opts.seated) {
    dummy.position.set(opts.x, hipY - 0.16 * sc, opts.z);
    dummy.rotation.set(0, opts.yaw, 0);
    dummy.scale.set(sc, sc, sc);
  } else {
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
  }
  dummy.updateMatrix();
  pool.skirtInst.setMatrixAt(i, dummy.matrix);

  // Male OR Female torso
  const tx = opts.x + torsoShiftX;
  const tz = opts.z + torsoShiftZ;
  dummy.position.set(tx, hipY + 0.29 * sc + opts.breath, tz);
  dummy.rotation.set(pitch, opts.yaw, roll);
  dummy.scale.set(sc, sc, sc);
  dummy.updateMatrix();
  pool.maleTorsoInst.setMatrixAt(i, dummy.matrix);
  pool.femaleTorsoInst.setMatrixAt(i, dummy.matrix);

  // Hide the opposite gender torso cleanly
  dummy.position.set(0, -100, 0);
  dummy.scale.set(0.001, 0.001, 0.001);
  dummy.updateMatrix();
  if (isFemale) pool.maleTorsoInst.setMatrixAt(i, dummy.matrix);
  else pool.femaleTorsoInst.setMatrixAt(i, dummy.matrix);

  // Neck, Face Head, Hair / Hijab
  dummy.scale.set(sc, sc, sc);
  dummy.position.set(tx, neckY, tz);
  dummy.rotation.set(pitch, opts.yaw, roll);
  dummy.updateMatrix();
  pool.neckInst.setMatrixAt(i, dummy.matrix);

  dummy.position.set(tx, headY, tz);
  dummy.rotation.set(opts.headPitch + pitch * 0.6, opts.yaw + opts.headYawOffset, roll * 0.5);
  dummy.updateMatrix();
  pool.headInst.setMatrixAt(i, dummy.matrix);
  pool.hairShortInst.setMatrixAt(i, dummy.matrix);

  if (opts.hasHijab) {
    dummy.position.set(tx, headY - 0.145 * sc, tz);
    dummy.rotation.set(pitch, opts.yaw, roll);
    dummy.scale.set(sc, sc, sc);
  } else {
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
  }
  dummy.updateMatrix();
  pool.hijabDrapeInst.setMatrixAt(i, dummy.matrix);

  if (!opts.hasHijab && opts.hasLongHair) {
    dummy.position.set(tx - forwardX * 0.048 * sc, headY - 0.11 * sc, tz - forwardZ * 0.048 * sc);
    dummy.rotation.set(opts.headPitch * 0.4, opts.yaw + opts.headYawOffset, 0);
    dummy.scale.set(sc, sc, sc);
  } else {
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
  }
  dummy.updateMatrix();
  pool.hairLongInst.setMatrixAt(i, dummy.matrix);

  // Arms & Hands
  const armLRz = opts.armLRz ?? 0.06;
  const armRRz = opts.armRRz ?? -0.06;
  dummy.scale.set(sc, sc, sc);

  dummy.position.set(tx + sideX * shoulderHalf, shoulderY - 0.02 * sc, tz + sideZ * shoulderHalf);
  dummy.rotation.set(opts.armLRx, opts.yaw, armLRz);
  dummy.updateMatrix();
  pool.armLInst.setMatrixAt(i, dummy.matrix);

  dummy.position.set(
    tx + sideX * (shoulderHalf + 0.015 * sc) - forwardX * Math.sin(opts.armLRx) * 0.42 * sc,
    shoulderY - Math.cos(opts.armLRx) * 0.42 * sc,
    tz + sideZ * (shoulderHalf + 0.015 * sc) - forwardZ * Math.sin(opts.armLRx) * 0.42 * sc,
  );
  dummy.rotation.set(0, opts.yaw, 0);
  dummy.updateMatrix();
  pool.handLInst.setMatrixAt(i, dummy.matrix);

  dummy.position.set(tx - sideX * shoulderHalf, shoulderY - 0.02 * sc, tz - sideZ * shoulderHalf);
  dummy.rotation.set(opts.armRRx, opts.yaw, armRRz);
  dummy.updateMatrix();
  pool.armRInst.setMatrixAt(i, dummy.matrix);

  dummy.position.set(
    tx - sideX * (shoulderHalf + 0.015 * sc) - forwardX * Math.sin(opts.armRRx) * 0.42 * sc,
    shoulderY - Math.cos(opts.armRRx) * 0.42 * sc,
    tz - sideZ * (shoulderHalf + 0.015 * sc) - forwardZ * Math.sin(opts.armRRx) * 0.42 * sc,
  );
  dummy.rotation.set(0, opts.yaw, 0);
  dummy.updateMatrix();
  pool.handRInst.setMatrixAt(i, dummy.matrix);

  // Commuter backpack / shoulder bag
  if (opts.hasBag) {
    const bagOff = isFemale ? -sideX * 0.16 * sc : -forwardX * 0.16 * sc;
    const bagOffZ = isFemale ? -sideZ * 0.16 * sc : -forwardZ * 0.16 * sc;
    dummy.position.set(tx + bagOff, hipY + 0.30 * sc + opts.breath, tz + bagOffZ);
    dummy.rotation.set(pitch, opts.yaw, roll);
    dummy.scale.set(isFemale ? sc * 0.85 : sc, isFemale ? sc * 0.82 : sc, sc);
  } else {
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
  }
  dummy.updateMatrix();
  pool.bagInst.setMatrixAt(i, dummy.matrix);

  // Smartphone
  if (opts.showPhone) {
    dummy.position.set(
      tx - sideX * 0.13 * sc + forwardX * 0.29 * sc,
      shoulderY - 0.14 * sc,
      tz - sideZ * 0.13 * sc + forwardZ * 0.29 * sc,
    );
    dummy.rotation.set(-0.55, opts.yaw, 0);
    dummy.scale.set(sc, sc, sc);
  } else {
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
  }
  dummy.updateMatrix();
  pool.phoneInst.setMatrixAt(i, dummy.matrix);

  // Legs & Shoes
  const legAngleL = opts.seated ? -Math.PI / 2 : opts.walkSwing;
  const legAngleR = opts.seated ? -Math.PI / 2 : -opts.walkSwing;
  const legHalf = (isFemale ? 0.086 : 0.095) * sc;

  dummy.scale.set(sc, sc, sc);
  dummy.position.set(opts.x + sideX * legHalf, hipY, opts.z + sideZ * legHalf);
  dummy.rotation.set(legAngleL, opts.yaw, 0);
  dummy.updateMatrix();
  pool.legLInst.setMatrixAt(i, dummy.matrix);

  dummy.position.set(opts.x - sideX * legHalf, hipY, opts.z - sideZ * legHalf);
  dummy.rotation.set(legAngleR, opts.yaw, 0);
  dummy.updateMatrix();
  pool.legRInst.setMatrixAt(i, dummy.matrix);

  const shoeOffL = opts.seated ? 0.42 * sc : -Math.sin(legAngleL) * 0.62 * sc;
  const shoeOffR = opts.seated ? 0.42 * sc : -Math.sin(legAngleR) * 0.62 * sc;
  dummy.position.set(opts.x + sideX * legHalf + forwardX * shoeOffL, opts.footY + 0.036, opts.z + sideZ * legHalf + forwardZ * shoeOffL);
  dummy.rotation.set(0, opts.yaw, 0);
  dummy.updateMatrix();
  pool.shoeLInst.setMatrixAt(i, dummy.matrix);

  dummy.position.set(opts.x - sideX * legHalf + forwardX * shoeOffR, opts.footY + 0.036, opts.z - sideZ * legHalf + forwardZ * shoeOffR);
  dummy.updateMatrix();
  pool.shoeRInst.setMatrixAt(i, dummy.matrix);
}

function disposeHumanPool(pool: HumanPartPool): void {
  pool.geometries.forEach((g) => g.dispose());
  pool.materials.forEach((m) => m.dispose());
  pool.faceTex.dispose();
}

/**
 * Station crowd of realistic 3D Indonesian men & women following EVERY curved platform,
 * complete with seated bench riders, talking pairs, staff, security, and active
 * door-aligned boarding/alighting streams stepping in & out of the train when doors open!
 */
export function buildStationHumans(route: RouteDef, track: BuiltTrack): BuiltStationHumans {
  const group = new THREE.Group();
  const people: StationHuman[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const doorCentersZ = getTrainsetDoorWorldOffsetsZ(route.defaultTrain);
  const roles: HumanRole[] = ['worker', 'worker', 'casual', 'casual', 'student', 'elder', 'child', 'staff', 'security'];

  const PER_STATION = 64;
  route.stations.forEach((_, idx) => {
    // 64 realistic male/female humans per station covering EVERY platform corner, waiting hall, concourse & street!
    for (let p = 0; p < PER_STATION; p++) {
      const side: -1 | 1 = p % 2 === 0 ? -1 : 1;
      const isStreet = p >= 36 && p < 44;
      const isConcourse = p >= 44 && p < 50;
      const isCornerWait = p >= 50 && p < 58;
      const role: HumanRole =
        p === 0 || p === 50 ? 'staff' :
        p === 1 || p === 51 ? 'security' :
        roles[(p + idx) % roles.length];
      const gender: Gender =
        role === 'security' ? (p % 3 === 0 ? 'female' : 'male') :
        (p + idx) % 2 === 0 ? 'female' : 'male';
      const isFemale = gender === 'female';
      const heightScale =
        role === 'child' ? 0.72 :
        role === 'elder' ? 0.92 :
        isFemale ? 0.90 + Math.random() * 0.09 : 0.96 + Math.random() * 0.11;

      const hasHijab = isFemale && role !== 'child' && (p + idx) % 2 === 0;
      const hasLongHair = isFemale && !hasHijab && (p % 3 !== 0);
      const hasSkirt = isFemale && role !== 'security' && role !== 'staff' && (hasHijab ? p % 2 === 0 : p % 3 === 0);

      let pose: StationPose = 'walk';
      let baseZ = -44 + ((p * 17 + idx * 11) % 88);
      let baseX = side * (6.15 + ((p % 4) * 0.42));
      let targetDoorZ = doorCentersZ[(p + idx) % doorCentersZ.length] ?? 0;
      let talkPartnerYaw: number | undefined;

      if (isStreet) {
        pose = 'street';
        baseX = side * (15.1 + (p % 2) * 0.65);
        baseZ = -48 + ((p - 36) * 13.5);
      } else if (isConcourse) {
        pose = 'concourse';
        const cSlot = p - 44;
        baseX = side * (5.6 + (cSlot % 3) * 1.45);
        baseZ = -22 + cSlot * 8.5;
      } else if (isCornerWait) {
        pose = 'wait_corner';
        const cwIdx = p - 50;
        // Corners & waiting rooms: ticket gates (-51..-45) and kiosk/waiting hall ends (+44..+53)
        baseZ = cwIdx < 4 ? -52 + cwIdx * 2.2 : 43 + (cwIdx - 4) * 2.6;
        baseX = side * (5.45 + (cwIdx % 3) * 0.72);
      } else if (p === 2 || p === 3 || p === 4) {
        pose = 'sit';
        baseX = side * 7.92;
        baseZ = (p - 3) * 32 + (idx % 2 === 0 ? -0.45 : 0.45);
      } else if (p === 5 || p === 6) {
        pose = 'talk';
        baseX = side * 6.95;
        baseZ = p === 5 ? 12.2 : 13.15;
        talkPartnerYaw = p === 5 ? 0 : Math.PI;
      } else if (p === 7 || p === 8) {
        pose = 'talk';
        baseX = side * 6.95;
        baseZ = p === 7 ? -15.2 : -14.25;
        talkPartnerYaw = p === 7 ? 0 : Math.PI;
      } else if ((p >= 9 && p <= 16) || p >= 58) {
        // Orderly boarding queues flanking the left/right edges of PSD doors (leaving center clear for alighting!)
        pose = 'boarder';
        const qIdx = p >= 58 ? p - 50 : p - 9;
        targetDoorZ = doorCentersZ[(qIdx * 2 + idx) % doorCentersZ.length] ?? 0;
        const flankSide = qIdx % 2 === 0 ? -1 : 1;
        const rankDepth = Math.floor(qIdx / 4);
        baseZ = targetDoorZ + flankSide * (0.92 + (rankDepth % 2) * 0.14);
        baseX = side * (5.32 + rankDepth * 0.58);
      } else if (p >= 17 && p <= 22) {
        // Active alighting commuters emerging cleanly through the center of open train/PSD doors
        pose = 'alighter';
        targetDoorZ = doorCentersZ[((p - 17) * 3 + idx) % doorCentersZ.length] ?? 0;
        baseZ = targetDoorZ + (p % 2 === 0 ? -0.18 : 0.18);
        baseX = side * 4.25;
      } else if (p >= 23 && p <= 27) {
        pose = 'wait_psd';
        targetDoorZ = doorCentersZ[(p + idx) % doorCentersZ.length] ?? 0;
        baseZ = targetDoorZ + (p % 2 === 0 ? -1.05 : 1.05);
        baseX = side * (5.28 + (p % 3) * 0.42);
      } else if (p % 4 === 0) {
        pose = 'phone';
        baseX = side * (6.3 + (p % 3) * 0.35);
      }

      const skinHex = SKIN_TONES[(p * 3 + idx) % SKIN_TONES.length];
      const hairHex =
        role === 'security' ? 0x0f172a :
        hasHijab ? HIJAB_COLORS[(p + idx) % HIJAB_COLORS.length] :
        role === 'elder' ? 0xcfd4dc :
        isFemale ? FEMALE_HAIR[(p + idx) % FEMALE_HAIR.length] : MALE_HAIR[(p + idx) % MALE_HAIR.length];
      const topHex =
        role === 'staff' ? 0x0284c7 :
        role === 'security' ? 0x1e293b :
        role === 'student' ? 0xf8fafc :
        isFemale ? FEMALE_TOPS[(p + idx) % FEMALE_TOPS.length] : MALE_TOPS[(p + idx) % MALE_TOPS.length];
      const bottomHex =
        role === 'student' ? 0x334155 :
        isFemale ? FEMALE_BOTTOMS[(p + idx) % FEMALE_BOTTOMS.length] : MALE_BOTTOMS[(p + idx) % MALE_BOTTOMS.length];

      people.push({
        stationIdx: idx,
        side,
        gender,
        role,
        pose,
        baseX,
        baseZ,
        targetDoorZ,
        heightScale,
        phase: Math.random() * Math.PI * 2,
        walkSpeed:
          pose === 'sit' || pose === 'talk' || pose === 'wait_psd' || pose === 'wait_corner' ? 0 :
          pose === 'street' ? 1.05 + Math.random() * 0.4 :
          pose === 'concourse' ? 0.65 + Math.random() * 0.35 :
          role === 'elder' ? 0.42 : 0.68 + Math.random() * 0.5,
        hasBag: role === 'student' || role === 'worker' || (isFemale && p % 2 === 0),
        hasHijab,
        hasSkirt,
        hasLongHair,
        skinHex,
        hairHex,
        topHex,
        bottomHex,
        bagHex: BAG_COLORS[(p + idx) % BAG_COLORS.length],
        boardingProgress: 0,
        talkPartnerYaw,
      });
    }
  });

  // Precompute static spline frames for non-strolling agents so zero spline lookups happen per frame
  people.forEach((p) => {
    if (p.pose === 'sit' || p.pose === 'talk' || p.pose === 'phone' || p.pose === 'wait_psd' || p.pose === 'wait_corner') {
      const sAgent = track.stationDistances[p.stationIdx] + p.baseZ;
      const uAgent = THREE.MathUtils.clamp(sAgent / track.totalLength, 0.0005, 0.9995);
      const cp = new THREE.Vector3();
      const ct = new THREE.Vector3();
      track.centerCurve.getPointAt(uAgent, cp);
      track.centerCurve.getTangentAt(uAgent, ct);
      ct.y = 0;
      ct.normalize();
      const cr = new THREE.Vector3().crossVectors(ct, up).normalize();
      p.cachedPos = cp;
      p.cachedTan = ct;
      p.cachedRight = cr;
    }
  });

  const pool = createHumanPool(people.length);
  people.forEach((p, i) => applyIdentityColors(pool, i, p));
  flushInstanceColors(pool);
  pool.all.forEach((im) => group.add(im));

  const STATION_ACTIVE_RADIUS = 340; // Full crowd within 340m of train; distant stations parked cleanly
  const stationRange = route.stations.map((_, sIdx) => ({
    start: sIdx * PER_STATION,
    end: (sIdx + 1) * PER_STATION,
  }));
  const stationActive = new Array<boolean>(route.stations.length).fill(true);

  const dummy = new THREE.Object3D();
  const basePos = new THREE.Vector3();
  const curveTan = new THREE.Vector3();
  const curveRight = new THREE.Vector3();
  let firstFrame = true;
  let crowdTick = 0;

  const update = (
    dt: number,
    trainS: number,
    activeStationIdx: number,
    doorsOpen: boolean,
    platformSide: -1 | 1,
    rushFactor: number,
    densityScale: number,
  ) => {
    crowdTick += 1;
    // Update every frame only when actively boarding/opening doors or first frame; otherwise alternate frames for silky FPS
    if (!firstFrame && !doorsOpen && crowdTick % 2 !== 0) {
      return;
    }
    const visibleRatio = THREE.MathUtils.clamp((0.48 + rushFactor * 0.52) * densityScale, 0.25, 1.0);
    let anyDirty = false;

    for (let sIdx = 0; sIdx < route.stations.length; sIdx++) {
      const dist = Math.abs(track.stationDistances[sIdx] - trainS);
      const isNear = dist <= STATION_ACTIVE_RADIUS || sIdx === activeStationIdx;
      const { start, end } = stationRange[sIdx];

      if (!isNear) {
        if (stationActive[sIdx] || firstFrame) {
          stationActive[sIdx] = false;
          for (let i = start; i < end; i++) {
            hideInstance(pool, i, dummy);
          }
          anyDirty = true;
        }
        continue;
      }

      stationActive[sIdx] = true;
      anyDirty = true;

      for (let i = start; i < end; i++) {
        const p = people[i];
        const keepVisible =
          p.role === 'staff' ||
          p.role === 'security' ||
          p.pose === 'talk' ||
          p.pose === 'boarder' ||
          p.pose === 'alighter' ||
          (i % 10) / 10 < visibleRatio;

        if (!keepVisible) {
          hideInstance(pool, i, dummy);
          continue;
        }

        const isActivePlatform = activeStationIdx === p.stationIdx && p.side === platformSide;
        const boardingNow = isActivePlatform && doorsOpen;

        if (p.pose === 'alighter') {
          if (!boardingNow) {
            p.boardingProgress = 0;
            hideInstance(pool, i, dummy);
            continue;
          }
          p.boardingProgress = (p.boardingProgress + dt * 0.28) % 1;
        } else if (p.pose === 'boarder') {
          if (boardingNow) {
            p.boardingProgress = (p.boardingProgress + dt * 0.26) % 1;
          } else {
            p.boardingProgress = THREE.MathUtils.damp(p.boardingProgress, 0, 2.5, dt);
          }
        }

        p.phase += dt * (p.pose === 'talk' ? 1.8 : p.walkSpeed * 2.1 + 0.5);
        const isStriding =
          p.pose === 'walk' ||
          p.pose === 'street' ||
          p.pose === 'concourse' ||
          (boardingNow && (p.pose === 'boarder' || p.pose === 'alighter'));
        const walkSwing = isStriding ? Math.sin(p.phase * (boardingNow ? 2.1 : 1.0)) * 0.42 : 0;
        const idleBreath = Math.sin(p.phase * 0.9) * 0.013;

        let latX = p.baseX;
        let arcZ = p.baseZ;
        if (p.pose === 'street') {
          arcZ += Math.sin(p.phase * 0.14) * 32;
        } else if (p.pose === 'concourse') {
          arcZ += Math.sin(p.phase * 0.22) * 5.2;
        } else if (p.pose === 'walk') {
          arcZ += Math.sin(p.phase * 0.2) * 3.8;
        } else if (p.pose === 'boarder' && boardingNow) {
          latX = p.side * THREE.MathUtils.lerp(5.85, 3.85, p.boardingProgress);
          arcZ = THREE.MathUtils.lerp(p.baseZ, p.targetDoorZ, p.boardingProgress);
        } else if (p.pose === 'alighter') {
          latX = p.side * THREE.MathUtils.lerp(3.85, 7.65, p.boardingProgress);
          arcZ = p.targetDoorZ + (p.boardingProgress * ((i % 2 === 0 ? 1 : -1) * 2.4));
        } else if (p.pose === 'wait_psd' && boardingNow) {
          latX = p.side * Math.max(4.85, Math.abs(p.baseX) - 0.35);
        }

        // Reuse precomputed spline frame for stationary people; lookup curve only for moving walkers
        if (p.cachedPos && p.cachedTan && p.cachedRight) {
          basePos.copy(p.cachedPos);
          curveTan.copy(p.cachedTan);
          curveRight.copy(p.cachedRight);
        } else {
          const sStation = track.stationDistances[p.stationIdx];
          const uAgent = THREE.MathUtils.clamp((sStation + arcZ) / track.totalLength, 0.0005, 0.9995);
          track.centerCurve.getPointAt(uAgent, basePos);
          track.centerCurve.getTangentAt(uAgent, curveTan);
          curveTan.y = 0;
          curveTan.normalize();
          curveRight.crossVectors(curveTan, up).normalize();
        }

        const isStreet = p.pose === 'street';
        const isConcoursePose = p.pose === 'concourse';
        const footY = isStreet ? 0.36 : isConcoursePose ? basePos.y - 2.68 : basePos.y + 1.2;
        basePos.addScaledVector(curveRight, latX);

        let headingYaw = 0;
        if (p.pose === 'talk' && p.talkPartnerYaw !== undefined) {
          headingYaw = Math.atan2(curveTan.x, curveTan.z) + p.talkPartnerYaw;
        } else if (p.pose === 'alighter') {
          headingYaw = Math.atan2(curveRight.x * p.side, curveRight.z * p.side);
        } else if (p.pose === 'sit' || p.pose === 'wait_psd' || p.pose === 'boarder') {
          headingYaw = Math.atan2(curveRight.x * -p.side, curveRight.z * -p.side);
        } else if (p.pose === 'wait_corner') {
          headingYaw = Math.atan2(curveRight.x * -p.side, curveRight.z * -p.side) + Math.sin(p.phase * 0.28) * 0.35;
        } else if (p.pose === 'walk' || p.pose === 'street' || p.pose === 'concourse') {
          const dirMult = Math.cos(p.phase * (p.pose === 'concourse' ? 0.22 : 0.2)) < 0 ? Math.PI : 0;
          headingYaw = Math.atan2(curveTan.x, curveTan.z) + dirMult;
        } else {
          headingYaw = Math.atan2(curveRight.x * -p.side, curveRight.z * -p.side);
        }

        const armLRx = p.pose === 'talk' ? -0.34 + Math.sin(p.phase * 1.8) * 0.22 : -walkSwing * 0.85;
        const armRRx =
          p.pose === 'phone' ? -0.98 :
          p.pose === 'talk' ? -0.42 + Math.cos(p.phase * 1.5) * 0.26 : walkSwing;

        poseHumanAt(pool, i, dummy, {
          x: basePos.x,
          footY,
          z: basePos.z,
          yaw: headingYaw,
          scale: p.heightScale,
          gender: p.gender,
          hasHijab: p.hasHijab,
          hasLongHair: p.hasLongHair,
          hasSkirt: p.hasSkirt,
          hasBag: p.hasBag,
          seated: p.pose === 'sit',
          walkSwing,
          breath: idleBreath,
          headPitch: p.pose === 'phone' ? 0.26 : p.pose === 'talk' ? Math.sin(p.phase * 1.4) * 0.08 : 0,
          headYawOffset:
            p.pose === 'talk'
              ? Math.sin(p.phase * 0.6) * 0.14
              : p.pose === 'wait_corner' || p.pose === 'wait_psd'
                ? Math.sin(p.phase * 0.45) * 0.28
                : 0,
          armLRx,
          armRRx,
          showPhone: p.pose === 'phone' || (p.pose === 'wait_corner' && i % 3 === 0),
        });
      }
    }

    firstFrame = false;
    if (anyDirty) {
      pool.all.forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
      });
    }
  };

  return {
    group,
    update,
    dispose: () => disposeHumanPool(pool),
  };
}

/**
 * Realistic 3D Indonesian men & women riding INSIDE every carriage of the LRT train!
 * - Seated passengers sit accurately on longitudinal side benches facing across the aisle.
 * - Standing passengers stand in the aisle/vestibules holding overhead hanging straps
 *   with smooth inertia sway matching train acceleration, braking, and curves!
 */
export function buildCarriagePassengers(trainId: TrainId, carCount: number, occupancySeed = 0): BuiltCarriagePassengers {
  const spec = TRAIN_SPECS[trainId];
  const width = spec.carWidth;
  const length = spec.carLength;
  const seatCenterX = width / 2 - 0.35; // Exact match with trainBuilder bench position
  const seatTopY = 1.52;
  const floorTopY = 1.06;

  const riders: CarriageRider[] = [];
  const roles: HumanRole[] = ['worker', 'worker', 'casual', 'student', 'casual', 'elder'];

  for (let cIdx = 0; cIdx < carCount; cIdx++) {
    const isFront = cIdx === 0;
    const isRear = cIdx === carCount - 1;
    const benchZones = getCarBenchZones(length, isFront, isRear);
    const doorZList = getCarDoorLocalZ(isFront);

    // Seated men & women strictly aligned onto segmented benches (never blocking doors or end glass panels!)
    [-1, 1].forEach((sideNum) => {
      const side = sideNum as -1 | 1;
      benchZones.forEach(([zMin, zMax], zoneIdx) => {
        const usableMin = zMin + 0.34;
        const usableMax = zMax - 0.34;
        const span = Math.max(0.2, usableMax - usableMin);
        const seatsInZone = span >= 1.9 ? 4 : 3;

        for (let s = 0; s < seatsInZone; s++) {
          const z = usableMin + (s / (seatsInZone - 1)) * span;
          const seed = occupancySeed + cIdx * 37 + zoneIdx * 17 + (side > 0 ? 13 : 0) + s * 5;
          const gender: Gender = seed % 2 === 0 ? 'female' : 'male';
          const isFemale = gender === 'female';
          const role = roles[seed % roles.length];
          const hasHijab = isFemale && seed % 2 === 0;
          const hasLongHair = isFemale && !hasHijab && seed % 3 !== 0;

          riders.push({
            carIndex: cIdx,
            gender,
            role,
            seated: true,
            vestibuleDoorSide: 0,
            localX: side * (seatCenterX - 0.03),
            localZ: z,
            baseYaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, // Face center aisle cleanly!
            heightScale: isFemale ? 0.90 + (seed % 7) * 0.012 : 0.96 + (seed % 7) * 0.013,
            phase: (seed * 0.73) % (Math.PI * 2),
            hasBag: seed % 3 === 0,
            hasHijab,
            hasSkirt: isFemale && hasHijab && seed % 4 === 0,
            hasLongHair,
            holdsStrap: 0,
            skinHex: SKIN_TONES[seed % SKIN_TONES.length],
            hairHex: hasHijab
              ? HIJAB_COLORS[seed % HIJAB_COLORS.length]
              : isFemale
                ? FEMALE_HAIR[seed % FEMALE_HAIR.length]
                : MALE_HAIR[seed % MALE_HAIR.length],
            topHex: isFemale ? FEMALE_TOPS[seed % FEMALE_TOPS.length] : MALE_TOPS[seed % MALE_TOPS.length],
            bottomHex: isFemale ? FEMALE_BOTTOMS[seed % FEMALE_BOTTOMS.length] : MALE_BOTTOMS[seed % MALE_BOTTOMS.length],
            bagHex: BAG_COLORS[seed % BAG_COLORS.length],
            stepOutOffset: 0,
            swayZ: 0,
            swayX: 0,
          });
        }
      });
    });

    // 6 standing men & women per carriage cleanly in center aisle/vestibules (never clipping benches/doors!)
    const standingSlots = isFront || isRear ? 5 : 6;
    for (let st = 0; st < standingSlots; st++) {
      const seed = occupancySeed + cIdx * 53 + st * 11 + 7;
      const gender: Gender = seed % 2 === 1 ? 'female' : 'male';
      const isFemale = gender === 'female';
      const role = roles[seed % roles.length];
      const hasHijab = isFemale && seed % 2 === 0;
      const isVestibule = st < 2;
      const bz = benchZones[st % Math.max(1, benchZones.length)] ?? [-2.2, 2.2];
      const z = isVestibule
        ? doorZList[st % doorZList.length]
        : THREE.MathUtils.lerp(bz[0] + 0.45, bz[1] - 0.45, ((st - 1) % 3) / 2);
      const x = isVestibule
        ? (st % 2 === 0 ? -0.32 : 0.32)
        : (st % 2 === 0 ? -0.20 : 0.20);

      riders.push({
        carIndex: cIdx,
        gender,
        role,
        seated: false,
        vestibuleDoorSide: isVestibule ? (st % 2 === 0 ? -1 : 1) : 0,
        localX: x,
        localZ: z,
        baseYaw: isVestibule ? (x > 0 ? Math.PI / 2 : -Math.PI / 2) : (st % 2 === 0 ? 0.35 : Math.PI - 0.35),
        heightScale: isFemale ? 0.90 + (seed % 5) * 0.015 : 0.96 + (seed % 5) * 0.016,
        phase: (seed * 1.1) % (Math.PI * 2),
        hasBag: seed % 2 === 0,
        hasHijab,
        hasSkirt: isFemale && (hasHijab ? seed % 2 === 0 : seed % 3 === 0),
        hasLongHair: isFemale && !hasHijab && seed % 3 !== 0,
        holdsStrap: st % 2 === 0 ? -1 : 1,
        skinHex: SKIN_TONES[seed % SKIN_TONES.length],
        hairHex: hasHijab
          ? HIJAB_COLORS[seed % HIJAB_COLORS.length]
          : isFemale
            ? FEMALE_HAIR[seed % FEMALE_HAIR.length]
            : MALE_HAIR[seed % MALE_HAIR.length],
        topHex: isFemale ? FEMALE_TOPS[seed % FEMALE_TOPS.length] : MALE_TOPS[seed % MALE_TOPS.length],
        bottomHex: isFemale ? FEMALE_BOTTOMS[seed % FEMALE_BOTTOMS.length] : MALE_BOTTOMS[seed % MALE_BOTTOMS.length],
        bagHex: BAG_COLORS[seed % BAG_COLORS.length],
        stepOutOffset: 0,
        swayZ: 0,
        swayX: 0,
      });
    }
  }

  // Create one lightweight HumanPartPool per carriage so each carriage transforms automatically with the train!
  const carGroups: THREE.Group[] = [];
  const carPools: { pool: HumanPartPool; indices: number[] }[] = [];

  for (let cIdx = 0; cIdx < carCount; cIdx++) {
    const carIndices: number[] = [];
    riders.forEach((r, idx) => {
      if (r.carIndex === cIdx) carIndices.push(idx);
    });
    const pool = createHumanPool(carIndices.length);
    carIndices.forEach((globalIdx, localIdx) => {
      applyIdentityColors(pool, localIdx, riders[globalIdx]);
    });
    flushInstanceColors(pool);

    const g = new THREE.Group();
    pool.all.forEach((im) => g.add(im));
    carGroups.push(g);
    carPools.push({ pool, indices: carIndices });
  }

  const dummy = new THREE.Object3D();
  let initialized = false;
  let throttleAccum = 0;

  const update = (
    dt: number,
    accelMs2: number,
    lateralSway: number,
    doorProgress: number,
    platformSide: -1 | 1,
    rushFactor: number,
    densityScale: number,
    mode: CarriageUpdateMode = 'full',
  ) => {
    // Skip redundant per-frame matrix updates when inside driver cab facing away from passengers!
    if (initialized && mode === 'hidden') return;
    if (initialized && mode === 'throttled') {
      throttleAccum += dt;
      if (throttleAccum < 0.07) return;
      dt = throttleAccum;
      throttleAccum = 0;
    } else {
      throttleAccum = 0;
    }
    initialized = true;

    const visibleRatio = THREE.MathUtils.clamp((0.46 + rushFactor * 0.54) * densityScale, 0.30, 1.0);
    // Physical passenger inertia sway reacting to acceleration, braking, and curve sway
    const targetPitch = THREE.MathUtils.clamp(-accelMs2 * 0.048, -0.09, 0.09);
    const targetRoll = THREE.MathUtils.clamp(lateralSway * 2.8, -0.08, 0.08);

    for (let cIdx = 0; cIdx < carPools.length; cIdx++) {
      const { pool, indices } = carPools[cIdx];

      for (let li = 0; li < indices.length; li++) {
        const r = riders[indices[li]];
        const keepVisible = r.seated ? (li % 10) / 10 < visibleRatio + 0.15 : (li % 8) / 8 < visibleRatio;

        if (!keepVisible) {
          hideInstance(pool, li, dummy);
          continue;
        }

        r.phase += dt * 1.15;
        const breath = Math.sin(r.phase) * 0.011;
        r.swayZ = THREE.MathUtils.damp(r.swayZ, r.seated ? targetPitch * 0.3 : targetPitch, 5.5, dt);
        r.swayX = THREE.MathUtils.damp(r.swayX, r.seated ? targetRoll * 0.25 : targetRoll, 5.5, dt);

        // Vestibule riders shift slightly toward open door when train stops & opens doors
        const targetStep =
          !r.seated && r.vestibuleDoorSide !== 0 && doorProgress > 0.25
            ? platformSide * 0.38 * doorProgress
            : 0;
        r.stepOutOffset = THREE.MathUtils.damp(r.stepOutOffset, targetStep, 3.2, dt);

        const isPhone = r.seated && li % 3 === 0;
        const armLRx = r.holdsStrap === -1 ? -2.45 : isPhone ? -0.2 : -0.18;
        const armRRx = r.holdsStrap === 1 ? -2.45 : isPhone ? -0.96 : -0.18;

        poseHumanAt(pool, li, dummy, {
          x: r.localX + r.stepOutOffset,
          footY: r.seated ? seatTopY - 0.46 * r.heightScale : floorTopY,
          z: r.localZ,
          yaw: r.baseYaw,
          scale: r.heightScale,
          gender: r.gender,
          hasHijab: r.hasHijab,
          hasLongHair: r.hasLongHair,
          hasSkirt: r.hasSkirt,
          hasBag: r.hasBag,
          seated: r.seated,
          walkSwing: 0,
          breath,
          headPitch: isPhone ? 0.25 : Math.sin(r.phase * 0.5) * 0.04,
          headYawOffset: Math.sin(r.phase * 0.35) * 0.12,
          armLRx,
          armRRx,
          armLRz: r.holdsStrap === -1 ? 0.18 : 0.06,
          armRRz: r.holdsStrap === 1 ? -0.18 : -0.06,
          showPhone: isPhone,
          swayPitch: r.swayZ,
          swayRoll: r.swayX,
        });
      }

      pool.all.forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
      });
    }
  };

  return {
    groups: carGroups,
    update,
    dispose: () => {
      carPools.forEach(({ pool }) => disposeHumanPool(pool));
    },
  };
}
