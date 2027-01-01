import * as THREE from 'three';
import { TRAIN_SPECS } from './data/routes';
import {
  ProceduralTexturePack,
  createHyundaiRotemLogoTexture,
  createKaiInfinityLogoTexture,
  createLedBoardTexture,
  createTrainNumberDecalTexture,
} from './textures';
import { TrainId, TrainSpec } from './types';

export interface AnimatedDoorPair {
  left: THREE.Object3D;
  right: THREE.Object3D;
  baseLeftZ: number;
  baseRightZ: number;
}

export interface BuiltTrain {
  id: TrainId;
  spec: TrainSpec;
  cars: THREE.Group[];
  bogieWheels: THREE.Object3D[];
  doors: AnimatedDoorPair[];
  headlightsFront: THREE.MeshStandardMaterial;
  headlightsRear: THREE.MeshStandardMaterial;
  headlightSpotLeft: THREE.SpotLight | null;
  headlightSpotRight: THREE.SpotLight | null;
  tailLight: THREE.PointLight | null;
  cabLight: THREE.PointLight | null;
  interiorPointLights: THREE.PointLight[];
  interiorLights: THREE.MeshStandardMaterial;
  leverPivot: THREE.Group;
  eBrakeButton: THREE.Mesh;
  driverHand: THREE.Group;
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  cabScreenCanvas: HTMLCanvasElement;
  cabScreenCtx: CanvasRenderingContext2D;
  cabScreenTex: THREE.CanvasTexture;
  pidsCanvas: HTMLCanvasElement;
  pidsCtx: CanvasRenderingContext2D;
  pidsTex: THREE.CanvasTexture;
  destBoardMat: THREE.MeshBasicMaterial;
  interactiveMeshes: THREE.Object3D[];
  updateCabScreen: (
    speed: number,
    limit: number,
    notch: number,
    doorOpen: boolean,
    ato: boolean,
    eBrake: boolean,
    nextStation: string,
  ) => void;
  updatePids: (
    routeName: string,
    currentStation: string,
    nextStation: string,
    destination: string,
    speedKmh: number,
    doorsOpen: boolean,
  ) => void;
  setDestination: (dest: string) => void;
  dispose: () => void;
}

/**
 * Exact mathematically shared door center positions along the full trainset (centered at z=0)
 * Used by BOTH trainBuilder AND stationBuilder so every single PSD aligns precisely!
 */
export function getCarDoorLocalZ(isFront: boolean): number[] {
  return isFront ? [-5.0, -0.6, 3.8] : [-4.8, 0, 4.8];
}

export function getTrainsetDoorWorldOffsetsZ(trainId: TrainId): number[] {
  const spec = TRAIN_SPECS[trainId];
  const spacing = spec.carLength + spec.gap;
  const centerBias = ((spec.carCount - 1) * spacing) / 2;
  const offsets: number[] = [];
  for (let i = 0; i < spec.carCount; i++) {
    const carCenterZ = centerBias - i * spacing;
    const isFront = i === 0;
    const localDoors = getCarDoorLocalZ(isFront);
    localDoors.forEach((dz) => offsets.push(carCenterZ + dz));
  }
  return offsets.sort((a, b) => a - b);
}

/**
 * Guaranteed clear Z intervals [minZ, maxZ] for passenger benches inside each car,
 * mathematically disjoint from all doorway zones so seats never obstruct doors.
 */
export function getCarBenchZones(carLength: number, isFront: boolean, isRear: boolean): Array<[number, number]> {
  const doorClearHalf = 0.86;
  const doorZs = getCarDoorLocalZ(isFront);
  const startZ = isRear ? -carLength / 2 + 1.65 : -carLength / 2 + 0.45;
  const endZ = isFront ? carLength / 2 - 1.65 : carLength / 2 - 0.45;

  const zones: Array<[number, number]> = [];
  let cursor = startZ;
  const sortedDoors = [...doorZs].sort((a, b) => a - b);
  for (const dz of sortedDoors) {
    const segEnd = Math.min(endZ, dz - doorClearHalf);
    if (segEnd - cursor >= 1.35) {
      zones.push([cursor, segEnd]);
    }
    cursor = Math.max(cursor, dz + doorClearHalf);
  }
  if (endZ - cursor >= 1.35) {
    zones.push([cursor, endZ]);
  }
  return zones;
}

/** Build a smooth rounded-arch extruded 2D mask shape (used for both PT INKA & Hyundai Rotem front masks!) */
function createRoundedEggMaskShape(halfW: number, bottomY: number, topY: number, topNarrow = 0.86, botNarrow = 0.72): THREE.Shape {
  const s = new THREE.Shape();
  const midY = bottomY + (topY - bottomY) * 0.44;
  s.moveTo(0, bottomY);
  s.quadraticCurveTo(halfW * botNarrow, bottomY, halfW, midY);
  s.quadraticCurveTo(halfW, topY, halfW * topNarrow, topY);
  s.quadraticCurveTo(0, topY + 0.14, -halfW * topNarrow, topY);
  s.quadraticCurveTo(-halfW, topY, -halfW, midY);
  s.quadraticCurveTo(-halfW * botNarrow, bottomY, 0, bottomY);
  s.closePath();
  return s;
}

/** Build the bright red hollow U-shaped horseshoe ribbon for Hyundai Rotem LRT Jakarta (Photo 2) */
function createHorseshoeRibbonGeometry(outerW: number, outerBot: number, outerTop: number, thickness: number, depth: number): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  const m = outerBot + (outerTop - outerBot) * 0.36;
  outer.moveTo(-outerW, outerTop);
  outer.lineTo(-outerW, m);
  outer.quadraticCurveTo(-outerW, outerBot, 0, outerBot);
  outer.quadraticCurveTo(outerW, outerBot, outerW, m);
  outer.lineTo(outerW, outerTop);
  outer.lineTo(outerW - thickness, outerTop);
  outer.lineTo(outerW - thickness, m);
  outer.quadraticCurveTo(outerW - thickness, outerBot + thickness, 0, outerBot + thickness);
  outer.quadraticCurveTo(-(outerW - thickness), outerBot + thickness, -(outerW - thickness), m);
  outer.lineTo(-(outerW - thickness), outerTop);
  outer.closePath();

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.computeVertexNormals();
  return geo;
}

/** Build the sweeping bright red C-arch boomerang collar for PT INKA Jabodebek (Photo 1) */
function createInkaRedArchGeometry(halfW: number, botY: number, topY: number, thickness: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const midY = botY + (topY - botY) * 0.48;
  // Outer horseshoe arch
  s.moveTo(-halfW, topY);
  s.quadraticCurveTo(-halfW - 0.04, midY, -halfW * 0.78, botY);
  s.lineTo(halfW * 0.78, botY);
  s.quadraticCurveTo(halfW + 0.04, midY, halfW, topY);
  // Top inner cut
  s.lineTo(halfW - thickness, topY - 0.06);
  s.quadraticCurveTo(halfW - thickness + 0.03, midY, (halfW - thickness) * 0.8, botY + thickness * 1.4);
  s.lineTo(-(halfW - thickness) * 0.8, botY + thickness * 1.4);
  s.quadraticCurveTo(-(halfW - thickness + 0.03), midY, -(halfW - thickness), topY - 0.06);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.computeVertexNormals();
  return geo;
}

/** Build realistic curved aerodynamic white nose hood extrusion */
function createCapsuleHoodGeometry(halfW: number, bottomY: number, topY: number, depth: number): THREE.ExtrudeGeometry {
  const shape = createRoundedEggMaskShape(halfW, bottomY, topY, 0.88, 0.78);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 5,
    curveSegments: 18,
  });
  geo.computeVertexNormals();
  return geo;
}

/** Build teardrop headlight housing shape matching PT INKA Photo 1 */
function createTeardropLightGeometry(side: -1 | 1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.22);
  s.quadraticCurveTo(side * 0.16, -0.14, side * 0.13, 0.18);
  s.quadraticCurveTo(side * 0.05, 0.28, -side * 0.04, 0.2);
  s.quadraticCurveTo(-side * 0.14, 0.06, 0, -0.22);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.computeVertexNormals();
  return geo;
}

function createWheelset(
  wheelMat: THREE.Material,
  axleMat: THREE.Material,
  discMat: THREE.Material,
  radius = 0.42,
): THREE.Group {
  const g = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(radius, radius, 0.14, 20);
  wheelGeo.rotateZ(Math.PI / 2);
  const flangeGeo = new THREE.CylinderGeometry(radius + 0.032, radius + 0.032, 0.026, 20);
  flangeGeo.rotateZ(Math.PI / 2);

  [-0.72, 0.72].forEach((wx) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.x = wx;
    const fl = new THREE.Mesh(flangeGeo, wheelMat);
    fl.position.x = wx + (wx > 0 ? -0.065 : 0.065);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.055, 16), discMat);
    d.rotation.z = Math.PI / 2;
    d.position.x = wx + (wx > 0 ? -0.14 : 0.14);
    g.add(w, fl, d);
  });

  const axleGeo = new THREE.CylinderGeometry(0.088, 0.088, 1.72, 12);
  axleGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(axleGeo, axleMat));
  return g;
}

function createDetailedBogie(
  steelMat: THREE.Material,
  darkMat: THREE.Material,
  wheelMat: THREE.Material,
  discMat: THREE.Material,
  shoeMat: THREE.Material,
  wheelsOut: THREE.Object3D[],
): THREE.Group {
  const bogie = new THREE.Group();
  const beamGeo = new THREE.BoxGeometry(0.18, 0.22, 2.66);
  const bL = new THREE.Mesh(beamGeo, steelMat);
  bL.position.set(-0.92, 0.54, 0);
  const bR = new THREE.Mesh(beamGeo, steelMat);
  bR.position.set(0.92, 0.54, 0);
  const bolster = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.22, 0.64), darkMat);
  bolster.position.set(0, 0.64, 0);

  // Secondary pneumatic air bellows + coil dampers
  const springGeo = new THREE.CylinderGeometry(0.19, 0.21, 0.24, 14);
  [-0.84, 0.84].forEach((sx) => {
    const airSpring = new THREE.Mesh(springGeo, darkMat);
    airSpring.position.set(sx, 0.82, 0);
    const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.36, 8), steelMat);
    damper.position.set(sx * 1.09, 0.72, 0.28);
    bogie.add(airSpring, damper);
  });

  // 750V DC Brass Third-Rail Collector Shoes
  [-1.2, 1.2].forEach((sx) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.28), darkMat);
    arm.position.set(sx, 0.38, 0);
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.42), shoeMat);
    paddle.position.set(sx + (sx > 0 ? 0.14 : -0.14), 0.28, 0);
    bogie.add(arm, paddle);
  });

  const ws1 = createWheelset(wheelMat, darkMat, discMat);
  ws1.position.set(0, 0.42, 0.94);
  const ws2 = createWheelset(wheelMat, darkMat, discMat);
  ws2.position.set(0, 0.42, -0.94);
  wheelsOut.push(ws1, ws2);

  bogie.add(bL, bR, bolster, ws1, ws2);
  return bogie;
}

function createScharfenbergCoupler(darkMat: THREE.Material, steelMat: THREE.Material, withRedHoses: boolean): THREE.Group {
  const c = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.74, 12), steelMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.22;
  // Wide twin-socket Scharfenberg head matching Photo 1 & 2!
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.26), steelMat);
  head.position.z = 0.6;
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
  const coneL = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.14, 14), socketMat);
  coneL.rotation.x = Math.PI / 2;
  coneL.position.set(-0.11, 0, 0.72);
  const coneR = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.09, 0.16, 14), darkMat);
  coneR.rotation.x = Math.PI / 2;
  coneR.position.set(0.11, 0, 0.73);
  const elecBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.16), darkMat);
  elecBox.position.set(0, 0.19, 0.56);
  // Yellow warning sticker plate under coupler
  const sticker = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.11, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  sticker.position.set(0, -0.22, 0.62);
  c.add(shaft, head, coneL, coneR, elecBox, sticker);

  if (withRedHoses) {
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    [-0.42, 0.42].forEach((hx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(hx, 0.12, 0.38),
        new THREE.Vector3(hx * 1.15, -0.08, 0.56),
        new THREE.Vector3(hx * 0.92, -0.24, 0.5),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.024, 8, false), hoseMat);
      c.add(hose);
    });
  }
  return c;
}

function createDriverHand(skinMat: THREE.Material, sleeveMat: THREE.Material): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.04, 0.104), skinMat);
  for (let f = -1.5; f <= 1.5; f += 1) {
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.068, 6), skinMat);
    finger.position.set(f * 0.02, -0.015, -0.072);
    finger.rotation.x = Math.PI / 2 + 0.55;
    hand.add(finger);
  }
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.17, 10), sleeveMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(0, 0.01, 0.13);
  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.048, 0.048, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }),
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0.01, 0.07);
  hand.add(palm, wrist, cuff);
  return hand;
}

function buildInterior(
  carGroup: THREE.Group,
  fullLength: number,
  sideLen: number,
  sideOffsetZ: number,
  width: number,
  isJabodebek: boolean,
  interiorLightsMat: THREE.MeshStandardMaterial,
  seatMat: THREE.Material,
  accentMat: THREE.Material,
  poleMat: THREE.Material,
  pidsMat: THREE.Material,
  isFront: boolean,
  isRear: boolean,
): void {
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.16, 0.12, sideLen - 0.2),
    new THREE.MeshStandardMaterial({
      color: isJabodebek ? 0x3b4553 : 0x566170,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );
  floor.position.set(0, 1.0, sideOffsetZ);
  carGroup.add(floor);

  // Subtle pale lower interior wainscot & upper ceiling cove inside walls (below/above transparent windows)
  const wainscotMat = new THREE.MeshStandardMaterial({
    color: isJabodebek ? 0xd9dee6 : 0xe8e5df,
    roughness: 0.72,
    metalness: 0.05,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.65,
  });
  const ceilingPanel = new THREE.Mesh(new THREE.BoxGeometry(width - 0.28, 0.06, sideLen - 0.2), ceilingMat);
  ceilingPanel.position.set(0, 3.24, sideOffsetZ);
  carGroup.add(ceilingPanel);

  // Doorway yellow safety floor markers & glass-edge windscreens
  const doorZList = getCarDoorLocalZ(isFront);
  const safetyFloorMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62 });
  const dividerGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    depthWrite: false,
  });
  doorZList.forEach((dz) => {
    [-1, 1].forEach((side) => {
      const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 1.18), safetyFloorMat);
      threshold.position.set(side * (width / 2 - 0.22), 1.068, dz);
      carGroup.add(threshold);
    });
  });

  // Segmented longitudinal benches strictly between doorway zones (zero door blocking!)
  const benchZones = getCarBenchZones(fullLength, isFront, isRear);
  const strapMat = new THREE.MeshStandardMaterial({ color: isJabodebek ? 0xd3202a : 0xdc2626, roughness: 0.42 });

  [-1, 1].forEach((side) => {
    benchZones.forEach(([zMin, zMax]) => {
      const segLen = zMax - zMin;
      const segMid = (zMin + zMax) * 0.5;

      // Seat cushion + backrest
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, segLen), seatMat);
      bench.position.set(side * (width / 2 - 0.35), 1.35, segMid);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, segLen), isJabodebek ? seatMat : accentMat);
      back.position.set(side * (width / 2 - 0.16), 1.7, segMid);

      // Lower wainscot behind bench backrest
      const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, segLen), wainscotMat);
      wallLow.position.set(side * (width / 2 - 0.125), 1.50, segMid);
      carGroup.add(bench, back, wallLow);

      // Tempered acrylic windscreens & vertical stainless grab poles flanking the ends of each bench
      [zMin + 0.04, zMax - 0.04].forEach((endZ) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.025), dividerGlassMat);
        panel.position.set(side * (width / 2 - 0.34), 1.78, endZ);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 2.16, 8), poleMat);
        pole.position.set(side * 0.56, 2.14, endZ);
        carGroup.add(panel, pole);
      });

      // Overhead grab rail & hanging commuter straps above each bench zone
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, segLen + 0.25, 8), poleMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * 0.62, 2.75, segMid);
      carGroup.add(rail);

      const strapCount = Math.max(2, Math.floor(segLen / 0.85));
      for (let i = 0; i < strapCount; i++) {
        const hz = zMin + 0.35 + i * ((segLen - 0.7) / Math.max(1, strapCount - 1));
        const tether = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.02), strapMat);
        tether.position.set(side * 0.62, 2.67, hz);
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.013, 6, 12), strapMat);
        loop.position.set(side * 0.62, 2.55, hz);
        loop.rotation.y = Math.PI / 2;
        carGroup.add(tether, loop);
      }
    });

    // Center-aisle ceiling light cove
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, sideLen - 0.9), interiorLightsMat);
    strip.position.set(side * 0.56, 3.19, sideOffsetZ);
    carGroup.add(strip);
  });

  // Twin-sided Digital PIDS Route Display Board suspended from center ceiling (visible forward & backward!)
  const pidsZ = isFront ? -1.1 : isRear ? 1.1 : 0.0;
  const pidsHousing = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.24, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.3 }),
  );
  pidsHousing.position.set(0, 2.98, pidsZ);
  const pidsFaceF = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.2), pidsMat);
  pidsFaceF.position.set(0, 2.98, pidsZ + 0.042);
  const pidsFaceB = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.2), pidsMat);
  pidsFaceB.position.set(0, 2.98, pidsZ - 0.042);
  pidsFaceB.rotation.y = Math.PI;
  carGroup.add(pidsHousing, pidsFaceF, pidsFaceB);
}

export function buildTrain(
  trainId: TrainId,
  textures: ProceduralTexturePack,
  initialDestination: string,
  isAiCompanion = false,
): BuiltTrain {
  const spec = TRAIN_SPECS[trainId];
  const isJabodebek = trainId === 'jabodebek_inka';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: isJabodebek ? textures.jabodebekLivery : textures.jakartaLivery,
    metalness: isJabodebek ? 0.44 : 0.34,
    roughness: isJabodebek ? 0.25 : 0.22,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
  });

  const noseWhiteMat = new THREE.MeshPhysicalMaterial({
    color: isJabodebek ? 0xeef2f6 : 0xf6f4f0,
    metalness: 0.32,
    roughness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  // Champagne-gold/bronze lower cheek trim for Hyundai Rotem Photo 2!
  const champagneMat = new THREE.MeshPhysicalMaterial({
    color: 0xb69574,
    metalness: 0.56,
    roughness: 0.26,
    clearcoat: 0.78,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: isJabodebek ? 0xd3202a : 0xdc2626,
    metalness: 0.36,
    roughness: 0.2,
    clearcoat: 0.9,
  });

  const darkMaskMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1117,
    metalness: 0.32,
    roughness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: isJabodebek ? 0x6b7280 : 0x5c6776,
    metalness: 0.48,
    roughness: 0.48,
  });

  // Cream/tan louvered HVAC roof pods matching PT INKA Photo 1!
  const hvacMat = new THREE.MeshStandardMaterial({
    color: isJabodebek ? 0xd1c4a8 : 0xcbd5e1,
    metalness: 0.26,
    roughness: 0.46,
  });

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.36 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xa1adb8, metalness: 0.92, roughness: 0.2 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.35 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.28 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x181e28, metalness: 0.32, roughness: 0.62 });
  const bellowsMat = new THREE.MeshStandardMaterial({ color: 0x16191f, metalness: 0.08, roughness: 0.88, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
  const seatMat = new THREE.MeshStandardMaterial({
    color: isJabodebek ? 0x9f1239 : 0xb91c1c,
    roughness: 0.66,
    metalness: 0.04,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbe3ff,
    transparent: true,
    opacity: 0.2,
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const windshieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x8bb8e8,
    transparent: true,
    opacity: 0.18,
    roughness: 0.04,
    metalness: 0.14,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const headlightsFront = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 2.8,
    roughness: 0.1,
  });

  const headlightsRear = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xef4444,
    emissiveIntensity: 2.4,
    roughness: 0.16,
  });

  const markerRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const interiorLights = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 0.95,
    roughness: 0.28,
  });

  const destTex = createLedBoardTexture(initialDestination, spec.liveryAccent);
  const destBoardMat = new THREE.MeshBasicMaterial({ map: destTex });
  const kaiLogoTex = isJabodebek ? createKaiInfinityLogoTexture() : null;
  const hyundaiLogoTex = !isJabodebek ? createHyundaiRotemLogoTexture() : null;
  const ts02Tex = isJabodebek ? createTrainNumberDecalTexture(isAiCompanion ? 'TS 05' : 'TS 02') : null;

  const cabScreenCanvas = document.createElement('canvas');
  cabScreenCanvas.width = 512;
  cabScreenCanvas.height = 256;
  const cabScreenCtx = cabScreenCanvas.getContext('2d')!;
  const cabScreenTex = new THREE.CanvasTexture(cabScreenCanvas);
  cabScreenTex.colorSpace = THREE.SRGBColorSpace;
  cabScreenTex.needsUpdate = true;

  // Dynamic Digital PIDS Canvas inside passenger carriages (1024x192)
  const pidsCanvas = document.createElement('canvas');
  pidsCanvas.width = 1024;
  pidsCanvas.height = 192;
  const pidsCtx = pidsCanvas.getContext('2d')!;
  const pidsTex = new THREE.CanvasTexture(pidsCanvas);
  pidsTex.colorSpace = THREE.SRGBColorSpace;
  pidsTex.needsUpdate = true;
  const pidsMat = new THREE.MeshBasicMaterial({ map: pidsTex });

  const cars: THREE.Group[] = [];
  const bogieWheels: THREE.Object3D[] = [];
  const doors: AnimatedDoorPair[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];

  const leverPivot = new THREE.Group();
  const driverHand = createDriverHand(
    new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: isJabodebek ? 0x1e3a5f : 0x7f1d1d, roughness: 0.8 }),
  );
  const eBrakeButton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.055, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45, roughness: 0.3 }),
  );
  const wiperLeft = new THREE.Group();
  const wiperRight = new THREE.Group();

  const headlightSpotLeft = isAiCompanion ? null : new THREE.SpotLight(0xfffbeb, 0, 230, Math.PI / 5.5, 0.55, 0.28);
  const headlightSpotRight = isAiCompanion ? null : new THREE.SpotLight(0xfffbeb, 0, 230, Math.PI / 5.5, 0.55, 0.28);
  const tailLight = isAiCompanion ? null : new THREE.PointLight(0xff2222, 0, 14, 1.35);
  const cabLight = isAiCompanion ? null : new THREE.PointLight(0xfef3c7, 0.95, 9.5, 1.0);
  const interiorPointLights: THREE.PointLight[] = [];

  const w = spec.carWidth;
  const l = spec.carLength;
  const bodyBottomY = 0.94;
  const bodyH = 2.46;

  // Shared sculpted 3D nose geometries
  const inkaHoodGeo = isJabodebek ? createCapsuleHoodGeometry(w / 2 - 0.06, 0.0, 2.38, 1.48) : null;
  const inkaRedArchGeo = isJabodebek ? createInkaRedArchGeometry(w / 2 + 0.02, -0.02, 2.42, 0.24, 0.28) : null;
  const inkaTeardropL = isJabodebek ? createTeardropLightGeometry(-1) : null;
  const inkaTeardropR = isJabodebek ? createTeardropLightGeometry(1) : null;

  const hyundaiHoodGeo = !isJabodebek ? createCapsuleHoodGeometry(w / 2 - 0.03, 0.0, 2.46, 1.42) : null;
  const hyundaiRibbonGeo = !isJabodebek ? createHorseshoeRibbonGeometry(w / 2 - 0.22, 0.32, 2.26, 0.095, 0.08) : null;
  const hyundaiMaskShape = !isJabodebek ? createRoundedEggMaskShape(w / 2 - 0.29, 0.42, 2.24, 0.92, 0.84) : null;
  const hyundaiMaskGeo = hyundaiMaskShape
    ? new THREE.ExtrudeGeometry(hyundaiMaskShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 2,
        curveSegments: 14,
      })
    : null;

  const doorPanelMat = new THREE.MeshPhysicalMaterial({
    color: isJabodebek ? 0xe3e8ef : 0xe9dfd4,
    metalness: 0.38,
    roughness: 0.22,
    clearcoat: 0.86,
  });

  for (let i = 0; i < spec.carCount; i++) {
    const car = new THREE.Group();
    const isFront = i === 0;
    const isRear = i === spec.carCount - 1;
    const noseCut = isFront || isRear ? 1.55 : 0;
    const sideLen = l - noseCut;
    const sideOffsetZ = isFront ? -noseCut / 2 : isRear ? noseCut / 2 : 0;

    // Underframe chassis + equipment pods
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.3, l - 0.25), skirtMat);
    chassis.position.set(0, 0.85, 0);
    chassis.castShadow = !isAiCompanion;
    chassis.receiveShadow = true;
    car.add(chassis);

    [-2.6, 2.6].forEach((uz) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.38, 2.5), steelMat);
      box.position.set(0, 0.62, uz);
      car.add(box);
    });

    // Bogies with real flanged wheels, brake discs & 750V collector shoes
    const bogieZ = l * 0.32;
    const b1 = createDetailedBogie(steelMat, skirtMat, wheelMat, discMat, shoeMat, bogieWheels);
    b1.position.set(0, 0, bogieZ);
    const b2 = createDetailedBogie(steelMat, skirtMat, wheelMat, discMat, shoeMat, bogieWheels);
    b2.position.set(0, 0, -bogieZ);
    car.add(b1, b2);

    // Side walls with high-res photo-accurate liveries
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.11, bodyH, sideLen), bodyMat);
    leftWall.position.set(-w / 2 + 0.055, bodyBottomY + bodyH / 2, sideOffsetZ);
    leftWall.castShadow = !isAiCompanion;
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.11, bodyH, sideLen), bodyMat);
    rightWall.position.set(w / 2 - 0.055, bodyBottomY + bodyH / 2, sideOffsetZ);
    rightWall.castShadow = !isAiCompanion;
    rightWall.receiveShadow = true;
    car.add(leftWall, rightWall);

    // Specular transparent side window glass ribbon (lets interior riders see moving Jakarta scenery clearly!)
    const sideGlassL = new THREE.Mesh(new THREE.PlaneGeometry(sideLen - 0.36, 0.86), glassMat);
    sideGlassL.rotation.y = -Math.PI / 2;
    sideGlassL.position.set(-w / 2 + 0.01, bodyBottomY + 1.48, sideOffsetZ);
    sideGlassL.renderOrder = 4;
    const sideGlassR = new THREE.Mesh(new THREE.PlaneGeometry(sideLen - 0.36, 0.86), glassMat);
    sideGlassR.rotation.y = Math.PI / 2;
    sideGlassR.position.set(w / 2 - 0.01, bodyBottomY + 1.48, sideOffsetZ);
    sideGlassR.renderOrder = 4;
    car.add(sideGlassL, sideGlassR);

    // Double-crown roof shell
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.22, sideLen + 0.14), roofMat);
    roof.position.set(0, bodyBottomY + bodyH + 0.08, sideOffsetZ);
    roof.castShadow = !isAiCompanion;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.14, sideLen - 0.3), roofMat);
    crown.position.set(0, bodyBottomY + bodyH + 0.24, sideOffsetZ);
    car.add(roof, crown);

    // Louvered HVAC Pods matching Photo 1 (large cream/tan units on Jabodebek!) & Photo 2 (sleek silver on Hyundai)
    const podLen = isJabodebek ? 3.55 : 2.95;
    [-l * 0.24, l * 0.24].forEach((hz) => {
      const podZ = hz * 0.82 + sideOffsetZ * 0.2;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(isJabodebek ? 1.98 : 1.78, isJabodebek ? 0.44 : 0.32, podLen), hvacMat);
      pod.position.set(0, bodyBottomY + bodyH + (isJabodebek ? 0.48 : 0.42), podZ);
      pod.castShadow = !isAiCompanion;
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 1.35), skirtMat);
      grille.position.set(0, bodyBottomY + bodyH + (isJabodebek ? 0.71 : 0.59), podZ);
      car.add(pod, grille);

      // Side vertical cooling louvers matching Photo 1!
      if (isJabodebek) {
        [-1, 1].forEach((side) => {
          for (let lv = -1.2; lv <= 1.2; lv += 0.48) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.18), skirtMat);
            slat.position.set(side * 1.0, bodyBottomY + bodyH + 0.48, podZ + lv);
            car.add(slat);
          }
        });
      }
    });

    // Roof communication antennae on end cars
    if (isFront || isRear) {
      const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.36), darkMaskMat);
      antenna.position.set(0, bodyBottomY + bodyH + 0.48, 0);
      car.add(antenna);
    }

    if (!isAiCompanion || isFront) {
      buildInterior(
        car,
        l,
        sideLen,
        sideOffsetZ,
        w,
        isJabodebek,
        interiorLights,
        seatMat,
        accentMat,
        poleMat,
        pidsMat,
        isFront,
        isRear,
      );
      if (!isAiCompanion && (i === 0 || i === Math.floor(spec.carCount / 2))) {
        const iLight = new THREE.PointLight(0xfef9c3, 1.35, 10.5, 1.05);
        iLight.position.set(0, bodyBottomY + 2.02, sideOffsetZ);
        car.add(iLight);
        interiorPointLights.push(iLight);
      }
    }

    // Animated hollow-frame sliding doors with recessed clear glass panes & pocket jambs aligned to PSD
    const doorZList = getCarDoorLocalZ(isFront);
    const doorTopGeo = new THREE.BoxGeometry(0.058, 0.34, 0.58);
    const doorBotGeo = new THREE.BoxGeometry(0.058, 0.72, 0.58);
    const doorOuterStileGeo = new THREE.BoxGeometry(0.058, 0.86, 0.11);
    const doorInnerStileGeo = new THREE.BoxGeometry(0.058, 0.86, 0.08);
    const doorGasketGeo = new THREE.BoxGeometry(0.064, 1.92, 0.032);
    const doorGlassGeo = new THREE.BoxGeometry(0.022, 0.86, 0.39);
    const doorAccentGeo = new THREE.BoxGeometry(0.066, isJabodebek ? 0.54 : 0.18, 0.56);
    const doorRubberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const jambGeo = new THREE.BoxGeometry(0.07, 1.98, 0.05);
    const doorHeadHoodGeo = new THREE.BoxGeometry(0.08, 0.08, 1.36);

    doorZList.forEach((dz) => {
      [-1, 1].forEach((side) => {
        const frameX = side * (w / 2 + 0.028);
        const jambL = new THREE.Mesh(jambGeo, skirtMat);
        jambL.position.set(frameX, bodyBottomY + 1.0, dz - 0.64);
        const jambR = new THREE.Mesh(jambGeo, skirtMat);
        jambR.position.set(frameX, bodyBottomY + 1.0, dz + 0.64);
        const headHood = new THREE.Mesh(doorHeadHoodGeo, skirtMat);
        headHood.position.set(frameX, bodyBottomY + 2.0, dz);
        car.add(jambL, jambR, headHood);

        const dLeft = new THREE.Group();
        const lTop = new THREE.Mesh(doorTopGeo, doorPanelMat);
        lTop.position.y = 0.79;
        const lBot = new THREE.Mesh(doorBotGeo, doorPanelMat);
        lBot.position.y = -0.60;
        const lOut = new THREE.Mesh(doorOuterStileGeo, doorPanelMat);
        lOut.position.set(0, 0.19, -0.235);
        const lIn = new THREE.Mesh(doorInnerStileGeo, doorPanelMat);
        lIn.position.set(0, 0.19, 0.25);
        const lGas = new THREE.Mesh(doorGasketGeo, doorRubberMat);
        lGas.position.z = 0.278;
        const lAcc = new THREE.Mesh(doorAccentGeo, accentMat);
        lAcc.position.y = isJabodebek ? -0.52 : -0.60;
        const lGlass = new THREE.Mesh(doorGlassGeo, glassMat);
        lGlass.position.set(0, 0.19, 0.015);
        lGlass.renderOrder = 5;
        dLeft.add(lTop, lBot, lOut, lIn, lGas, lAcc, lGlass);

        const dRight = new THREE.Group();
        const rTop = new THREE.Mesh(doorTopGeo, doorPanelMat);
        rTop.position.y = 0.79;
        const rBot = new THREE.Mesh(doorBotGeo, doorPanelMat);
        rBot.position.y = -0.60;
        const rOut = new THREE.Mesh(doorOuterStileGeo, doorPanelMat);
        rOut.position.set(0, 0.19, 0.235);
        const rIn = new THREE.Mesh(doorInnerStileGeo, doorPanelMat);
        rIn.position.set(0, 0.19, -0.25);
        const rGas = new THREE.Mesh(doorGasketGeo, doorRubberMat);
        rGas.position.z = -0.278;
        const rAcc = new THREE.Mesh(doorAccentGeo, accentMat);
        rAcc.position.y = isJabodebek ? -0.52 : -0.60;
        const rGlass = new THREE.Mesh(doorGlassGeo, glassMat);
        rGlass.position.set(0, 0.19, -0.015);
        rGlass.renderOrder = 5;
        dRight.add(rTop, rBot, rOut, rIn, rGas, rAcc, rGlass);

        dLeft.position.set(side * (w / 2 + 0.042), bodyBottomY + 1.0, dz - 0.3);
        dRight.position.set(side * (w / 2 + 0.042), bodyBottomY + 1.0, dz + 0.3);
        car.add(dLeft, dRight);
        doors.push({ left: dLeft, right: dRight, baseLeftZ: dz - 0.3, baseRightZ: dz + 0.3 });
      });
    });

    // Open hollow walk-through pleated bellows gangway between carriages
    if (!isRear) {
      const gangLen = spec.gap + 0.22;
      const gangZ = -l / 2 - spec.gap / 2;
      const gwFloor = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.56, 0.08, gangLen),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }),
      );
      gwFloor.position.set(0, 1.02, gangZ);
      const gwRoof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.48, 0.12, gangLen), bellowsMat);
      gwRoof.position.set(0, bodyBottomY + bodyH - 0.12, gangZ);
      const gwWallL = new THREE.Mesh(new THREE.BoxGeometry(0.1, bodyH - 0.24, gangLen), bellowsMat);
      gwWallL.position.set(-(w / 2 - 0.28), bodyBottomY + bodyH / 2 - 0.04, gangZ);
      const gwWallR = new THREE.Mesh(new THREE.BoxGeometry(0.1, bodyH - 0.24, gangLen), bellowsMat);
      gwWallR.position.set(w / 2 - 0.28, bodyBottomY + bodyH / 2 - 0.04, gangZ);
      car.add(gwFloor, gwRoof, gwWallL, gwWallR);
    }

    // ---------------------------------------------------------
    // SCULPTED PHOTO-ACCURATE 3D FRONT & REAR NOSE CONES
    // ---------------------------------------------------------
    if (isFront || isRear) {
      const dir = isFront ? 1 : -1;
      const noseGroup = new THREE.Group();
      noseGroup.position.set(0, 0, dir * (l / 2 - noseCut));
      if (isRear) noseGroup.rotation.y = Math.PI;

      const lightMatUse = isFront ? headlightsFront : headlightsRear;

      if (isJabodebek && inkaHoodGeo && inkaRedArchGeo && inkaTeardropL && inkaTeardropR) {
        // === LRT JABODEBEK PT INKA (PHOTO 1: TS 02 / DUKUH AT) ===
        // 1. Hollow open cab shell on player lead car so seated driver camera never clips into solid hood
        if (isFront && !isAiCompanion) {
          const lowerApron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.94, 1.54), darkMaskMat);
          lowerApron.position.set(0, bodyBottomY + 0.47, 0.77);
          lowerApron.castShadow = true;
          const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.12, 1.6), skirtMat);
          cabFloor.position.set(0, bodyBottomY + 0.06, 0.74);
          const sideCabL = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyH, 1.56), darkMaskMat);
          sideCabL.position.set(-w / 2 + 0.07, bodyBottomY + bodyH / 2, 0.74);
          sideCabL.castShadow = true;
          const sideCabR = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyH, 1.56), darkMaskMat);
          sideCabR.position.set(w / 2 - 0.07, bodyBottomY + bodyH / 2, 0.74);
          sideCabR.castShadow = true;
          const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.18, 0.16), darkMaskMat);
          pillarL.position.set(-w / 2 + 0.18, bodyBottomY + 1.52, 1.54);
          const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.18, 0.16), darkMaskMat);
          pillarR.position.set(w / 2 - 0.18, bodyBottomY + 1.52, 1.54);
          const roofBrow = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.38, 1.66), darkMaskMat);
          roofBrow.position.set(0, bodyBottomY + 2.24, 0.78);
          roofBrow.castShadow = true;
          noseGroup.add(lowerApron, cabFloor, sideCabL, sideCabR, pillarL, pillarR, roofBrow);
        } else {
          const hood = new THREE.Mesh(inkaHoodGeo, darkMaskMat);
          hood.position.set(0, bodyBottomY, -0.02);
          hood.castShadow = !isAiCompanion;
          noseGroup.add(hood);
        }

        // 2. Signature bright red C-arch boomerang collar wrapping outer edge
        const redArch = new THREE.Mesh(inkaRedArchGeo, accentMat);
        redArch.position.set(0, bodyBottomY + 0.02, 1.32);
        noseGroup.add(redArch);

        // 3. Lower swept diagonal white & red skirt apron around coupler
        const whiteSkirt = new THREE.Mesh(new THREE.BoxGeometry(w - 0.22, 0.22, 0.56), noseWhiteMat);
        whiteSkirt.position.set(0, bodyBottomY + 0.18, 1.38);
        const redChin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.36, 0.22, 0.42), accentMat);
        redChin.position.set(0, bodyBottomY - 0.04, 1.44);
        noseGroup.add(whiteSkirt, redChin);

        // 4. Three circular top brow lights/vents matching Photo 1!
        [-0.64, 0, 0.64].forEach((bx, bIdx) => {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 16), steelMat);
          ring.rotation.x = Math.PI / 2 - 0.12;
          ring.position.set(bx, bodyBottomY + 2.16, 1.58);
          const lens = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.085, 0.09, 14),
            bIdx === 1 ? new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.2, metalness: 0.8 }) : lightMatUse,
          );
          lens.rotation.x = Math.PI / 2 - 0.12;
          lens.position.set(bx, bodyBottomY + 2.16, 1.61);
          noseGroup.add(ring, lens);
        });

        // 5. Inset flat panoramic cab windshield cleanly proud of hood bevel (z=1.60)
        const windshield = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.62, 1.12), windshieldMat);
        windshield.position.set(0, bodyBottomY + 1.5, 1.65);
        windshield.rotation.x = -0.025;
        noseGroup.add(windshield);

        // 6. Car Number decal ("TS 02") at top center of windshield
        if (ts02Tex) {
          const tsPlate = new THREE.Mesh(
            new THREE.PlaneGeometry(0.42, 0.11),
            new THREE.MeshBasicMaterial({ map: ts02Tex }),
          );
          tsPlate.position.set(0, bodyBottomY + 1.94, 1.67);
          noseGroup.add(tsPlate);
        }

        // 7. Red Dot-Matrix LED Destination Board ("DUKUH AT") at lower edge inside glass
        const led = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.22), destBoardMat);
        led.position.set(0, bodyBottomY + 1.09, 1.67);
        noseGroup.add(led);

        // 8. Dual vertical teardrop LED headlight clusters angled inward!
        [-0.92, 0.92].forEach((lx, idx) => {
          const bezel = new THREE.Mesh(idx === 0 ? inkaTeardropL : inkaTeardropR, steelMat);
          bezel.position.set(lx, bodyBottomY + 0.72, 1.58);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), lightMatUse);
          bulb.position.set(lx + (lx > 0 ? -0.02 : 0.02), bodyBottomY + 0.68, 1.68);
          const bulb2 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), markerRedMat);
          bulb2.position.set(lx + (lx > 0 ? 0.04 : -0.04), bodyBottomY + 0.84, 1.67);
          noseGroup.add(bezel, bulb, bulb2);
        });

        // 9. Crisp white KAI ∞ logo centered on glossy black lower chin
        if (kaiLogoTex) {
          const logo = new THREE.Mesh(
            new THREE.PlaneGeometry(1.06, 0.28),
            new THREE.MeshBasicMaterial({ map: kaiLogoTex, transparent: true, depthWrite: false }),
          );
          logo.position.set(0, bodyBottomY + 0.56, 1.66);
          noseGroup.add(logo);
        }

        // 10. Side vertical amber/red/green door-status lamp near cab corner (seen in Photo 1!)
        [-1, 1].forEach((side) => {
          const pod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.16), darkMaskMat);
          pod.position.set(side * (w / 2 + 0.02), bodyBottomY + 1.9, 0.12);
          const sR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), markerRedMat);
          sR.position.set(side * (w / 2 + 0.06), bodyBottomY + 2.0, 0.12);
          const sA = new THREE.Mesh(
            new THREE.SphereGeometry(0.032, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
          );
          sA.position.set(side * (w / 2 + 0.06), bodyBottomY + 1.9, 0.12);
          const sG = new THREE.Mesh(
            new THREE.SphereGeometry(0.032, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0x22c55e }),
          );
          sG.position.set(side * (w / 2 + 0.06), bodyBottomY + 1.8, 0.12);
          noseGroup.add(pod, sR, sA, sG);
        });

        // 11. Scharfenberg automatic coupler with twin red pneumatic hoses
        const coupler = createScharfenbergCoupler(darkMaskMat, steelMat, true);
        coupler.position.set(0, bodyBottomY - 0.16, 1.24);
        noseGroup.add(coupler);
      } else if (hyundaiHoodGeo && hyundaiRibbonGeo && hyundaiMaskGeo) {
        // === LRT JAKARTA HYUNDAI ROTEM (PHOTO 2) ===
        // 1. Hollow open cab shell on player lead car so driver camera sees cleanly through windshield
        if (isFront && !isAiCompanion) {
          const lowerApron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.94, 1.5), noseWhiteMat);
          lowerApron.position.set(0, bodyBottomY + 0.47, 0.74);
          lowerApron.castShadow = true;
          const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.12, 1.56), skirtMat);
          cabFloor.position.set(0, bodyBottomY + 0.06, 0.72);
          const sideCabL = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyH, 1.52), noseWhiteMat);
          sideCabL.position.set(-w / 2 + 0.07, bodyBottomY + bodyH / 2, 0.72);
          sideCabL.castShadow = true;
          const sideCabR = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyH, 1.52), noseWhiteMat);
          sideCabR.position.set(w / 2 - 0.07, bodyBottomY + bodyH / 2, 0.72);
          sideCabR.castShadow = true;
          const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.22, 0.18), noseWhiteMat);
          pillarL.position.set(-w / 2 + 0.2, bodyBottomY + 1.52, 1.52);
          const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.22, 0.18), noseWhiteMat);
          pillarR.position.set(w / 2 - 0.2, bodyBottomY + 1.52, 1.52);
          const roofBrow = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.42, 1.62), noseWhiteMat);
          roofBrow.position.set(0, bodyBottomY + 2.24, 0.76);
          roofBrow.castShadow = true;
          noseGroup.add(lowerApron, cabFloor, sideCabL, sideCabR, pillarL, pillarR, roofBrow);
        } else {
          const hood = new THREE.Mesh(hyundaiHoodGeo, noseWhiteMat);
          hood.position.set(0, bodyBottomY, 0.02);
          hood.castShadow = !isAiCompanion;
          noseGroup.add(hood);
        }

        // 2. Signature champagne-gold/bronze curved lower cheek trim flowing under skirt!
        const bronzeApron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.18, 0.42, 0.92), champagneMat);
        bronzeApron.position.set(0, bodyBottomY + 0.06, 1.04);
        noseGroup.add(bronzeApron);
        [-1, 1].forEach((side) => {
          const cheek = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.62, 12), champagneMat);
          cheek.position.set(side * (w / 2 - 0.2), bodyBottomY + 0.24, 1.28);
          cheek.rotation.z = side * -0.18;
          noseGroup.add(cheek);
        });

        // 3. Bright red U-shaped horseshoe ribbon bordering the black mask (proud of faceMask z=1.63!)
        const ribbon = new THREE.Mesh(hyundaiRibbonGeo, accentMat);
        ribbon.position.set(0, bodyBottomY, 1.57);
        noseGroup.add(ribbon);

        // 4. Glossy black lower face mask framing windshield without blocking player cab interior
        if (isFront && !isAiCompanion) {
          const maskLower = new THREE.Mesh(new THREE.BoxGeometry(w - 0.58, 0.56, 0.14), darkMaskMat);
          maskLower.position.set(0, bodyBottomY + 0.64, 1.54);
          const maskTop = new THREE.Mesh(new THREE.BoxGeometry(w - 0.62, 0.26, 0.14), darkMaskMat);
          maskTop.position.set(0, bodyBottomY + 2.1, 1.54);
          const maskL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.18, 0.14), darkMaskMat);
          maskL.position.set(-w / 2 + 0.39, bodyBottomY + 1.48, 1.54);
          const maskR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.18, 0.14), darkMaskMat);
          maskR.position.set(w / 2 - 0.39, bodyBottomY + 1.48, 1.54);
          noseGroup.add(maskLower, maskTop, maskL, maskR);
        } else {
          const faceMask = new THREE.Mesh(hyundaiMaskGeo, darkMaskMat);
          faceMask.position.set(0, bodyBottomY, 1.46);
          noseGroup.add(faceMask);
        }

        // 5. Upright wide panoramic windshield
        const windshield = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.86, 1.12), windshieldMat);
        windshield.position.set(0, bodyBottomY + 1.48, 1.66);
        noseGroup.add(windshield);

        // 6. Small amber/red dot-matrix route display at top inside glass
        const led = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.16), destBoardMat);
        led.position.set(0, bodyBottomY + 2.08, 1.67);
        noseGroup.add(led);

        // 7. Crisp white HYUNDAI Rotem wordmark directly below windshield!
        if (hyundaiLogoTex) {
          const logo = new THREE.Mesh(
            new THREE.PlaneGeometry(0.72, 0.24),
            new THREE.MeshBasicMaterial({ map: hyundaiLogoTex, transparent: true, depthWrite: false }),
          );
          logo.position.set(0, bodyBottomY + 0.86, 1.67);
          noseGroup.add(logo);
        }

        // 8. Twin OUTER round LED main headlights + twin INNER red marker lamps!
        [-0.66, 0.66].forEach((lx) => {
          const outerBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 16), steelMat);
          outerBezel.rotation.x = Math.PI / 2;
          outerBezel.position.set(lx, bodyBottomY + 0.66, 1.63);
          const outerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), lightMatUse);
          outerBulb.position.set(lx, bodyBottomY + 0.66, 1.67);
          noseGroup.add(outerBezel, outerBulb);
        });
        [-0.3, 0.3].forEach((lx) => {
          const innerBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.08, 14), steelMat);
          innerBezel.rotation.x = Math.PI / 2;
          innerBezel.position.set(lx, bodyBottomY + 0.64, 1.63);
          const innerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), markerRedMat);
          innerBulb.position.set(lx, bodyBottomY + 0.64, 1.67);
          noseGroup.add(innerBezel, innerBulb);
        });

        // 9. Dark charcoal exposed Scharfenberg coupler
        const coupler = createScharfenbergCoupler(darkMaskMat, steelMat, false);
        coupler.position.set(0, bodyBottomY - 0.18, 1.18);
        noseGroup.add(coupler);
      }

      // Interactive Cab Console & Wipers on player Lead Car
      if (isFront) {
        if (isJabodebek) {
          [-0.48, 0.48].forEach((wx, idx) => {
            const wg = idx === 0 ? wiperLeft : wiperRight;
            wg.position.set(wx, bodyBottomY + 1.0, 1.69);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.025), darkMaskMat);
            arm.position.set(0, 0.36, 0.01);
            arm.rotation.x = -0.025;
            wg.add(arm);
            noseGroup.add(wg);
          });
        } else {
          // Single diagonal wiper sweeping across Hyundai Rotem windshield (Photo 2!)
          wiperLeft.position.set(-0.56, bodyBottomY + 1.04, 1.69);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.94, 0.025), darkMaskMat);
          arm.position.set(0.28, 0.32, 0.01);
          arm.rotation.z = -0.78;
          wiperLeft.add(arm);
          noseGroup.add(wiperLeft);
        }

        if (!isAiCompanion && headlightSpotLeft && headlightSpotRight && cabLight) {
          headlightSpotLeft.position.set(-0.78, bodyBottomY + 0.68, 1.72);
          headlightSpotLeft.target.position.set(-1.4, -1.8, 72);
          headlightSpotRight.position.set(0.78, bodyBottomY + 0.68, 1.72);
          headlightSpotRight.target.position.set(1.4, -1.8, 72);
          noseGroup.add(headlightSpotLeft, headlightSpotLeft.target, headlightSpotRight, headlightSpotRight.target);

          const deskGroup = new THREE.Group();
          deskGroup.position.set(0, bodyBottomY + 0.72, 0.84);
          const deskTop = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.42, 0.12, 0.68),
            new THREE.MeshStandardMaterial({ color: isJabodebek ? 0x1b2230 : 0x262f3e, roughness: 0.42, metalness: 0.25 }),
          );
          deskTop.position.set(0, 0.04, 0);
          const deskBase = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.52, 0.56, 0.52),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 }),
          );
          deskBase.position.set(0, -0.28, 0.04);
          deskGroup.add(deskTop, deskBase);

          const screenFrame = new THREE.Mesh(
            new THREE.BoxGeometry(0.86, 0.44, 0.06),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }),
          );
          screenFrame.position.set(0, 0.28, 0.18);
          screenFrame.rotation.set(0.58, Math.PI, 0);
          const screenFace = new THREE.Mesh(
            new THREE.PlaneGeometry(0.78, 0.36),
            new THREE.MeshBasicMaterial({ map: cabScreenTex }),
          );
          screenFace.position.set(0, 0, 0.033);
          screenFrame.add(screenFace);
          deskGroup.add(screenFrame);

          leverPivot.position.set(-0.56, 0.16, -0.05);
          const leverStem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.026, 0.28, 10),
            new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.18 }),
          );
          leverStem.position.y = 0.14;
          const leverKnob = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.06, 0.075),
            new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.32, metalness: 0.35 }),
          );
          leverKnob.position.y = 0.28;
          leverKnob.userData.action = 'toggle_throttle_step';
          const leverAccent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.08), accentMat);
          leverAccent.position.y = 0.28;
          leverPivot.add(leverStem, leverKnob, leverAccent);
          interactiveMeshes.push(leverKnob, leverStem);

          driverHand.position.set(-0.56, 0.44, -0.18);
          driverHand.rotation.y = Math.PI;
          deskGroup.add(leverPivot, driverHand);

          eBrakeButton.position.set(0.58, 0.17, -0.04);
          eBrakeButton.userData.action = 'emergency_brake';
          const eBrakeRing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.086, 0.09, 0.025, 16),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
          );
          eBrakeRing.position.set(0.58, 0.14, -0.04);
          deskGroup.add(eBrakeButton, eBrakeRing);
          interactiveMeshes.push(eBrakeButton);

          const doorOpenBtn = new THREE.Mesh(
            new THREE.BoxGeometry(0.075, 0.04, 0.075),
            new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x166534, emissiveIntensity: 0.5, roughness: 0.35 }),
          );
          doorOpenBtn.position.set(0.32, 0.15, -0.14);
          doorOpenBtn.userData.action = 'door_open';
          const doorCloseBtn = new THREE.Mesh(
            new THREE.BoxGeometry(0.075, 0.04, 0.075),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.4, roughness: 0.35 }),
          );
          doorCloseBtn.position.set(0.44, 0.15, -0.14);
          doorCloseBtn.userData.action = 'door_close';
          const hornBtn = new THREE.Mesh(
            new THREE.CylinderGeometry(0.042, 0.042, 0.04, 12),
            new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 0.4, roughness: 0.35 }),
          );
          hornBtn.position.set(-0.34, 0.15, -0.14);
          hornBtn.userData.action = 'horn';
          deskGroup.add(doorOpenBtn, doorCloseBtn, hornBtn);
          interactiveMeshes.push(doorOpenBtn, doorCloseBtn, hornBtn);

          const bulkMat = new THREE.MeshStandardMaterial({ color: isJabodebek ? 0xcbd5e1 : 0xe2e8f0, roughness: 0.55 });
          const sideBulkW = Math.max(0.32, (w - 1.15) * 0.5);
          [-1, 1].forEach((bSide) => {
            const bPanel = new THREE.Mesh(new THREE.BoxGeometry(sideBulkW, 2.16, 0.09), bulkMat);
            bPanel.position.set(bSide * (w * 0.5 - 0.14 - sideBulkW * 0.5), bodyBottomY + 1.14, -1.42);
            noseGroup.add(bPanel);
          });
          const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.36, 0.09), bulkMat);
          bTop.position.set(0, bodyBottomY + 2.04, -1.42);
          const bLow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.92, 0.09), bulkMat);
          bLow.position.set(0, bodyBottomY + 0.52, -1.42);
          const bWin = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.88, 0.025), glassMat);
          bWin.position.set(0, bodyBottomY + 1.42, -1.42);
          bWin.renderOrder = 5;
          noseGroup.add(bTop, bLow, bWin);

          cabLight.position.set(0, bodyBottomY + 2.05, 0.32);
          noseGroup.add(cabLight, deskGroup);
        }
      } else if (isRear && !isAiCompanion && tailLight) {
        tailLight.position.set(0, bodyBottomY + 0.72, 1.95);
        noseGroup.add(tailLight);
      }

      car.add(noseGroup);
    }

    cars.push(car);
  }

  const updateCabScreen = (
    speed: number,
    limit: number,
    notch: number,
    doorOpen: boolean,
    ato: boolean,
    eBrake: boolean,
    nextStation: string,
  ) => {
    const ctx = cabScreenCtx;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = eBrake ? '#dc2626' : ato ? '#16a34a' : '#1e293b';
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText(
      eBrake ? 'REM DARURAT AKTIF' : ato ? 'MODE ATO GoA3 AKTIF' : 'MODE MANUAL MASINIS',
      18,
      28,
    );

    const overspeed = speed > limit + 1;
    ctx.fillStyle = overspeed ? '#f59e0b' : '#f8fafc';
    ctx.font = 'bold 92px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.round(speed).toString().padStart(2, '0')}`, 22, 148);
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`km/j  |  BATAS ${limit}`, 24, 182);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(280, 68, 206, 40);
    const notchLabel = eBrake ? 'EB' : notch > 0 ? `P${notch}` : notch < 0 ? `B${Math.abs(notch)}` : 'N';
    ctx.fillStyle = eBrake ? '#ef4444' : notch > 0 ? '#22c55e' : notch < 0 ? '#f59e0b' : '#e2e8f0';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(`TUAS: ${notchLabel}`, 296, 97);

    ctx.fillStyle = doorOpen ? '#f59e0b' : '#15803d';
    ctx.fillRect(280, 122, 206, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(doorOpen ? 'PINTU TERBUKA' : 'PINTU TERTUTUP', 298, 149);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, 200, 476, 40);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`BERIKUTNYA: ${nextStation}`, 30, 228, 450);
    cabScreenTex.needsUpdate = true;
  };

  const updatePids = (
    routeName: string,
    currentStation: string,
    nextStation: string,
    destination: string,
    speedKmh: number,
    doorsOpen: boolean,
  ) => {
    const ctx = pidsCtx;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, 1024, 192);

    ctx.fillStyle = spec.liveryAccent;
    ctx.fillRect(0, 0, 1024, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(routeName.toUpperCase(), 24, 24, 620);

    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`TUJUAN: ${destination.toUpperCase()}`, 1000, 24, 350);
    ctx.textAlign = 'left';

    ctx.fillStyle = doorsOpen ? '#22c55e' : '#38bdf8';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(doorsOpen ? 'PINTU TERBUKA · STASIUN SAAT INI' : 'STASIUN BERIKUTNYA / NEXT STATION', 26, 86);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(doorsOpen ? currentStation.toUpperCase() : nextStation.toUpperCase(), 26, 144, 720);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(775, 68, 224, 98);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(speedKmh)} KM/J`, 887, 118);
    ctx.textAlign = 'left';
    pidsTex.needsUpdate = true;
  };

  updatePids('LRT Simulator', initialDestination, initialDestination, initialDestination, 0, false);

  const setDestination = (dest: string) => {
    const newTex = createLedBoardTexture(dest, spec.liveryAccent);
    const old = destBoardMat.map;
    destBoardMat.map = newTex;
    destBoardMat.needsUpdate = true;
    old?.dispose();
  };

  return {
    id: trainId,
    spec,
    cars,
    bogieWheels,
    doors,
    headlightsFront,
    headlightsRear,
    headlightSpotLeft,
    headlightSpotRight,
    tailLight,
    cabLight,
    interiorPointLights,
    interiorLights,
    leverPivot,
    eBrakeButton,
    driverHand,
    wiperLeft,
    wiperRight,
    cabScreenCanvas,
    cabScreenCtx,
    cabScreenTex,
    pidsCanvas,
    pidsCtx,
    pidsTex,
    destBoardMat,
    interactiveMeshes,
    updateCabScreen,
    updatePids,
    setDestination,
    dispose: () => {
      cabScreenTex.dispose();
      pidsTex.dispose();
      destBoardMat.map?.dispose();
      kaiLogoTex?.dispose();
      hyundaiLogoTex?.dispose();
      ts02Tex?.dispose();
      inkaHoodGeo?.dispose();
      inkaRedArchGeo?.dispose();
      inkaTeardropL?.dispose();
      inkaTeardropR?.dispose();
      hyundaiHoodGeo?.dispose();
      hyundaiRibbonGeo?.dispose();
      hyundaiMaskGeo?.dispose();
      cars.forEach((car) => {
        car.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
            else m.material?.dispose();
          }
        });
      });
    },
  };
}
