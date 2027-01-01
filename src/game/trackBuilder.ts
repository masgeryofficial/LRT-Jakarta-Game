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

export interface BuiltTrack {
  group: THREE.Group;
  centerCurve: THREE.CatmullRomCurve3;
  totalLength: number;
  stationDistances: number[];
  bufferMinS: number;
  bufferMaxS: number;
  getPointAndFrame: (
    s: number,
    trackLine: 'A' | 'B',
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => void;
  getSpeedLimitAt: (s: number) => number;
  getGradientAt: (s: number) => number;
  signals: SignalLightRef[];
  updateSignals: (
    trainS: number,
    direction: 'forward' | 'reverse',
    trackLine?: 'A' | 'B',
    aiS?: number,
    aiTrackLine?: 'A' | 'B',
  ) => SignalAspect;
  dispose: () => void;
}

export const TRACK_OFFSET = 2.6; // 5.2m center-to-center track spacing (2.45m safe gap between wide trains!)
export const STATION_ZONE_HALF_LEN = 62; // Matches 114m curved station platforms + 10m segment margin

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

  // Build spline control points with extended straight overrun tails (88m each end!)
  // so a 6-car 100.8m train NEVER hangs off the spline or clips terminus buffer stops!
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

  // Centripetal Catmull-Rom prevents loops, cusps, and pinching on uneven station spacings!
  const centerCurve = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', 0.5);
  const totalLength = centerCurve.getLength();

  // Compute exact arc-length positions for each station with high precision
  const samples = 3600;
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

  // Safe buffer stop positions far outside terminus station centers!
  const bufferMinS = 14;
  const bufferMaxS = totalLength - 14;

  const isInsideStation = (s: number): boolean => {
    for (const sd of stationDistances) {
      if (Math.abs(s - sd) < STATION_ZONE_HALF_LEN) return true;
    }
    return false;
  };

  // PBR Materials
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    roughness: 0.84,
    metalness: 0.05,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x767f89,
    roughness: 0.9,
    metalness: 0.04,
  });
  const barrierMat = new THREE.MeshStandardMaterial({
    map: textures.noiseBarrierMap,
    roughness: 0.72,
    metalness: 0.25,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xb0bcc8,
    metalness: 0.92,
    roughness: 0.22,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x5c6672,
    roughness: 0.86,
    metalness: 0.06,
  });
  const thirdRailCoverMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.5,
    metalness: 0.1,
  });

  // 6m chords with 0.42m overlap keep inner/outer curved rails & viaduct deck silky smooth without gaps or kinks!
  const segLen = 6;
  const segCount = Math.ceil(totalLength / segLen);
  const up = new THREE.Vector3(0, 1, 0);

  // Authentic precast U-girder cross-section components!
  const deckBaseGeo = new THREE.BoxGeometry(9.6, 0.92, segLen + 0.42);
  const deckBaseInst = new THREE.InstancedMesh(deckBaseGeo, concreteMat, segCount);
  deckBaseInst.receiveShadow = true;

  const centerWalkGeo = new THREE.BoxGeometry(1.05, 0.42, segLen + 0.42);
  const centerWalkInst = new THREE.InstancedMesh(centerWalkGeo, darkConcreteMat, segCount);

  // Sloped U-girder side webs (outer flange walls!)
  const uWingGeo = new THREE.BoxGeometry(0.46, 1.32, segLen + 0.40);
  const uWingInst = new THREE.InstancedMesh(uWingGeo, concreteMat, segCount * 2);

  // Vertical louvered noise barriers (ONLY outside stations to prevent clipping!)
  const barrierGeo = new THREE.BoxGeometry(0.22, 1.38, segLen + 0.24);
  const barrierInst = new THREE.InstancedMesh(barrierGeo, barrierMat, segCount * 2);

  // Expansion joint dark seam markers every 30m
  const jointCount = Math.floor(totalLength / 30);
  const jointGeo = new THREE.BoxGeometry(9.72, 0.96, 0.16);
  const jointInst = new THREE.InstancedMesh(jointGeo, new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.9 }), jointCount);

  // Steel rails & 750V DC third rail shrouds
  const railGeo = new THREE.BoxGeometry(0.11, 0.18, segLen + 0.42);
  const railInst = new THREE.InstancedMesh(railGeo, railMat, segCount * 4);
  const thirdRailGeo = new THREE.BoxGeometry(0.16, 0.2, segLen + 0.42);
  const thirdRailInst = new THREE.InstancedMesh(thirdRailGeo, thirdRailCoverMat, segCount * 2);

  // Concrete piers spaced every 30m (matching real LRT Jabodebek span length!)
  const pierSpacing = 30;
  const pierCount = Math.ceil(totalLength / pierSpacing) + 1;
  const pierGeo = new THREE.CylinderGeometry(1.1, 1.38, 1, 12);
  const pierInst = new THREE.InstancedMesh(pierGeo, darkConcreteMat, pierCount);
  pierInst.receiveShadow = true;
  const pierCapGeo = createTaperedPierCapGeometry();
  const pierCapInst = new THREE.InstancedMesh(pierCapGeo, concreteMat, pierCount);

  // Concrete sleepers spaced every 2.8m
  const sleeperSpacing = 2.8;
  const sleeperCount = Math.floor(totalLength / sleeperSpacing);
  const sleeperGeo = new THREE.BoxGeometry(2.35, 0.12, 0.36);
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount * 2);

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

    // U-girder lower slab
    dummy.position.set(pos.x, pos.y - 0.46, pos.z);
    target.copy(dummy.position).add(tan);
    dummy.lookAt(target);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    deckBaseInst.setMatrixAt(i, dummy.matrix);

    // Central cable trough & emergency walkway divider between Track A & B
    dummy.position.set(pos.x, pos.y + 0.19, pos.z);
    target.copy(dummy.position).add(tan);
    dummy.lookAt(target);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    centerWalkInst.setMatrixAt(i, dummy.matrix);

    // Outer U-girder side webs + acoustic barriers (HIDDEN inside station zones!)
    [-1, 1].forEach((side, idx) => {
      if (inStation) {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        uWingInst.setMatrixAt(i * 2 + idx, dummy.matrix);
        barrierInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      } else {
        // Sloped outer wing of precast U-girder
        dummy.position.set(pos.x + right.x * side * 4.66, pos.y + 0.12, pos.z + right.z * side * 4.66);
        target.copy(dummy.position).add(tan);
        dummy.lookAt(target);
        dummy.rotateZ(side * -0.18);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        uWingInst.setMatrixAt(i * 2 + idx, dummy.matrix);

        // Louvered vertical acoustic noise barrier wall
        dummy.position.set(pos.x + right.x * side * 4.86, pos.y + 1.06, pos.z + right.z * side * 4.86);
        target.copy(dummy.position).add(tan);
        dummy.lookAt(target);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        barrierInst.setMatrixAt(i * 2 + idx, dummy.matrix);
      }
    });

    // Twin standard gauge steel rails (1.435m => ±0.7175m)
    [-TRACK_OFFSET - 0.72, -TRACK_OFFSET + 0.72, TRACK_OFFSET - 0.72, TRACK_OFFSET + 0.72].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, pos.y + 0.14, pos.z + right.z * off);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railInst.setMatrixAt(i * 4 + idx, dummy.matrix);
    });

    // 750V DC third rail shroud mounted on the INNER center-trough edge inside stations (away from passenger gaps!)
    [-1, 1].forEach((side, idx) => {
      const thirdOff = inStation ? side * 0.92 : side * (TRACK_OFFSET + 1.15);
      dummy.position.set(pos.x + right.x * thirdOff, pos.y + 0.24, pos.z + right.z * thirdOff);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      thirdRailInst.setMatrixAt(i * 2 + idx, dummy.matrix);
    });
  }

  for (let j = 0; j < jointCount; j++) {
    const s = Math.min(totalLength - 0.5, (j + 1) * 30);
    centerCurve.getPointAt(s / totalLength, pos);
    centerCurve.getTangentAt(s / totalLength, tan).normalize();
    dummy.position.set(pos.x, pos.y - 0.45, pos.z);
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
    [-TRACK_OFFSET, TRACK_OFFSET].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, pos.y + 0.04, pos.z + right.z * off);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(i * 2 + idx, dummy.matrix);
    });
  }

  [deckBaseInst, centerWalkInst, uWingInst, barrierInst, jointInst, railInst, thirdRailInst, pierInst, pierCapInst, sleeperInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  });

  // Buffer stops placed safely OUTSIDE terminus stations (never inside the platform!)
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

  // Crossover switch ties seated flush to railhead height right outside terminus stations
  const addTerminusCrossover = (sPos: number) => {
    const u = THREE.MathUtils.clamp(sPos / totalLength, 0.01, 0.99);
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    const xOver = new THREE.Group();
    xOver.position.copy(pos);
    xOver.lookAt(pos.clone().add(tan));
    const spanLen = 22;
    const angle = Math.atan2(TRACK_OFFSET * 2, spanLen);
    const diagLen = Math.hypot(TRACK_OFFSET * 2, spanLen);
    const diagGeo = new THREE.BoxGeometry(0.12, 0.16, diagLen);
    const diag1 = new THREE.Mesh(diagGeo, railMat);
    diag1.position.set(0, 0.145, 0);
    diag1.rotation.y = angle;
    const diag2 = new THREE.Mesh(diagGeo, railMat);
    diag2.position.set(0, 0.145, 0);
    diag2.rotation.y = -angle;
    // Grounded concrete crossover apron pad sitting flush on viaduct slab
    const pad = new THREE.Mesh(new THREE.BoxGeometry(TRACK_OFFSET * 2 + 1.8, 0.09, spanLen + 1.2), sleeperMat);
    pad.position.set(0, 0.045, 0);
    xOver.add(pad, diag1, diag2);
    group.add(xOver);
  };
  addTerminusCrossover(stationDistances[0] + 74);
  addTerminusCrossover(stationDistances[stationDistances.length - 1] - 74);

  // Dual-direction Block Signal Masts placed outside station zones on both outer viaduct rims
  const signals: SignalLightRef[] = [];
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.45 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const mastGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8);
  const housingGeo = new THREE.BoxGeometry(0.42, 1.12, 0.34);
  const bulbGeo = new THREE.CircleGeometry(0.12, 12);

  for (let s = 180; s < totalLength - 180; s += 260) {
    if (isInsideStation(s)) continue;
    const u = s / totalLength;
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    right.crossVectors(tan, up).normalize();

    (['A', 'B'] as const).forEach((side) => {
      const signX = side === 'A' ? 1 : -1;
      const sigGroup = new THREE.Group();
      sigGroup.position.set(pos.x + right.x * signX * 4.68, pos.y + 0.3, pos.z + right.z * signX * 4.68);
      // Track A signals face oncoming forward trains (-tan); Track B signals face reverse trains (+tan)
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

      sigGroup.add(mast, housing, rBulb, yBulb, gBulb);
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

  const _tan0 = new THREE.Vector3();
  const _tan1 = new THREE.Vector3();

  const getSpeedLimitAt = (s: number): number => {
    let idx = 0;
    for (let i = 0; i < stationDistances.length - 1; i++) {
      if (s >= stationDistances[i]) idx = i;
    }
    const st = route.stations[idx];
    const next = route.stations[Math.min(route.stations.length - 1, idx + 1)];
    let limit = Math.min(st.segmentSpeedLimit, next.segmentSpeedLimit);

    // Sample curvature using constant world meters (±14m) regardless of route length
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
  ): SignalAspect => {
    let aheadAspect: SignalAspect = 'green';
    let minAhead = Infinity;
    for (const sig of signals) {
      const occS = sig.side === trackLine ? trainS : aiTrackLine === sig.side ? aiS : undefined;
      let aspect: SignalAspect = 'green';
      if (occS !== undefined) {
        const forwardSign = sig.side === 'A' ? 1 : -1;
        const distFromOcc = (sig.s - occS) * forwardSign;
        if (distFromOcc < 0 && distFromOcc > -95) aspect = 'red';
        else if (distFromOcc > 0 && distFromOcc < 120) aspect = 'yellow';
      }
      for (const sd of stationDistances) {
        if (Math.abs(sig.s - sd) < 95 && Math.abs(trainS - sd) < 180 && sig.side === trackLine) {
          aspect = 'yellow';
        }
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
    getPointAndFrame,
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
