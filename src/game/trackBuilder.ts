import * as THREE from 'three';
import { RouteDef, SignalAspect } from './types';
import { ProceduralTexturePack } from './textures';

export interface SignalLightRef {
  s: number;
  side: 'A' | 'B';
  greenMat: THREE.MeshBasicMaterial;
  yellowMat: THREE.MeshBasicMaterial;
  redMat: THREE.MeshBasicMaterial;
}

export interface SwitchZoneRef {
  id: string;
  label: string;
  stationIndex: number;
  startS: number;
  endS: number;
  length: number;
  /** 'start' means crossover sits on +s side of terminus[0]; 'end' means -s side of terminus[last] */
  terminusSide: 'start' | 'end';
  position: 'normal' | 'reversed';
  bladeMeshes: THREE.Object3D[];
  indicatorMats: THREE.MeshBasicMaterial[];
}

export interface ActiveCrossoverTraversal {
  zoneIndex: number;
  fromTrack: 'A' | 'B';
  toTrack: 'A' | 'B';
  /** +1 if crossing from startS -> endS, -1 if crossing from endS -> startS */
  crossDir: 1 | -1;
}

export interface BuiltTrack {
  group: THREE.Group;
  centerCurve: THREE.CatmullRomCurve3;
  totalLength: number;
  stationDistances: number[];
  bufferMinS: number;
  bufferMaxS: number;
  switchZones: SwitchZoneRef[];
  getPointAndFrame: (
    s: number,
    trackLine: 'A' | 'B',
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => void;
  getPointAndFrameWithSwitch: (
    s: number,
    baseTrackLine: 'A' | 'B',
    traversal: ActiveCrossoverTraversal | null,
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => void;
  setSwitchPosition: (zoneIndex: number, position: 'normal' | 'reversed') => void;
  getNearestSwitchZone: (s: number, maxDist?: number) => { zone: SwitchZoneRef; index: number; inside: boolean } | null;
  getSpeedLimitAt: (s: number, switchActive?: boolean) => number;
  getGradientAt: (s: number) => number;
  signals: SignalLightRef[];
  updateSignals: (
    trainS: number,
    direction: 'forward' | 'reverse',
    trackLine?: 'A' | 'B',
    aiS?: number,
    aiTrackLine?: 'A' | 'B',
    aiDirection?: 'forward' | 'reverse',
  ) => SignalAspect;
  dispose: () => void;
}

export const TRACK_OFFSET = 2.6; // 5.2m center-to-center track spacing (2.45m safe gap between wide trains!)
export const STATION_ZONE_HALF_LEN = 62; // Matches 114m curved station platforms + margin
export const SWITCH_ZONE_LENGTH = 48; // Smooth 48m S-curve double crossover (safe @ 25 km/h)
export const SWITCH_SPEED_LIMIT_KMH = 25;

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function smoothstepDeriv(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  return 6 * t * (1 - t);
}

/** Tapered precast T-shaped pier cap silhouette matching LRT Jabodebek real viaducts */
function createTaperedPierCapGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.8, -1.5);
  s.lineTo(1.8, -1.5);
  s.lineTo(4.75, -0.15);
  s.lineTo(4.75, 0.35);
  s.lineTo(-4.75, 0.35);
  s.lineTo(-4.75, -0.15);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 2.5,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -1.25);
  geo.computeVertexNormals();
  return geo;
}

export function buildRouteTrack(route: RouteDef, textures: ProceduralTexturePack): BuiltTrack {
  const group = new THREE.Group();

  // Build spline control points with extended straight overrun tails (88m each end)
  const controlPoints: THREE.Vector3[] = [];
  const rawPts: THREE.Vector3[] = route.stations.map((st) => new THREE.Vector3(st.x, st.y, st.z));
  const startDir = new THREE.Vector3().subVectors(rawPts[1], rawPts[0]);
  startDir.y = 0;
  startDir.normalize();
  const endDir = new THREE.Vector3().subVectors(rawPts[rawPts.length - 1], rawPts[rawPts.length - 2]);
  endDir.y = 0;
  endDir.normalize();

  controlPoints.push(rawPts[0].clone().addScaledVector(startDir, -88));
  controlPoints.push(rawPts[0].clone().addScaledVector(startDir, -40));

  route.stations.forEach((st, idx) => {
    controlPoints.push(new THREE.Vector3(st.x, st.y, st.z));
    const offsets = route.curveOffsets.filter((o) => o.afterIndex === idx);
    offsets.forEach((o) => {
      if (idx < route.stations.length - 1) {
        const next = route.stations[idx + 1];
        controlPoints.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(st.x, next.x, o.t) + o.dx,
            THREE.MathUtils.lerp(st.y, next.y, o.t) + o.dy,
            THREE.MathUtils.lerp(st.z, next.z, o.t) + o.dz,
          ),
        );
      }
    });
  });

  const lastPt = rawPts[rawPts.length - 1];
  controlPoints.push(lastPt.clone().addScaledVector(endDir, 40));
  controlPoints.push(lastPt.clone().addScaledVector(endDir, 88));

  // Centripetal Catmull-Rom prevents loops, cusps, and pinching on uneven station spacings
  const centerCurve = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', 0.5);
  const totalLength = centerCurve.getLength();

  // Compute exact arc-length positions for each station with high precision across extended corridors
  const samples = 7200;
  const sampledPts = centerCurve.getSpacedPoints(samples);
  const stationDistances: number[] = route.stations.map((st) => {
    const target = new THREE.Vector3(st.x, st.y, st.z);
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i <= samples; i++) {
      const d = sampledPts[i].distanceToSquared(target);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return (bestIdx / samples) * totalLength;
  });

  const bufferMinS = 14;
  const bufferMaxS = totalLength - 14;

  const isInsideStation = (s: number): boolean => {
    for (const sd of stationDistances) {
      if (Math.abs(s - sd) < STATION_ZONE_HALF_LEN) return true;
    }
    return false;
  };

  // PBR Materials with polygonOffset to eliminate coplanar Z-fighting across long elevated corridors!
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.06,
    roughness: 0.84,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x767f89,
    roughness: 0.9,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const barrierMat = new THREE.MeshStandardMaterial({
    map: textures.noiseBarrierMap,
    roughness: 0.72,
    metalness: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xb0bcc8,
    metalness: 0.9,
    roughness: 0.24,
  });
  const switchBladeMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.94,
    roughness: 0.2,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x5c6672,
    roughness: 0.86,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const thirdRailCoverMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.5,
    metalness: 0.1,
  });

  // Dense 4m chords with generous butt overlaps => seamless gap-free viaducts & curved rails
  const segLen = 4;
  const segCount = Math.ceil(totalLength / segLen);
  const up = new THREE.Vector3(0, 1, 0);

  const deckBaseGeo = new THREE.BoxGeometry(9.6, 0.92, segLen + 0.18);
  const deckBaseInst = new THREE.InstancedMesh(deckBaseGeo, concreteMat, segCount);
  deckBaseInst.receiveShadow = true;

  const centerWalkGeo = new THREE.BoxGeometry(1.05, 0.34, segLen + 0.16);
  const centerWalkInst = new THREE.InstancedMesh(centerWalkGeo, darkConcreteMat, segCount);

  const uWingGeo = new THREE.BoxGeometry(0.46, 1.32, segLen + 0.18);
  const uWingInst = new THREE.InstancedMesh(uWingGeo, concreteMat, segCount * 2);

  const barrierGeo = new THREE.BoxGeometry(0.22, 1.38, segLen + 0.16);
  const barrierInst = new THREE.InstancedMesh(barrierGeo, barrierMat, segCount * 2);

  // Expansion joint dark seam markers seated cleanly below railbed without fighting top deck slab
  const jointCount = Math.floor(totalLength / 30);
  const jointGeo = new THREE.BoxGeometry(9.78, 0.86, 0.18);
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.92 });
  const jointInst = new THREE.InstancedMesh(jointGeo, jointMat, jointCount);

  // Steel rails & 750V DC third rail shrouds with continuous flush overlap (zero gaps on curves!)
  const railGeo = new THREE.BoxGeometry(0.11, 0.18, segLen + 0.14);
  const railInst = new THREE.InstancedMesh(railGeo, railMat, segCount * 4);
  const thirdRailGeo = new THREE.BoxGeometry(0.16, 0.2, segLen + 0.14);
  const thirdRailInst = new THREE.InstancedMesh(thirdRailGeo, thirdRailCoverMat, segCount * 2);

  // Concrete piers spaced every 30m
  const pierSpacing = 30;
  const pierCount = Math.ceil(totalLength / pierSpacing) + 1;
  const pierGeo = new THREE.CylinderGeometry(1.1, 1.38, 1, 12);
  const pierInst = new THREE.InstancedMesh(pierGeo, darkConcreteMat, pierCount);
  pierInst.receiveShadow = true;
  const pierCapGeo = createTaperedPierCapGeometry();
  const pierCapInst = new THREE.InstancedMesh(pierCapGeo, concreteMat, pierCount);

  // Concrete sleepers spaced every 2.2m
  const sleeperSpacing = 2.2;
  const sleeperCount = Math.floor(totalLength / sleeperSpacing);
  const sleeperGeo = new THREE.BoxGeometry(2.35, 0.12, 0.36);
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount * 2);

  // Compute real double-crossover switch zones outside BOTH termini (e.g. Pegangsaan Dua +64..+112m)
  const switchZoneSpecs: Array<{
    id: string;
    label: string;
    stationIndex: number;
    startS: number;
    endS: number;
    terminusSide: 'start' | 'end';
  }> = [];
  const startSw = stationDistances[0] + 64;
  if (startSw + SWITCH_ZONE_LENGTH < stationDistances[1] - STATION_ZONE_HALF_LEN - 12) {
    switchZoneSpecs.push({
      id: `${route.stations[0].id}_wesel`,
      label: `Wesel ${route.stations[0].shortName}`,
      stationIndex: 0,
      startS: startSw,
      endS: startSw + SWITCH_ZONE_LENGTH,
      terminusSide: 'start',
    });
  }
  const lastIdx = route.stations.length - 1;
  const endSw = stationDistances[lastIdx] - 64 - SWITCH_ZONE_LENGTH;
  if (endSw > stationDistances[lastIdx - 1] + STATION_ZONE_HALF_LEN + 12) {
    switchZoneSpecs.push({
      id: `${route.stations[lastIdx].id}_wesel`,
      label: `Wesel ${route.stations[lastIdx].shortName}`,
      stationIndex: lastIdx,
      startS: endSw,
      endS: endSw + SWITCH_ZONE_LENGTH,
      terminusSide: 'end',
    });
  }

  const isInsideSwitch = (s: number): boolean => {
    for (const sw of switchZoneSpecs) {
      if (s >= sw.startS - 1 && s <= sw.endS + 1) return true;
    }
    return false;
  };

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  const target = new THREE.Vector3();

  for (let i = 0; i < segCount; i++) {
    const sMid = Math.min(totalLength - 0.1, (i + 0.5) * segLen);
    const u = sMid / totalLength;
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    right.crossVectors(tan, up).normalize();
    const inStation = isInsideStation(sMid);
    const inSwitch = isInsideSwitch(sMid);
    const alt = i % 2 === 0 ? 0 : -0.012; // Break coplanar depth overlap on adjacent deck slabs
    const altRail = 0; // Keep running railheads 100% flush along entire corridor

    // U-girder lower slab
    dummy.position.set(pos.x, pos.y - 0.46 + alt, pos.z);
    target.copy(dummy.position).add(tan);
    dummy.lookAt(target);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    deckBaseInst.setMatrixAt(i, dummy.matrix);

    // Central cable trough & emergency walkway (suppressed inside switch crossover apron so rails stay crisp & clear!)
    if (inSwitch) {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      centerWalkInst.setMatrixAt(i, dummy.matrix);
    } else {
      dummy.position.set(pos.x, pos.y + 0.13 + alt * 0.5, pos.z);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      centerWalkInst.setMatrixAt(i, dummy.matrix);
    }

    // Outer U-girder side webs + acoustic barriers (HIDDEN inside station zones!)
    [-1, 1].forEach((side, idx) => {
      if (inStation) {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        uWingInst.setMatrixAt(i * 2 + idx, dummy.matrix);
        barrierInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      } else {
        dummy.position.set(pos.x + right.x * side * 4.66, pos.y + 0.12 + alt, pos.z + right.z * side * 4.66);
        target.copy(dummy.position).add(tan);
        dummy.lookAt(target);
        dummy.rotateZ(side * -0.18);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        uWingInst.setMatrixAt(i * 2 + idx, dummy.matrix);

        dummy.position.set(pos.x + right.x * side * 4.86, pos.y + 1.06 + alt, pos.z + right.z * side * 4.86);
        target.copy(dummy.position).add(tan);
        dummy.lookAt(target);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        barrierInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      }
    });

    // Twin standard gauge steel rails (1.435m => ±0.7175m)
    [-TRACK_OFFSET - 0.72, -TRACK_OFFSET + 0.72, TRACK_OFFSET - 0.72, TRACK_OFFSET + 0.72].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, pos.y + 0.145 + altRail, pos.z + right.z * off);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railInst.setMatrixAt(i * 4 + idx, dummy.matrix);
    });

    // 750V DC third rail shroud (gapped cleanly at switch frog crossovers to avoid clipping crossing trains!)
    [-1, 1].forEach((side, idx) => {
      if (inSwitch) {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        thirdRailInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      } else {
        const thirdOff = inStation ? side * 0.92 : side * (TRACK_OFFSET + 1.15);
        dummy.position.set(pos.x + right.x * thirdOff, pos.y + 0.24 + altRail, pos.z + right.z * thirdOff);
        target.copy(dummy.position).add(tan);
        dummy.lookAt(target);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        thirdRailInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      }
    });
  }

  for (let j = 0; j < jointCount; j++) {
    const s = Math.min(totalLength - 0.5, (j + 1) * 30);
    centerCurve.getPointAt(s / totalLength, pos);
    centerCurve.getTangentAt(s / totalLength, tan).normalize();
    dummy.position.set(pos.x, pos.y - 0.50, pos.z);
    target.copy(dummy.position).add(tan);
    dummy.lookAt(target);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    jointInst.setMatrixAt(j, dummy.matrix);
  }

  // Piers & tapered T-pier caps grounded flush at y = 0
  for (let i = 0; i < pierCount; i++) {
    const s = Math.min(totalLength - 0.5, i * pierSpacing + 8);
    centerCurve.getPointAt(s / totalLength, pos);
    centerCurve.getTangentAt(s / totalLength, tan).normalize();
    const h = Math.max(2, pos.y - 1.9);
    dummy.position.set(pos.x, h / 2, pos.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    pierInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pos.x, pos.y - 1.24, pos.z);
    target.copy(dummy.position).add(tan);
    dummy.lookAt(target);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pierCapInst.setMatrixAt(i, dummy.matrix);
  }

  // Dense concrete sleepers
  for (let i = 0; i < sleeperCount; i++) {
    const s = Math.min(totalLength - 0.5, i * sleeperSpacing + 1);
    centerCurve.getPointAt(s / totalLength, pos);
    centerCurve.getTangentAt(s / totalLength, tan).normalize();
    right.crossVectors(tan, up).normalize();
    if (isInsideSwitch(s)) {
      // Wide shared timber/concrete crossover ties spanning both tracks seamlessly
      dummy.position.set(pos.x, pos.y + 0.035, pos.z);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.scale.set(3.25, 1, 1.15);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(i * 2, dummy.matrix);
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    } else {
      [-TRACK_OFFSET, TRACK_OFFSET].forEach((off, idx) => {
        dummy.position.set(pos.x + right.x * off, pos.y + 0.04, pos.z + right.z * off);
        target.copy(dummy.position).add(tan);
        dummy.lookAt(target);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sleeperInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      });
    }
  }

  [deckBaseInst, centerWalkInst, uWingInst, barrierInst, jointInst, railInst, thirdRailInst, pierInst, pierCapInst, sleeperInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  });

  // Buffer stops placed safely OUTSIDE terminus stations
  const addBufferStop = (sPos: number) => {
    const u = THREE.MathUtils.clamp(sPos / totalLength, 0.002, 0.998);
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    const stopGroup = new THREE.Group();
    stopGroup.position.copy(pos);
    stopGroup.lookAt(pos.clone().add(tan));
    const stopMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    [-TRACK_OFFSET, TRACK_OFFSET].forEach((ox) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 0.9), stopMat);
      frame.position.set(ox, 0.85, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.24, 0.96), yellowMat);
      bar.position.set(ox, 1.15, 0);
      stopGroup.add(frame, bar);
    });
    group.add(stopGroup);
  };
  addBufferStop(bufferMinS);
  addBufferStop(bufferMaxS);

  // Build TRUE 3D S-Curve Double-Crossover Railway Switches (Wesel) with Animated Point Blades & Aspect Lamps!
  const switchZones: SwitchZoneRef[] = [];
  const swMastMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.4 });
  const swBoxMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.25 });

  switchZoneSpecs.forEach((spec) => {
    const swGroup = new THREE.Group();
    const bladeMeshes: THREE.Object3D[] = [];
    const indicatorMats: THREE.MeshBasicMaterial[] = [];

    // Two exact S-curve turnout routes: A -> B and B -> A
    ([
      { from: TRACK_OFFSET, to: -TRACK_OFFSET },
      { from: -TRACK_OFFSET, to: TRACK_OFFSET },
    ] as const).forEach(({ from, to }) => {
      [-0.72, 0.72].forEach((gaugeOff) => {
        const pts: THREE.Vector3[] = [];
        const steps = 22;
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const sCur = spec.startS + t * SWITCH_ZONE_LENGTH;
          const uCur = THREE.MathUtils.clamp(sCur / totalLength, 0.001, 0.999);
          centerCurve.getPointAt(uCur, pos);
          centerCurve.getTangentAt(uCur, tan).normalize();
          right.crossVectors(tan, up).normalize();
          const lat = THREE.MathUtils.lerp(from, to, smoothstep01(t)) + gaugeOff;
          pts.push(new THREE.Vector3(pos.x + right.x * lat, pos.y + 0.148, pos.z + right.z * lat));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const railTube = new THREE.TubeGeometry(curve, 24, 0.06, 6, false);
        const railMesh = new THREE.Mesh(railTube, railMat);
        swGroup.add(railMesh);
      });
    });

    // Animated switch point blades (4 blades, 2 at each end of the crossover!) + yellow point motor boxes
    [spec.startS + 1.5, spec.endS - 1.5].forEach((bladeS, endIdx) => {
      const uB = THREE.MathUtils.clamp(bladeS / totalLength, 0.001, 0.999);
      centerCurve.getPointAt(uB, pos);
      centerCurve.getTangentAt(uB, tan).normalize();
      right.crossVectors(tan, up).normalize();
      const dirSign = endIdx === 0 ? 1 : -1;

      [-TRACK_OFFSET, TRACK_OFFSET].forEach((laneOff, laneIdx) => {
        const bladePivot = new THREE.Group();
        bladePivot.position.set(pos.x + right.x * laneOff, pos.y + 0.165, pos.z + right.z * laneOff);
        bladePivot.lookAt(bladePivot.position.clone().addScaledVector(tan, dirSign));
        bladePivot.userData.baseRotY = bladePivot.rotation.y;
        bladePivot.userData.swingSign = laneIdx === 0 ? -dirSign : dirSign;
        const bladeBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 3.8), switchBladeMat);
        bladeBar.position.set(0, 0, 1.9);
        bladePivot.add(bladeBar);
        swGroup.add(bladePivot);
        bladeMeshes.push(bladePivot);
      });

      // Point machine electric motor housing beside outer track edge
      const motor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, 0.85), swBoxMat);
      motor.position.set(pos.x + right.x * 4.15, pos.y + 0.22, pos.z + right.z * 4.15);
      motor.lookAt(motor.position.clone().add(tan));
      swGroup.add(motor);
    });

    // Dual trackside Switch Aspect Indicator Lamps (Green = Lurus, Amber/Yellow = Belok Wesel)
    [spec.startS - 3, spec.endS + 3].forEach((sigS, idx) => {
      const uL = THREE.MathUtils.clamp(sigS / totalLength, 0.001, 0.999);
      centerCurve.getPointAt(uL, pos);
      centerCurve.getTangentAt(uL, tan).normalize();
      right.crossVectors(tan, up).normalize();
      const sideX = idx === 0 ? 4.45 : -4.45;
      const g = new THREE.Group();
      g.position.set(pos.x + right.x * sideX, pos.y + 0.1, pos.z + right.z * sideX);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 2.35, 8), swMastMat);
      pole.position.y = 1.18;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.26), swMastMat);
      head.position.y = 2.4;
      const indMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const bulb1 = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), indMat);
      bulb1.position.set(0, 2.4, 0.14);
      const bulb2 = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), indMat);
      bulb2.position.set(0, 2.4, -0.14);
      bulb2.rotation.y = Math.PI;
      head.add(bulb1, bulb2);
      g.lookAt(g.position.clone().add(tan));
      g.add(pole, head);
      swGroup.add(g);
      indicatorMats.push(indMat);
    });

    group.add(swGroup);
    switchZones.push({
      id: spec.id,
      label: spec.label,
      stationIndex: spec.stationIndex,
      startS: spec.startS,
      endS: spec.endS,
      length: SWITCH_ZONE_LENGTH,
      terminusSide: spec.terminusSide,
      position: 'normal',
      bladeMeshes,
      indicatorMats,
    });
  });

  const setSwitchPosition = (zoneIndex: number, position: 'normal' | 'reversed') => {
    const sw = switchZones[zoneIndex];
    if (!sw) return;
    sw.position = position;
    const isRev = position === 'reversed';
    sw.indicatorMats.forEach((m) => m.color.setHex(isRev ? 0xf59e0b : 0x22c55e));
    sw.bladeMeshes.forEach((blade) => {
      const base = Number(blade.userData.baseRotY || 0);
      const sgn = Number(blade.userData.swingSign || 1);
      blade.rotation.y = base + (isRev ? sgn * 0.16 : 0);
    });
  };

  const getNearestSwitchZone = (
    s: number,
    maxDist = 140,
  ): { zone: SwitchZoneRef; index: number; inside: boolean } | null => {
    let bestIdx = -1;
    let bestDist = Infinity;
    let bestInside = false;
    for (let i = 0; i < switchZones.length; i++) {
      const z = switchZones[i];
      const inside = s >= z.startS && s <= z.endS;
      const dist = inside ? 0 : Math.min(Math.abs(s - z.startS), Math.abs(s - z.endS));
      if (dist <= maxDist && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
        bestInside = inside;
      }
    }
    if (bestIdx < 0) return null;
    return { zone: switchZones[bestIdx], index: bestIdx, inside: bestInside };
  };

  // Dual-direction Block Signal Masts placed outside station & switch zones
  const signals: SignalLightRef[] = [];
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.45 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const mastGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8);
  const housingGeo = new THREE.BoxGeometry(0.42, 1.12, 0.34);
  const bulbGeo = new THREE.CircleGeometry(0.12, 12);

  for (let s = 180; s < totalLength - 180; s += 260) {
    if (isInsideStation(s) || isInsideSwitch(s)) continue;
    const u = s / totalLength;
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    right.crossVectors(tan, up).normalize();

    (['A', 'B'] as const).forEach((side) => {
      const signX = side === 'A' ? 1 : -1;
      const sigGroup = new THREE.Group();
      sigGroup.position.set(pos.x + right.x * signX * 4.68, pos.y + 0.3, pos.z + right.z * signX * 4.68);
      sigGroup.lookAt(
        side === 'A'
          ? sigGroup.position.clone().sub(tan)
          : sigGroup.position.clone().add(tan),
      );

      const mast = new THREE.Mesh(mastGeo, mastMat);
      mast.position.y = 2.1;
      const housing = new THREE.Mesh(housingGeo, housingMat);
      housing.position.y = 3.85;

      const redMat = new THREE.MeshBasicMaterial({ color: 0x2a0808 });
      const yellowMat = new THREE.MeshBasicMaterial({ color: 0x2b2005 });
      const greenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

      const rBulb = new THREE.Mesh(bulbGeo, redMat);
      rBulb.position.set(0, 4.18, 0.18);
      const yBulb = new THREE.Mesh(bulbGeo, yellowMat);
      yBulb.position.set(0, 3.85, 0.18);
      const gBulb = new THREE.Mesh(bulbGeo, greenMat);
      gBulb.position.set(0, 3.52, 0.18);

      // Rear-facing repeater aspect bulbs so bidirectional operations always see signal aspects clearly
      const rBulbB = new THREE.Mesh(bulbGeo, redMat);
      rBulbB.position.set(0, 4.18, -0.18);
      rBulbB.rotation.y = Math.PI;
      const yBulbB = new THREE.Mesh(bulbGeo, yellowMat);
      yBulbB.position.set(0, 3.85, -0.18);
      yBulbB.rotation.y = Math.PI;
      const gBulbB = new THREE.Mesh(bulbGeo, greenMat);
      gBulbB.position.set(0, 3.52, -0.18);
      gBulbB.rotation.y = Math.PI;

      sigGroup.add(mast, housing, rBulb, yBulb, gBulb, rBulbB, yBulbB, gBulbB);
      group.add(sigGroup);
      signals.push({ s, side, greenMat, yellowMat, redMat });
    });
  }

  const getPointAndFrame = (
    s: number,
    trackLine: 'A' | 'B',
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => {
    const clampedS = THREE.MathUtils.clamp(s, 0.5, totalLength - 0.5);
    const u = clampedS / totalLength;
    centerCurve.getPointAt(u, outPos);
    centerCurve.getTangentAt(u, outTangent).normalize();
    outRight.crossVectors(outTangent, up).normalize();
    const laneOffset = trackLine === 'A' ? TRACK_OFFSET : -TRACK_OFFSET;
    outPos.x += outRight.x * laneOffset;
    outPos.z += outRight.z * laneOffset;
    outPos.y += 0.22;
  };

  /**
   * Computes exact rail position & C1-smooth tangent across an active double-crossover S-curve wesel.
   * Guarantees zero teleporting, zero lateral clipping, and authentic per-car snaking over switch blades!
   */
  const getPointAndFrameWithSwitch = (
    s: number,
    baseTrackLine: 'A' | 'B',
    traversal: ActiveCrossoverTraversal | null,
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => {
    if (!traversal) {
      getPointAndFrame(s, baseTrackLine, outPos, outTangent, outRight);
      return;
    }
    const sw = switchZones[traversal.zoneIndex];
    if (!sw) {
      getPointAndFrame(s, baseTrackLine, outPos, outTangent, outRight);
      return;
    }
    const clampedS = THREE.MathUtils.clamp(s, 0.5, totalLength - 0.5);
    const u = clampedS / totalLength;
    centerCurve.getPointAt(u, outPos);
    centerCurve.getTangentAt(u, outTangent).normalize();
    outRight.crossVectors(outTangent, up).normalize();

    const fromOff = traversal.fromTrack === 'A' ? TRACK_OFFSET : -TRACK_OFFSET;
    const toOff = traversal.toTrack === 'A' ? TRACK_OFFSET : -TRACK_OFFSET;
    const rawT = (clampedS - sw.startS) / sw.length;
    const prog = traversal.crossDir === 1 ? rawT : 1 - rawT;

    let laneOff = fromOff;
    let dLatDs = 0;
    if (prog <= 0) {
      laneOff = fromOff;
    } else if (prog >= 1) {
      laneOff = toOff;
    } else {
      const alpha = smoothstep01(prog);
      laneOff = THREE.MathUtils.lerp(fromOff, toOff, alpha);
      const dProgDs = traversal.crossDir / sw.length;
      dLatDs = (toOff - fromOff) * smoothstepDeriv(prog) * dProgDs;
    }

    outPos.x += outRight.x * laneOff;
    outPos.z += outRight.z * laneOff;
    outPos.y += 0.22;

    if (Math.abs(dLatDs) > 1e-5) {
      outTangent.x += outRight.x * dLatDs;
      outTangent.z += outRight.z * dLatDs;
      outTangent.normalize();
      outRight.crossVectors(outTangent, up).normalize();
    }
  };

  const _tan0 = new THREE.Vector3();
  const _tan1 = new THREE.Vector3();

  const getSpeedLimitAt = (s: number, switchActive = false): number => {
    let idx = 0;
    for (let i = 0; i < stationDistances.length - 1; i++) {
      if (s >= stationDistances[i]) idx = i;
    }
    const st = route.stations[idx];
    const next = route.stations[Math.min(route.stations.length - 1, idx + 1)];
    let limit = Math.min(st.segmentSpeedLimit, next.segmentSpeedLimit);

    // Sample curvature using constant world meters (±14m)
    const du = Math.min(0.02, 14 / Math.max(100, totalLength));
    const u = THREE.MathUtils.clamp(s / totalLength, du, 1 - du);
    centerCurve.getTangentAt(u - du, _tan0);
    centerCurve.getTangentAt(u + du, _tan1);
    const turnAngle = _tan0.angleTo(_tan1);
    if (turnAngle > 0.24) limit = Math.min(limit, 44);
    else if (turnAngle > 0.14) limit = Math.min(limit, 56);

    for (const sd of stationDistances) {
      if (Math.abs(s - sd) < 62) limit = Math.min(limit, 40);
    }
    if (switchActive || switchZones.some((z) => z.position === 'reversed' && s >= z.startS - 18 && s <= z.endS + 18)) {
      limit = Math.min(limit, SWITCH_SPEED_LIMIT_KMH);
    }
    return Math.round(limit);
  };

  const getGradientAt = (s: number): number => {
    const u = THREE.MathUtils.clamp(s / totalLength, 0.005, 0.995);
    centerCurve.getTangentAt(u, _tan0);
    return _tan0.y * 100;
  };

  const updateSignals = (
    trainS: number,
    direction: 'forward' | 'reverse',
    trackLine: 'A' | 'B' = 'A',
    aiS?: number,
    aiTrackLine?: 'A' | 'B',
    aiDirection?: 'forward' | 'reverse',
  ): SignalAspect => {
    let aheadAspect: SignalAspect = 'green';
    let minAhead = Infinity;
    const endStartS = stationDistances[0];
    const endLastS = stationDistances[stationDistances.length - 1];

    for (const sig of signals) {
      const isPlayerSide = sig.side === trackLine;
      const isAiSide = aiTrackLine === sig.side && aiS !== undefined;
      const occS = isPlayerSide ? trainS : isAiSide ? aiS : undefined;
      const occDir: 'forward' | 'reverse' = isPlayerSide
        ? direction
        : isAiSide
          ? aiDirection ?? (direction === 'forward' ? 'reverse' : 'forward')
          : sig.side === 'A'
            ? 'forward'
            : 'reverse';
      let aspect: SignalAspect = 'green';

      if (occS !== undefined) {
        const forwardSign = occDir === 'forward' ? 1 : -1;
        const distFromOcc = (sig.s - occS) * forwardSign;
        if (distFromOcc < 0 && distFromOcc > -135) {
          aspect = 'red';
        } else if (distFromOcc > 0 && distFromOcc < 245) {
          aspect = 'yellow';
        }
      }

      // Buffer stop protection near route ends
      if (aspect !== 'red') {
        if (sig.side === 'A' && sig.s > bufferMaxS - 130) aspect = 'red';
        else if (sig.side === 'B' && sig.s < bufferMinS + 130) aspect = 'red';
      }

      // Reversed wesel crossover protection (turnout diverging caution / interlock)
      for (const sw of switchZones) {
        if (sw.position === 'reversed') {
          const swMid = (sw.startS + sw.endS) * 0.5;
          const distToSw = Math.abs(sig.s - swMid);
          if (distToSw < 95) aspect = 'red';
          else if (distToSw < 175 && aspect === 'green') aspect = 'yellow';
        }
      }

      // Terminus approach caution
      if (aspect === 'green') {
        const nearStartTerm = sig.side === 'B' && Math.abs(sig.s - endStartS) < 180;
        const nearEndTerm = sig.side === 'A' && Math.abs(sig.s - endLastS) < 180;
        if (nearStartTerm || nearEndTerm) aspect = 'yellow';
      }

      sig.redMat.color.setHex(aspect === 'red' ? 0xef4444 : 0x2a0808);
      sig.yellowMat.color.setHex(aspect === 'yellow' ? 0xf59e0b : 0x2b2005);
      sig.greenMat.color.setHex(aspect === 'green' ? 0x22c55e : 0x062614);

      if (sig.side === trackLine) {
        const dist = direction === 'forward' ? sig.s - trainS : trainS - sig.s;
        if (dist > 0 && dist < minAhead) {
          minAhead = dist;
          aheadAspect = aspect;
        }
      }
    }
    return aheadAspect;
  };

  return {
    group,
    centerCurve,
    totalLength,
    stationDistances,
    bufferMinS,
    bufferMaxS,
    switchZones,
    getPointAndFrame,
    getPointAndFrameWithSwitch,
    setSwitchPosition,
    getNearestSwitchZone,
    getSpeedLimitAt,
    getGradientAt,
    signals,
    updateSignals,
    dispose: () => {
      pierCapGeo.dispose();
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
