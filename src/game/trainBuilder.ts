import * as THREE from 'three';
import { TRAIN_SPECS } from './data/routes';
import { ProceduralTexturePack, createLedBoardTexture } from './textures';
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
  headlightSpotLeft: THREE.SpotLight;
  headlightSpotRight: THREE.SpotLight;
  cabLight: THREE.PointLight;
  interiorLights: THREE.MeshStandardMaterial;
  leverPivot: THREE.Group;
  eBrakeButton: THREE.Mesh;
  driverHand: THREE.Group;
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  cabScreenCanvas: HTMLCanvasElement;
  cabScreenCtx: CanvasRenderingContext2D;
  cabScreenTex: THREE.CanvasTexture;
  destBoardMat: THREE.MeshBasicMaterial;
  interactiveMeshes: THREE.Object3D[];
  updateCabScreen: (speed: number, limit: number, notch: number, doorOpen: boolean, ato: boolean, eBrake: boolean, nextStation: string) => void;
  setDestination: (dest: string) => void;
  dispose: () => void;
}

/** Create sculpted aerodynamic side profile extruded along train width (X) for PT INKA Jabodebek */
function createInkaNoseGeometry(width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Local 2D plane: X = forward (+Z), Y = height above rail
  shape.moveTo(0, 0.88);
  shape.lineTo(1.75, 0.88);
  shape.quadraticCurveTo(2.15, 1.05, 2.08, 1.48); // Lower aerodynamic chin & bumper curve
  shape.lineTo(1.62, 1.88);
  shape.quadraticCurveTo(1.18, 2.48, 0.72, 3.22); // Sloped GoA3 panoramic windshield
  shape.quadraticCurveTo(0.45, 3.46, 0, 3.48); // Smooth roof brow transition
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 10,
  });
  // Align extruded width along X centered at 0, profile X along +Z
  geo.translate(0, 0, -(width - 0.16) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Create boxy-streamlined urban profile extruded for Hyundai Rotem LRT Jakarta */
function createHyundaiNoseGeometry(width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.9);
  shape.lineTo(1.52, 0.9);
  shape.quadraticCurveTo(1.78, 0.96, 1.76, 1.32); // Steeper vertical urban face
  shape.lineTo(1.66, 2.05);
  shape.lineTo(1.42, 3.06); // Upright tall panoramic windshield
  shape.quadraticCurveTo(1.22, 3.46, 0.72, 3.52);
  shape.lineTo(0, 3.54);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -(width - 0.14) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createWheelset(wheelMat: THREE.Material, axleMat: THREE.Material, discMat: THREE.Material, radius = 0.42): THREE.Group {
  const g = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(radius, radius, 0.14, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const wL = new THREE.Mesh(wheelGeo, wheelMat);
  wL.position.x = -0.72;
  const wR = new THREE.Mesh(wheelGeo, wheelMat);
  wR.position.x = 0.72;
  // Visible brake discs
  const discGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16);
  discGeo.rotateZ(Math.PI / 2);
  const dL = new THREE.Mesh(discGeo, discMat);
  dL.position.x = -0.58;
  const dR = new THREE.Mesh(discGeo, discMat);
  dR.position.x = 0.58;

  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, 1.72, 12);
  axleGeo.rotateZ(Math.PI / 2);
  const axle = new THREE.Mesh(axleGeo, axleMat);
  g.add(wL, wR, dL, dR, axle);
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
  // Cast steel H-frame beams
  const beamGeo = new THREE.BoxGeometry(0.18, 0.22, 2.62);
  const bL = new THREE.Mesh(beamGeo, steelMat);
  bL.position.set(-0.92, 0.54, 0);
  const bR = new THREE.Mesh(beamGeo, steelMat);
  bR.position.set(0.92, 0.54, 0);
  const bolster = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.22, 0.62), darkMat);
  bolster.position.set(0, 0.64, 0);

  // Secondary pneumatic air bellows + coil dampers
  const springGeo = new THREE.CylinderGeometry(0.19, 0.21, 0.24, 14);
  [-0.84, 0.84].forEach((sx) => {
    const airSpring = new THREE.Mesh(springGeo, darkMat);
    airSpring.position.set(sx, 0.82, 0);
    const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), steelMat);
    damper.position.set(sx * 1.08, 0.72, 0.28);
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

function createScharfenbergCoupler(darkMat: THREE.Material, steelMat: THREE.Material): THREE.Group {
  const c = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.72, 10), steelMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.24;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.24), darkMat);
  head.position.z = 0.62;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 8), steelMat);
  cone.rotation.x = Math.PI / 2;
  cone.position.set(-0.09, 0, 0.78);
  const elecBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.16), darkMat);
  elecBox.position.set(0, 0.18, 0.56);
  c.add(shaft, head, cone, elecBox);
  return c;
}

function createDriverHand(skinMat: THREE.Material, sleeveMat: THREE.Material): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.042, 0.105), skinMat);
  // Sculpted individual fingers
  for (let f = -1.5; f <= 1.5; f += 1) {
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.068, 6), skinMat);
    finger.position.set(f * 0.02, -0.015, -0.072);
    finger.rotation.x = Math.PI / 2 + 0.55;
    hand.add(finger);
  }
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.17, 10), sleeveMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(0, 0.01, 0.13);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.048, 10), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }));
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0.01, 0.07);
  hand.add(palm, wrist, cuff);
  return hand;
}

function buildInterior(
  carGroup: THREE.Group,
  length: number,
  width: number,
  isJabodebek: boolean,
  interiorLightsMat: THREE.MeshStandardMaterial,
  seatMat: THREE.Material,
  accentMat: THREE.Material,
  poleMat: THREE.Material,
  isLeadCar: boolean,
): void {
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.16, 0.12, length - 0.3),
    new THREE.MeshStandardMaterial({ color: isJabodebek ? 0x3e4959 : 0x5c6776, roughness: 0.82, metalness: 0.06 }),
  );
  floor.position.set(0, 1.0, 0);
  carGroup.add(floor);

  const seatStartZ = isLeadCar ? -length * 0.22 : 0;
  const seatLen = isLeadCar ? length * 0.58 : length * 0.76;

  [-1, 1].forEach((side) => {
    // Ergonomic sculpted longitudinal bench + backrest + divider
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, seatLen), seatMat);
    bench.position.set(side * (width / 2 - 0.35), 1.35, seatStartZ);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, seatLen), isJabodebek ? seatMat : accentMat);
    back.position.set(side * (width / 2 - 0.16), 1.7, seatStartZ);
    carGroup.add(bench, back);

    // Overhead stainless handrail bar + hanging handgrip straps
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, seatLen + 1.4, 8), poleMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 0.62, 2.75, seatStartZ);
    carGroup.add(rail);

    const straps = Math.max(4, Math.floor(seatLen / 1.35));
    const strapMat = new THREE.MeshStandardMaterial({ color: isJabodebek ? 0xef4444 : 0xdc2626, roughness: 0.42 });
    for (let i = 0; i < straps; i++) {
      const hz = seatStartZ - seatLen / 2 + 0.55 + i * ((seatLen - 1.1) / Math.max(1, straps - 1));
      const tether = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.02), strapMat);
      tether.position.set(side * 0.62, 2.67, hz);
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.013, 6, 12), strapMat);
      loop.position.set(side * 0.62, 2.55, hz);
      loop.rotation.y = Math.PI / 2;
      carGroup.add(tether, loop);
    }

    // Brushed vertical stanchion poles
    [-seatLen * 0.28, 0, seatLen * 0.28].forEach((pz) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.18, 8), poleMat);
      pole.position.set(side * 0.44, 2.08, pz + seatStartZ);
      carGroup.add(pole);
    });
  });

  // Recessed ceiling diffuser strips
  [-0.56, 0.56].forEach((lx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, length - 1.1), interiorLightsMat);
    strip.position.set(lx, 3.16, 0);
    carGroup.add(strip);
  });

  // Dynamic route map LED passenger panel
  const pids = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.18, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x0b1120 }),
  );
  pids.position.set(0, 2.98, isLeadCar ? 0.6 : -length * 0.32);
  const pidsStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.055, 0.07),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
  );
  pidsStrip.position.set(0, 2.98, isLeadCar ? 0.6 : -length * 0.32);
  carGroup.add(pids, pidsStrip);
}

export function buildTrain(
  trainId: TrainId,
  textures: ProceduralTexturePack,
  initialDestination: string,
): BuiltTrain {
  const spec = TRAIN_SPECS[trainId];
  const isJabodebek = trainId === 'jabodebek_inka';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: isJabodebek ? textures.jabodebekLivery : textures.jakartaLivery,
    metalness: 0.36,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const noseWhiteMat = new THREE.MeshPhysicalMaterial({
    color: isJabodebek ? 0xf1f5f9 : 0xffffff,
    metalness: 0.32,
    roughness: 0.2,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: isJabodebek ? 0xc81e2b : 0xdc2626,
    metalness: 0.38,
    roughness: 0.22,
    clearcoat: 0.88,
  });

  const darkMaskMat = new THREE.MeshStandardMaterial({ color: 0x10141c, metalness: 0.45, roughness: 0.32 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5c6776, metalness: 0.5, roughness: 0.46 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.42, roughness: 0.38 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.38 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.22 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.35 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.3 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x1c222d, metalness: 0.32, roughness: 0.62 });
  const bellowsMat = new THREE.MeshStandardMaterial({ color: 0x16191f, metalness: 0.08, roughness: 0.88 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
  const seatMat = new THREE.MeshStandardMaterial({
    color: isJabodebek ? 0x9f1239 : 0xb91c1c,
    roughness: 0.66,
    metalness: 0.04,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.34,
    roughness: 0.06,
    metalness: 0.15,
    depthWrite: false,
  });

  const windshieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.2,
    roughness: 0.04,
    metalness: 0.12,
    depthWrite: false,
  });

  const headlightsFront = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 2.5,
    roughness: 0.12,
  });

  const headlightsRear = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xef4444,
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });

  const interiorLights = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf8fafc,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });

  const destTex = createLedBoardTexture(initialDestination, spec.liveryAccent);
  const destBoardMat = new THREE.MeshBasicMaterial({ map: destTex });

  const cabScreenCanvas = document.createElement('canvas');
  cabScreenCanvas.width = 512;
  cabScreenCanvas.height = 256;
  const cabScreenCtx = cabScreenCanvas.getContext('2d')!;
  const cabScreenTex = new THREE.CanvasTexture(cabScreenCanvas);
  cabScreenTex.colorSpace = THREE.SRGBColorSpace;
  cabScreenTex.needsUpdate = true;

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

  const headlightSpotLeft = new THREE.SpotLight(0xfffbeb, 0, 155, Math.PI / 7, 0.55, 1.25);
  const headlightSpotRight = new THREE.SpotLight(0xfffbeb, 0, 155, Math.PI / 7, 0.55, 1.25);
  const cabLight = new THREE.PointLight(0xfef3c7, 0.42, 8);

  const w = spec.carWidth;
  const l = spec.carLength;
  const bodyBottomY = 0.94;
  const bodyH = 2.42;

  const inkaNoseGeo = isJabodebek ? createInkaNoseGeometry(w) : null;
  const hyundaiNoseGeo = !isJabodebek ? createHyundaiNoseGeometry(w) : null;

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
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    car.add(chassis);

    // Side traction inverter / battery skirts
    [-2.5, 2.5].forEach((uz) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w - 0.32, 0.38, 2.4), steelMat);
      box.position.set(0, 0.62, uz);
      car.add(box);
    });

    // Detailed Bogies (Jacob's articulated visual position on Hyundai Rotem middle joints!)
    const bogieZ = l * 0.32;
    const b1 = createDetailedBogie(steelMat, skirtMat, wheelMat, discMat, shoeMat, bogieWheels);
    b1.position.set(0, 0, bogieZ);
    const b2 = createDetailedBogie(steelMat, skirtMat, wheelMat, discMat, shoeMat, bogieWheels);
    b2.position.set(0, 0, -bogieZ);
    car.add(b1, b2);

    // Side carbody walls with 2048x512 livery
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.11, bodyH, sideLen), bodyMat);
    leftWall.position.set(-w / 2 + 0.055, bodyBottomY + bodyH / 2, sideOffsetZ);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.11, bodyH, sideLen), bodyMat);
    rightWall.position.set(w / 2 - 0.055, bodyBottomY + bodyH / 2, sideOffsetZ);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    car.add(leftWall, rightWall);

    // Specular outer window glass ribbon
    const sideGlassL = new THREE.Mesh(new THREE.PlaneGeometry(sideLen - 0.4, 0.82), glassMat);
    sideGlassL.rotation.y = -Math.PI / 2;
    sideGlassL.position.set(-w / 2 - 0.005, bodyBottomY + 1.44, sideOffsetZ);
    const sideGlassR = new THREE.Mesh(new THREE.PlaneGeometry(sideLen - 0.4, 0.82), glassMat);
    sideGlassR.rotation.y = Math.PI / 2;
    sideGlassR.position.set(w / 2 + 0.005, bodyBottomY + 1.44, sideOffsetZ);
    car.add(sideGlassL, sideGlassR);

    // Chamfered double-crown roof shell
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.22, sideLen + 0.14), roofMat);
    roof.position.set(0, bodyBottomY + bodyH + 0.08, sideOffsetZ);
    roof.castShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.14, sideLen - 0.3), roofMat);
    crown.position.set(0, bodyBottomY + bodyH + 0.24, sideOffsetZ);
    car.add(roof, crown);

    // Twin HVAC Pods & communication antennae
    [-l * 0.24, l * 0.24].forEach((hz) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.32, 2.85), hvacMat);
      pod.position.set(0, bodyBottomY + bodyH + 0.42, hz * 0.82 + sideOffsetZ * 0.2);
      pod.castShadow = true;
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 1.05), skirtMat);
      grille.position.set(0, bodyBottomY + bodyH + 0.59, hz * 0.82 + sideOffsetZ * 0.2);
      car.add(pod, grille);
    });
    if (isFront || isRear) {
      const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.36), darkMaskMat);
      antenna.position.set(0, bodyBottomY + bodyH + 0.48, 0);
      car.add(antenna);
    }

    buildInterior(car, sideLen, w, isJabodebek, interiorLights, seatMat, accentMat, poleMat, isFront || isRear);

    // Animated sliding doors
    const doorZList = isFront ? [2.1, -1.6, -5.3] : [-4.2, 0, 4.2];
    const doorPanelMat = new THREE.MeshPhysicalMaterial({
      color: isJabodebek ? 0xe2e8f0 : 0xf1f5f9,
      metalness: 0.35,
      roughness: 0.22,
      clearcoat: 0.8,
    });
    doorZList.forEach((dz) => {
      [-1, 1].forEach((side) => {
        const dLeft = new THREE.Group();
        const dRight = new THREE.Group();
        const leafGeo = new THREE.BoxGeometry(0.05, 1.9, 0.56);
        const lMesh = new THREE.Mesh(leafGeo, doorPanelMat);
        const rMesh = new THREE.Mesh(leafGeo, doorPanelMat);
        const sL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.54), accentMat);
        sL.position.y = -0.58;
        const sR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.54), accentMat);
        sR.position.y = -0.58;
        const wL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.78, 0.36), glassMat);
        wL.position.y = 0.28;
        const wR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.78, 0.36), glassMat);
        wR.position.y = 0.28;
        dLeft.add(lMesh, sL, wL);
        dRight.add(rMesh, sR, wR);
        dLeft.position.set(side * (w / 2 + 0.015), bodyBottomY + 1.0, dz - 0.29);
        dRight.position.set(side * (w / 2 + 0.015), bodyBottomY + 1.0, dz + 0.29);
        car.add(dLeft, dRight);
        doors.push({ left: dLeft, right: dRight, baseLeftZ: dz - 0.29, baseRightZ: dz + 0.29 });
      });
    });

    // Inter-car pleated bellows gangway
    if (!isRear) {
      const gangway = new THREE.Mesh(new THREE.BoxGeometry(w - 0.42, bodyH - 0.16, spec.gap + 0.16), bellowsMat);
      gangway.position.set(0, bodyBottomY + bodyH / 2 - 0.04, -l / 2 - spec.gap / 2);
      car.add(gangway);
    }

    // SCULPTED AUTHENTIC FRONT & REAR NOSE CONES
    if (isFront || isRear) {
      const dir = isFront ? 1 : -1;
      const noseGroup = new THREE.Group();
      noseGroup.position.set(0, 0, dir * (l / 2 - noseCut));
      if (isRear) noseGroup.rotation.y = Math.PI;

      const lightMatUse = isFront ? headlightsFront : headlightsRear;

      if (isJabodebek && inkaNoseGeo) {
        // Sculpted PT INKA aerodynamic nose shell (lower solid cap + panoramic upper black mask frame)
        const noseLowerShell = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.02, 0.88, 1.55),
          noseWhiteMat,
        );
        noseLowerShell.position.set(0, bodyBottomY + 0.44, 0.72);
        const noseTip = new THREE.Mesh(inkaNoseGeo, accentMat);
        noseTip.scale.set(0.99, 0.3, 0.94);
        noseTip.position.set(0, bodyBottomY - 0.14, 0.15);

        // Sleek chamfered black windshield mask cheeks
        [-1, 1].forEach((side) => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.62, 0.86), darkMaskMat);
          pillar.position.set(side * (w / 2 - 0.12), bodyBottomY + 1.6, 0.82);
          pillar.rotation.x = -0.38;
          const redBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.44, 0.24), accentMat);
          redBlade.position.set(side * (w / 2 - 0.03), bodyBottomY + 1.44, 1.18);
          redBlade.rotation.x = -0.38;
          noseGroup.add(pillar, redBlade);
        });

        const brow = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.44, 0.98), darkMaskMat);
        brow.position.set(0, bodyBottomY + 2.28, 0.38);
        const redBrow = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.48), accentMat);
        redBrow.position.set(0, bodyBottomY + 2.48, 0.26);

        // Swept LED headlights
        [-0.92, 0.92].forEach((lx) => {
          const house = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.2), darkMaskMat);
          house.position.set(lx, bodyBottomY + 0.66, 1.48);
          house.rotation.z = lx > 0 ? 0.22 : -0.22;
          const lens = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.09), lightMatUse);
          lens.position.set(lx, bodyBottomY + 0.66, 1.56);
          lens.rotation.z = lx > 0 ? 0.22 : -0.22;
          noseGroup.add(house, lens);
        });

        const windshield = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.42, 1.44), windshieldMat);
        windshield.position.set(0, bodyBottomY + 1.56, 1.1);
        windshield.rotation.x = -0.38;

        const led = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.26), destBoardMat);
        led.position.set(0, bodyBottomY + 2.26, 0.89);

        const coupler = createScharfenbergCoupler(darkMaskMat, steelMat);
        coupler.position.set(0, bodyBottomY - 0.22, 1.18);

        noseGroup.add(noseLowerShell, noseTip, brow, redBrow, windshield, led, coupler);
      } else if (hyundaiNoseGeo) {
        // Sculpted Hyundai Rotem boxy upright urban nose with Garuda diagonal wing motif
        const noseLower = new THREE.Mesh(new THREE.BoxGeometry(w, 0.96, 1.5), noseWhiteMat);
        noseLower.position.set(0, bodyBottomY + 0.48, 0.72);
        const noseBase = new THREE.Mesh(hyundaiNoseGeo, noseWhiteMat);
        noseBase.scale.set(0.99, 0.28, 0.92);
        noseBase.position.set(0, bodyBottomY - 0.12, 0.08);
        const frontApron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.46, 0.52), accentMat);
        frontApron.position.set(0, bodyBottomY + 0.32, 1.45);

        [-1, 1].forEach((side) => {
          // Garuda diagonal accent slashes
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.15, 0.14), accentMat);
          wing.position.set(side * 0.74, bodyBottomY + 0.72, 1.48);
          wing.rotation.z = side * -0.26;
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.56, 0.6), noseWhiteMat);
          pillar.position.set(side * (w / 2 - 0.14), bodyBottomY + 1.66, 0.95);
          pillar.rotation.x = -0.15;
          const mask = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.48, 0.64), darkMaskMat);
          mask.position.set(side * (w / 2 - 0.24), bodyBottomY + 1.66, 1.02);
          mask.rotation.x = -0.15;
          noseGroup.add(wing, pillar, mask);
        });

        const brow = new THREE.Mesh(new THREE.BoxGeometry(w, 0.48, 1.15), noseWhiteMat);
        brow.position.set(0, bodyBottomY + 2.36, 0.48);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.34, 0.22), darkMaskMat);
        visor.position.set(0, bodyBottomY + 2.26, 1.06);

        [-0.86, 0.86].forEach((lx) => {
          const house = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.18), darkMaskMat);
          house.position.set(lx, bodyBottomY + 0.62, 1.48);
          const lens = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.08), lightMatUse);
          lens.position.set(lx, bodyBottomY + 0.62, 1.56);
          noseGroup.add(house, lens);
        });

        const windshield = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.54, 1.36), windshieldMat);
        windshield.position.set(0, bodyBottomY + 1.58, 1.24);
        windshield.rotation.x = -0.15;

        const led = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.26), destBoardMat);
        led.position.set(0, bodyBottomY + 2.26, 1.18);

        const coupler = createScharfenbergCoupler(darkMaskMat, steelMat);
        coupler.position.set(0, bodyBottomY - 0.22, 1.15);

        noseGroup.add(noseLower, noseBase, frontApron, brow, visor, windshield, led, coupler);
      }

      // Interactive Cab Console on Lead Car
      if (isFront) {
        [-0.46, 0.46].forEach((wx, idx) => {
          const wg = idx === 0 ? wiperLeft : wiperRight;
          wg.position.set(wx, bodyBottomY + 0.98, isJabodebek ? 1.34 : 1.39);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.78, 0.03), darkMaskMat);
          arm.position.set(0, 0.39, 0.02);
          arm.rotation.x = isJabodebek ? -0.38 : -0.15;
          wg.add(arm);
          noseGroup.add(wg);
        });

        headlightSpotLeft.position.set(-0.9, bodyBottomY + 0.68, 1.65);
        headlightSpotLeft.target.position.set(-1.5, -1.6, 62);
        headlightSpotRight.position.set(0.9, bodyBottomY + 0.68, 1.65);
        headlightSpotRight.target.position.set(1.5, -1.6, 62);
        noseGroup.add(headlightSpotLeft, headlightSpotLeft.target, headlightSpotRight, headlightSpotRight.target);

        const deskGroup = new THREE.Group();
        deskGroup.position.set(0, bodyBottomY + 0.86, 0.42);
        const deskTop = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.38, 0.14, 0.74),
          new THREE.MeshStandardMaterial({ color: isJabodebek ? 0x1b2230 : 0x262f3e, roughness: 0.42, metalness: 0.25 }),
        );
        deskTop.position.set(0, 0.06, 0);
        const deskBase = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.48, 0.66, 0.56),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 }),
        );
        deskBase.position.set(0, -0.32, 0.04);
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

        if (!isJabodebek) {
          const partition = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.3, 2.18, 0.1),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }),
          );
          partition.position.set(0, bodyBottomY + 1.15, -1.2);
          noseGroup.add(partition);
        }

        cabLight.position.set(0, bodyBottomY + 2.05, 0.25);
        noseGroup.add(cabLight, deskGroup);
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
    cabLight,
    interiorLights,
    leverPivot,
    eBrakeButton,
    driverHand,
    wiperLeft,
    wiperRight,
    cabScreenCanvas,
    cabScreenCtx,
    cabScreenTex,
    destBoardMat,
    interactiveMeshes,
    updateCabScreen,
    setDestination,
    dispose: () => {
      cabScreenTex.dispose();
      destBoardMat.map?.dispose();
      inkaNoseGeo?.dispose();
      hyundaiNoseGeo?.dispose();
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
