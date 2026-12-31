import * as THREE from 'three';
import { RouteDef, SignalAspect } from './types';
import { ProceduralTexturePack } from './textures';

export interface SignalLightRef {
  s: number; // arc distance along centerline spline
  greenMat: THREE.MeshBasicMaterial;
  yellowMat: THREE.MeshBasicMaterial;
  redMat: THREE.MeshBasicMaterial;
}

export interface BuiltTrack {
  group: THREE.Group;
  centerCurve: THREE.CatmullRomCurve3;
  totalLength: number;
  stationDistances: number[]; // arc length along centerline for each station
  getPointAndFrame: (s: number, trackLine: 'A' | 'B', outPos: THREE.Vector3, outTangent: THREE.Vector3, outRight: THREE.Vector3) => void;
  getSpeedLimitAt: (s: number) => number;
  getGradientAt: (s: number) => number;
  signals: SignalLightRef[];
  updateSignals: (trainS: number, direction: 'forward' | 'reverse') => SignalAspect;
  dispose: () => void;
}

const TRACK_OFFSET = 2.6; // half distance between Track A & Track B centerlines (5.2m centers)

export function buildRouteTrack(route: RouteDef, textures: ProceduralTexturePack): BuiltTrack {
  const group = new THREE.Group();

  // Build spline control points including authentic curve offsets & grades
  const controlPoints: THREE.Vector3[] = [];
  const stationControlIndices: number[] = [];

  route.stations.forEach((st, idx) => {
    stationControlIndices.push(controlPoints.length);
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

  const centerCurve = new THREE.CatmullRomCurve3(controlPoints, false, 'catmullrom', 0.35);
  const totalLength = centerCurve.getLength();

  // Compute exact arc-length distances for each station by sampling closest point
  const samples = 2400;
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

  // Materials
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.06,
  });
  const pierMat = new THREE.MeshStandardMaterial({
    color: 0x8d959e,
    roughness: 0.88,
    metalness: 0.05,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.28,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
    metalness: 0.08,
  });
  const thirdRailCoverMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.55,
    metalness: 0.1,
  });

  // Extrude continuous concrete viaduct deck + parapet walls + twin running rails via Instanced segments
  const segLen = 10;
  const segCount = Math.ceil(totalLength / segLen);
  const up = new THREE.Vector3(0, 1, 0);

  const deckGeo = new THREE.BoxGeometry(9.8, 1.35, segLen + 0.35);
  const deckInst = new THREE.InstancedMesh(deckGeo, concreteMat, segCount);
  deckInst.receiveShadow = true;

  const parapetGeo = new THREE.BoxGeometry(0.45, 1.05, segLen + 0.25);
  const parapetInst = new THREE.InstancedMesh(parapetGeo, pierMat, segCount * 2);

  const railGeo = new THREE.BoxGeometry(0.11, 0.18, segLen + 0.3);
  const railInst = new THREE.InstancedMesh(railGeo, railMat, segCount * 4);

  const thirdRailGeo = new THREE.BoxGeometry(0.18, 0.22, segLen + 0.3);
  const thirdRailInst = new THREE.InstancedMesh(thirdRailGeo, thirdRailCoverMat, segCount * 2);

  // Concrete piers spaced every 34m
  const pierSpacing = 34;
  const pierCount = Math.ceil(totalLength / pierSpacing) + 1;
  const pierGeo = new THREE.CylinderGeometry(1.15, 1.45, 1, 10);
  const pierInst = new THREE.InstancedMesh(pierGeo, pierMat, pierCount);
  pierInst.receiveShadow = true;
  const pierCapGeo = new THREE.BoxGeometry(7.2, 1.25, 3.1);
  const pierCapInst = new THREE.InstancedMesh(pierCapGeo, concreteMat, pierCount);

  // Concrete sleepers spaced every 3.3m along both tracks
  const sleeperSpacing = 4.2;
  const sleeperCount = Math.floor(totalLength / sleeperSpacing);
  const sleeperGeo = new THREE.BoxGeometry(2.3, 0.12, 0.38);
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

    // Deck box girder (top flush at pos.y)
    dummy.position.set(pos.x, pos.y - 0.68, pos.z);
    target.copy(dummy.position).add(tan);
    dummy.lookAt(target);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    deckInst.setMatrixAt(i, dummy.matrix);

    // Side parapet acoustic barriers
    [-4.68, 4.68].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, pos.y + 0.52, pos.z + right.z * off);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.updateMatrix();
      parapetInst.setMatrixAt(i * 2 + idx, dummy.matrix);
    });

    // Twin rails per track (1.435m standard gauge => ±0.7175)
    [-TRACK_OFFSET - 0.72, -TRACK_OFFSET + 0.72, TRACK_OFFSET - 0.72, TRACK_OFFSET + 0.72].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, pos.y + 0.14, pos.z + right.z * off);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.updateMatrix();
      railInst.setMatrixAt(i * 4 + idx, dummy.matrix);
    });

    // 750V DC yellow third rail shroud on outer edge of each track
    [-TRACK_OFFSET - 1.18, TRACK_OFFSET + 1.18].forEach((off, idx) => {
      dummy.position.set(pos.x + right.x * off, pos.y + 0.24, pos.z + right.z * off);
      target.copy(dummy.position).add(tan);
      dummy.lookAt(target);
      dummy.updateMatrix();
      thirdRailInst.setMatrixAt(i * 2 + idx, dummy.matrix);
    });
  }

  // Piers grounded flush at y=0
  for (let i = 0; i < pierCount; i++) {
    const s = Math.min(totalLength - 0.5, i * pierSpacing + 8);
    const u = s / totalLength;
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    const h = Math.max(2, pos.y - 1.3);
    dummy.position.set(pos.x, h / 2, pos.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    pierInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pos.x, pos.y - 1.62, pos.z);
    target.copy(dummy.position).add(tan);
    dummy.lookAt(target);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pierCapInst.setMatrixAt(i, dummy.matrix);
  }

  // Sleepers
  for (let i = 0; i < sleeperCount; i++) {
    const s = Math.min(totalLength - 0.5, i * sleeperSpacing + 1);
    const u = s / totalLength;
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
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

  [deckInst, parapetInst, railInst, thirdRailInst, pierInst, pierCapInst, sleeperInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  });

  // Crossover switch ties near both terminus stations
  const addTerminusCrossover = (sPos: number) => {
    const u = THREE.MathUtils.clamp(sPos / totalLength, 0.01, 0.99);
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    const xOver = new THREE.Group();
    xOver.position.copy(pos);
    xOver.lookAt(pos.clone().add(tan));
    const diag1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 26), railMat);
    diag1.position.set(0, 0.13, 0);
    diag1.rotation.y = Math.atan2(TRACK_OFFSET * 2, 24);
    const diag2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 26), railMat);
    diag2.position.set(0, 0.13, 0);
    diag2.rotation.y = -Math.atan2(TRACK_OFFSET * 2, 24);
    // Buffer stops at very end
    const stopMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
    const sEnd = sPos < totalLength / 2 ? -14 : 14;
    [-TRACK_OFFSET, TRACK_OFFSET].forEach((ox) => {
      const buf = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 0.8), stopMat);
      buf.position.set(ox, 0.72, sEnd);
      xOver.add(buf);
    });
    xOver.add(diag1, diag2);
    group.add(xOver);
  };
  addTerminusCrossover(32);
  addTerminusCrossover(totalLength - 32);

  // Block Signal Masts every ~220m with interactive aspect lamps
  const signals: SignalLightRef[] = [];
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.45 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const mastGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8);
  const housingGeo = new THREE.BoxGeometry(0.42, 1.12, 0.34);
  const bulbGeo = new THREE.CircleGeometry(0.12, 12);

  for (let s = 140; s < totalLength - 100; s += 240) {
    const u = s / totalLength;
    centerCurve.getPointAt(u, pos);
    centerCurve.getTangentAt(u, tan).normalize();
    right.crossVectors(tan, up).normalize();

    const sigGroup = new THREE.Group();
    sigGroup.position.set(pos.x + right.x * 4.55, pos.y + 0.2, pos.z + right.z * 4.55);
    sigGroup.lookAt(sigGroup.position.clone().sub(tan));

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
    signals.push({ s, greenMat, yellowMat, redMat });
  }

  const getPointAndFrame = (
    s: number,
    trackLine: 'A' | 'B',
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => {
    const clampedS = THREE.MathUtils.clamp(s, 0.2, totalLength - 0.2);
    const u = clampedS / totalLength;
    centerCurve.getPointAt(u, outPos);
    centerCurve.getTangentAt(u, outTangent).normalize();
    outRight.crossVectors(outTangent, up).normalize();
    const laneOffset = trackLine === 'A' ? TRACK_OFFSET : -TRACK_OFFSET;
    outPos.x += outRight.x * laneOffset;
    outPos.z += outRight.z * laneOffset;
    outPos.y += 0.22; // top of rail head
  };

  const getSpeedLimitAt = (s: number): number => {
    // Interpolate speed limit between nearby stations & sharp curve offsets
    let idx = 0;
    for (let i = 0; i < stationDistances.length - 1; i++) {
      if (s >= stationDistances[i]) idx = i;
    }
    const st = route.stations[idx];
    const next = route.stations[Math.min(route.stations.length - 1, idx + 1)];
    let limit = Math.min(st.segmentSpeedLimit, next.segmentSpeedLimit);

    // Lower speed limit close to curves (compute curvature approximation)
    const u = THREE.MathUtils.clamp(s / totalLength, 0.01, 0.99);
    const t0 = centerCurve.getTangentAt(Math.max(0, u - 0.01));
    const t1 = centerCurve.getTangentAt(Math.min(1, u + 0.01));
    const turnAngle = t0.angleTo(t1);
    if (turnAngle > 0.28) limit = Math.min(limit, 42);
    else if (turnAngle > 0.16) limit = Math.min(limit, 55);

    // Approach station slow zone
    for (const sd of stationDistances) {
      if (Math.abs(s - sd) < 55) limit = Math.min(limit, 40);
    }
    return Math.round(limit);
  };

  const getGradientAt = (s: number): number => {
    const u = THREE.MathUtils.clamp(s / totalLength, 0.005, 0.995);
    const tanG = centerCurve.getTangentAt(u);
    return tanG.y * 100;
  };

  const updateSignals = (trainS: number, direction: 'forward' | 'reverse'): SignalAspect => {
    let aheadAspect: SignalAspect = 'green';
    let minAhead = Infinity;
    for (const sig of signals) {
      const dist = direction === 'forward' ? sig.s - trainS : trainS - sig.s;
      let aspect: SignalAspect = 'green';
      if (dist < 0 && dist > -80) {
        aspect = 'red';
      } else if (dist > 0 && dist < 110) {
        aspect = 'yellow';
      }
      // Station stop caution hint
      for (const sd of stationDistances) {
        if (Math.abs(sig.s - sd) < 95 && Math.abs(trainS - sd) < 180) {
          aspect = 'yellow';
        }
      }
      sig.redMat.color.setHex(aspect === 'red' ? 0xef4444 : 0x2a0808);
      sig.yellowMat.color.setHex(aspect === 'yellow' ? 0xf59e0b : 0x2b2005);
      sig.greenMat.color.setHex(aspect === 'green' ? 0x22c55e : 0x062614);

      if (dist > 0 && dist < minAhead) {
        minAhead = dist;
        aheadAspect = aspect;
      }
    }
    return aheadAspect;
  };

  return {
    group,
    centerCurve,
    totalLength,
    stationDistances,
    getPointAndFrame,
    getSpeedLimitAt,
    getGradientAt,
    signals,
    updateSignals,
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
