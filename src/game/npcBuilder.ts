import * as THREE from 'three';
import { RouteDef } from './types';
import { BuiltTrack } from './trackBuilder';

type NpcRole = 'worker' | 'student' | 'casual' | 'elder' | 'child' | 'staff' | 'security';

interface NpcAgent {
  stationIdx: number;
  side: -1 | 1;
  baseX: number;
  baseZ: number;
  heightScale: number;
  walkPhase: number;
  walkSpeed: number;
  role: NpcRole;
  pose: 'walk' | 'sit' | 'phone' | 'street';
  boardingOffset: number;
}

export interface BuiltNpcSystem {
  group: THREE.Group;
  update: (
    dt: number,
    activeStationIdx: number,
    doorsOpen: boolean,
    rushFactor: number,
    densityScale: number,
  ) => void;
  dispose: () => void;
}

/**
 * Articulated multi-part human 4D NPC system rendered efficiently via synchronized InstancedMeshes:
 * head, hair cap, torso, left/right swinging arms + phone, left/right swinging legs + shoes.
 * Supports varied roles (worker, student, elder, child, transit staff, security),
 * seated benches, phone checks, platform boarding, and outdoor sidewalk pedestrians.
 */
export function buildNpcSystem(route: RouteDef, track: BuiltTrack): BuiltNpcSystem {
  const group = new THREE.Group();
  const agents: NpcAgent[] = [];
  const stationBases: Array<{ pos: THREE.Vector3; tan: THREE.Vector3; right: THREE.Vector3 }> = [];
  const up = new THREE.Vector3(0, 1, 0);

  const roles: NpcRole[] = ['worker', 'worker', 'casual', 'casual', 'student', 'elder', 'child', 'staff', 'security'];

  route.stations.forEach((_, idx) => {
    const s = track.stationDistances[idx];
    const u = THREE.MathUtils.clamp(s / track.totalLength, 0.001, 0.999);
    const pos = track.centerCurve.getPointAt(u);
    const tan = track.centerCurve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    stationBases.push({ pos, tan, right });

    // 22 platform passengers/staff + 6 street sidewalk pedestrians near each station = 336 articulated humans!
    for (let p = 0; p < 28; p++) {
      const side: -1 | 1 = p % 2 === 0 ? -1 : 1;
      const isStreet = p >= 22;
      const role: NpcRole =
        p === 0 ? 'staff' :
        p === 1 ? 'security' :
        roles[(p + idx) % roles.length];
      const heightScale = role === 'child' ? 0.72 : role === 'elder' ? 0.94 : 0.93 + Math.random() * 0.14;
      const pose: NpcAgent['pose'] = isStreet
        ? 'street'
        : p === 2 || p === 3 || p === 4
          ? 'sit'
          : p % 4 === 0
            ? 'phone'
            : 'walk';

      agents.push({
        stationIdx: idx,
        side,
        baseX: isStreet ? side * 14.8 : side * (pose === 'sit' ? 7.2 : 5.1 + Math.random() * 2.0),
        baseZ: isStreet
          ? -35 + Math.random() * 70
          : pose === 'sit'
            ? (p - 3) * 26
            : -36 + Math.random() * 72,
        heightScale,
        walkPhase: Math.random() * Math.PI * 2,
        walkSpeed: pose === 'sit' ? 0 : pose === 'street' ? 1.05 + Math.random() * 0.45 : role === 'elder' ? 0.42 : 0.68 + Math.random() * 0.55,
        role,
        pose,
        boardingOffset: 0,
      });
    }
  });

  const n = agents.length;

  // Articulated anatomical proportions (human adult ~1.72m tall)
  const headGeo = new THREE.SphereGeometry(0.115, 8, 8);
  const hairGeo = new THREE.SphereGeometry(0.122, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const torsoGeo = new THREE.BoxGeometry(0.36, 0.54, 0.21);
  const armGeo = new THREE.BoxGeometry(0.1, 0.52, 0.1);
  armGeo.translate(0, -0.22, 0); // Pivot at shoulder!
  const legGeo = new THREE.BoxGeometry(0.125, 0.72, 0.14);
  legGeo.translate(0, -0.34, 0); // Pivot at hip!
  const shoeGeo = new THREE.BoxGeometry(0.13, 0.08, 0.22);
  const phoneGeo = new THREE.BoxGeometry(0.06, 0.11, 0.015);

  const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.04 });
  const armMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  const legMat = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.6 });
  const phoneMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd });

  const headInst = new THREE.InstancedMesh(headGeo, skinMat, n);
  const hairInst = new THREE.InstancedMesh(hairGeo, hairMat, n);
  const torsoInst = new THREE.InstancedMesh(torsoGeo, torsoMat, n);
  const armLInst = new THREE.InstancedMesh(armGeo, armMat, n);
  const armRInst = new THREE.InstancedMesh(armGeo, armMat, n);
  const legLInst = new THREE.InstancedMesh(legGeo, legMat, n);
  const legRInst = new THREE.InstancedMesh(legGeo, legMat, n);
  const shoeLInst = new THREE.InstancedMesh(shoeGeo, shoeMat, n);
  const shoeRInst = new THREE.InstancedMesh(shoeGeo, shoeMat, n);
  const phoneInst = new THREE.InstancedMesh(phoneGeo, phoneMat, n);

  const skinTones = [0xe0b494, 0xd49d78, 0xc48b63, 0xe8c4a6, 0xb67b54];
  const hairColors = [0x171412, 0x231b17, 0x2e241d, 0x94a3b8];
  const workerTops = [0xf8fafc, 0x1e3a8a, 0x334155, 0x0f766e, 0x475569];
  const casualTops = [0xb91c1c, 0x065f46, 0x6b21a8, 0xd97706, 0x0284c7, 0xe11d48];
  const pantsColors = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f3f46, 0x292524];

  const c = new THREE.Color();
  agents.forEach((ag, i) => {
    c.setHex(skinTones[i % skinTones.length]);
    headInst.setColorAt(i, c);

    c.setHex(ag.role === 'elder' ? 0xd1d5db : hairColors[i % 3]);
    hairInst.setColorAt(i, c);

    if (ag.role === 'staff') c.setHex(0x0284c7);
    else if (ag.role === 'security') c.setHex(0x1e293b);
    else if (ag.role === 'student') c.setHex(0xf8fafc);
    else if (ag.role === 'worker') c.setHex(workerTops[i % workerTops.length]);
    else c.setHex(casualTops[i % casualTops.length]);
    torsoInst.setColorAt(i, c);
    armLInst.setColorAt(i, c);
    armRInst.setColorAt(i, c);

    c.setHex(ag.role === 'student' ? 0x334155 : pantsColors[i % pantsColors.length]);
    legLInst.setColorAt(i, c);
    legRInst.setColorAt(i, c);
  });

  const allInst = [headInst, hairInst, torsoInst, armLInst, armRInst, legLInst, legRInst, shoeLInst, shoeRInst, phoneInst];
  allInst.forEach((im) => {
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    group.add(im);
  });

  const dummy = new THREE.Object3D();
  const basePos = new THREE.Vector3();
  const forward = new THREE.Vector3();

  const update = (
    dt: number,
    activeStationIdx: number,
    doorsOpen: boolean,
    rushFactor: number,
    densityScale: number,
  ) => {
    const visibleRatio = THREE.MathUtils.clamp((0.46 + rushFactor * 0.54) * densityScale, 0.25, 1.0);

    for (let i = 0; i < agents.length; i++) {
      const ag = agents[i];
      const keepVisible = ag.role === 'staff' || ag.role === 'security' || ((i % 10) / 10) < visibleRatio;

      if (!keepVisible) {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        allInst.forEach((im) => im.setMatrixAt(i, dummy.matrix));
        continue;
      }

      ag.walkPhase += dt * ag.walkSpeed * 2.2;
      const isMoving = ag.pose === 'walk' || ag.pose === 'street';
      const walkSwing = isMoving ? Math.sin(ag.walkPhase) * 0.42 : 0;
      const strollZ = ag.pose === 'street'
        ? Math.sin(ag.walkPhase * 0.16) * 28
        : ag.pose === 'walk'
          ? Math.sin(ag.walkPhase * 0.22) * 3.8
          : 0;

      // Board toward train PSD when doors open at active station
      const targetBoard =
        ag.pose !== 'street' && ag.pose !== 'sit' && ag.role !== 'staff' && activeStationIdx === ag.stationIdx && doorsOpen
          ? -ag.side * 1.15
          : 0;
      ag.boardingOffset = THREE.MathUtils.damp(ag.boardingOffset, targetBoard, 2.2, dt);

      const base = stationBases[ag.stationIdx];
      const isStreet = ag.pose === 'street';
      const footY = isStreet ? 0.36 : base.pos.y + 1.2;
      const sc = ag.heightScale;

      basePos
        .copy(base.pos)
        .addScaledVector(base.right, ag.baseX + ag.boardingOffset)
        .addScaledVector(base.tan, ag.baseZ + strollZ);
      basePos.y = footY;

      // Facing direction
      const headingYaw =
        ag.pose === 'sit'
          ? Math.atan2(base.right.x * -ag.side, base.right.z * -ag.side)
          : isMoving
            ? Math.atan2(base.tan.x, base.tan.z) + (Math.cos(ag.walkPhase * 0.22) < 0 ? Math.PI : 0)
            : Math.atan2(base.right.x * -ag.side, base.right.z * -ag.side);

      forward.set(Math.sin(headingYaw), 0, Math.cos(headingYaw));
      const sideX = Math.cos(headingYaw);
      const sideZ = -Math.sin(headingYaw);

      const hipY = footY + (ag.pose === 'sit' ? 0.48 : 0.72) * sc;
      const shoulderY = hipY + 0.54 * sc;
      const headY = shoulderY + 0.19 * sc;

      // Torso
      dummy.position.set(basePos.x, hipY + 0.27 * sc, basePos.z);
      dummy.rotation.set(0, headingYaw, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      torsoInst.setMatrixAt(i, dummy.matrix);

      // Head & Hair
      dummy.position.set(basePos.x, headY, basePos.z);
      dummy.rotation.set(ag.pose === 'phone' ? 0.25 : 0, headingYaw, 0);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
      hairInst.setMatrixAt(i, dummy.matrix);

      // Arms (with phone raise pose!)
      const armRx = ag.pose === 'phone' ? -0.95 : walkSwing;
      dummy.position.set(basePos.x + sideX * 0.23 * sc, shoulderY - 0.04 * sc, basePos.z + sideZ * 0.23 * sc);
      dummy.rotation.set(-walkSwing * 0.85, headingYaw, 0);
      dummy.updateMatrix();
      armLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(basePos.x - sideX * 0.23 * sc, shoulderY - 0.04 * sc, basePos.z - sideZ * 0.23 * sc);
      dummy.rotation.set(armRx, headingYaw, 0);
      dummy.updateMatrix();
      armRInst.setMatrixAt(i, dummy.matrix);

      // Phone held in hand
      if (ag.pose === 'phone') {
        dummy.position.set(
          basePos.x - sideX * 0.14 * sc + forward.x * 0.28 * sc,
          shoulderY - 0.14 * sc,
          basePos.z - sideZ * 0.14 * sc + forward.z * 0.28 * sc,
        );
        dummy.rotation.set(-0.55, headingYaw, 0);
        dummy.scale.set(sc, sc, sc);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      }
      dummy.updateMatrix();
      phoneInst.setMatrixAt(i, dummy.matrix);

      // Legs & Shoes (seated bend vs natural walking stride!)
      const legAngleL = ag.pose === 'sit' ? -Math.PI / 2 : walkSwing;
      const legAngleR = ag.pose === 'sit' ? -Math.PI / 2 : -walkSwing;

      dummy.scale.set(sc, sc, sc);
      dummy.position.set(basePos.x + sideX * 0.095 * sc, hipY, basePos.z + sideZ * 0.095 * sc);
      dummy.rotation.set(legAngleL, headingYaw, 0);
      dummy.updateMatrix();
      legLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(basePos.x - sideX * 0.095 * sc, hipY, basePos.z - sideZ * 0.095 * sc);
      dummy.rotation.set(legAngleR, headingYaw, 0);
      dummy.updateMatrix();
      legRInst.setMatrixAt(i, dummy.matrix);

      // Shoes
      if (ag.pose === 'sit') {
        dummy.position.set(
          basePos.x + sideX * 0.095 * sc + forward.x * 0.42 * sc,
          footY + 0.05,
          basePos.z + sideZ * 0.095 * sc + forward.z * 0.42 * sc,
        );
        dummy.rotation.set(0, headingYaw, 0);
        dummy.updateMatrix();
        shoeLInst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(
          basePos.x - sideX * 0.095 * sc + forward.x * 0.42 * sc,
          footY + 0.05,
          basePos.z - sideZ * 0.095 * sc + forward.z * 0.42 * sc,
        );
        dummy.updateMatrix();
        shoeRInst.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.position.set(
          basePos.x + sideX * 0.095 * sc - forward.x * Math.sin(legAngleL) * 0.65 * sc,
          footY + 0.04,
          basePos.z + sideZ * 0.095 * sc - forward.z * Math.sin(legAngleL) * 0.65 * sc,
        );
        dummy.rotation.set(0, headingYaw, 0);
        dummy.updateMatrix();
        shoeLInst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(
          basePos.x - sideX * 0.095 * sc - forward.x * Math.sin(legAngleR) * 0.65 * sc,
          footY + 0.04,
          basePos.z - sideZ * 0.095 * sc - forward.z * Math.sin(legAngleR) * 0.65 * sc,
        );
        dummy.updateMatrix();
        shoeRInst.setMatrixAt(i, dummy.matrix);
      }
    }

    allInst.forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
    });
  };

  return {
    group,
    update,
    dispose: () => {
      [headGeo, hairGeo, torsoGeo, armGeo, legGeo, shoeGeo, phoneGeo].forEach((g) => g.dispose());
      [skinMat, hairMat, torsoMat, armMat, legMat, shoeMat, phoneMat].forEach((m) => m.dispose());
    },
  };
}
