import * as THREE from 'three';
import { RouteDef } from './types';
import { BuiltTrack } from './trackBuilder';

type NpcRole = 'worker' | 'student' | 'casual' | 'elder' | 'child' | 'staff' | 'security';
type NpcPose = 'walk' | 'sit' | 'phone' | 'talk' | 'street';

interface NpcAgent {
  stationIdx: number;
  side: -1 | 1;
  baseX: number;
  baseZ: number;
  heightScale: number;
  walkPhase: number;
  walkSpeed: number;
  role: NpcRole;
  pose: NpcPose;
  hasBag: boolean;
  hasHijab: boolean;
  boardingOffset: number;
  talkPartnerYaw?: number;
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
 * High-realism articulated 3D human NPC crowd built from smooth anatomical geometries
 * (oval head, neck, hair/hijab/cap, tapered chest/torso, pelvis, shoulder-pivoted arms,
 * forearms, hip-pivoted thighs, calves, shoes, backpack/commuter bag, phone).
 * Synchronized via InstancedMeshes for silky PC & Android performance!
 */
export function buildNpcSystem(route: RouteDef, track: BuiltTrack): BuiltNpcSystem {
  const group = new THREE.Group();
  const agents: NpcAgent[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  const roles: NpcRole[] = ['worker', 'worker', 'casual', 'casual', 'student', 'elder', 'child', 'staff', 'security'];

  route.stations.forEach((_, idx) => {

    // 26 platform passengers/staff + 6 street sidewalk pedestrians per station
    for (let p = 0; p < 32; p++) {
      const side: -1 | 1 = p % 2 === 0 ? -1 : 1;
      const isStreet = p >= 26;
      const role: NpcRole =
        p === 0 ? 'staff' :
        p === 1 ? 'security' :
        roles[(p + idx) % roles.length];
      const heightScale =
        role === 'child' ? 0.72 :
        role === 'elder' ? 0.93 :
        0.94 + Math.random() * 0.13;

      let pose: NpcPose = 'walk';
      let baseZ = -42 + Math.random() * 84;
      let baseX = side * (5.9 + Math.random() * 1.8); // Safe corridor ±5.90..±7.70m on curved platform
      let talkPartnerYaw: number | undefined;

      if (isStreet) {
        pose = 'street';
        baseX = side * 15.6;
        baseZ = -38 + Math.random() * 76;
      } else if (p === 2 || p === 3 || p === 4) {
        pose = 'sit';
        baseX = side * 8.05; // Seated directly on curved platform benches (at ±8.15m)
        baseZ = (p - 3) * 32;
      } else if (p === 5 || p === 6) {
        // Paired conversing commuters!
        pose = 'talk';
        baseX = side * 6.95;
        baseZ = p === 5 ? 12.2 : 13.15;
        talkPartnerYaw = p === 5 ? 0 : Math.PI;
      } else if (p === 7 || p === 8) {
        pose = 'talk';
        baseX = side * 6.95;
        baseZ = p === 7 ? -15.2 : -14.25;
        talkPartnerYaw = p === 7 ? 0 : Math.PI;
      } else if (p % 4 === 0) {
        pose = 'phone';
        baseX = side * (5.9 + Math.random() * 1.2);
      }

      agents.push({
        stationIdx: idx,
        side,
        baseX,
        baseZ,
        heightScale,
        walkPhase: Math.random() * Math.PI * 2,
        walkSpeed:
          pose === 'sit' || pose === 'talk'
            ? 0
            : pose === 'street'
              ? 1.05 + Math.random() * 0.45
              : role === 'elder'
                ? 0.42
                : 0.65 + Math.random() * 0.55,
        role,
        pose,
        hasBag: role === 'student' || (role === 'worker' && p % 3 === 0),
        hasHijab: role !== 'security' && role !== 'child' && (p + idx) % 5 === 0,
        boardingOffset: 0,
        talkPartnerYaw,
      });
    }
  });

  const n = agents.length;

  // Smooth anatomical human geometries (natural 1.72m adult proportions)
  const headGeo = new THREE.SphereGeometry(0.112, 12, 12);
  headGeo.scale(0.92, 1.08, 0.96); // Natural oval head!
  const neckGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.09, 10);
  const hairGeo = new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.64);
  hairGeo.scale(0.95, 1.06, 1.02);
  const torsoGeo = new THREE.CylinderGeometry(0.185, 0.145, 0.46, 12);
  torsoGeo.scale(1.08, 1.0, 0.68); // Tapered athletic chest/shoulders!
  const pelvisGeo = new THREE.CylinderGeometry(0.145, 0.135, 0.14, 10);
  pelvisGeo.scale(1.06, 1.0, 0.72);
  const armGeo = new THREE.CapsuleGeometry(0.044, 0.38, 6, 10);
  armGeo.translate(0, -0.22, 0);
  const handGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const legGeo = new THREE.CapsuleGeometry(0.056, 0.58, 6, 10);
  legGeo.translate(0, -0.34, 0);
  const shoeGeo = new THREE.BoxGeometry(0.11, 0.072, 0.22);
  const bagGeo = new THREE.BoxGeometry(0.24, 0.32, 0.12);
  const phoneGeo = new THREE.BoxGeometry(0.058, 0.11, 0.014);

  const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.84 });
  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.74, metalness: 0.04 });
  const armMat = new THREE.MeshStandardMaterial({ roughness: 0.74 });
  const legMat = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1b212c, roughness: 0.55 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.8 });
  const phoneMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd });

  const headInst = new THREE.InstancedMesh(headGeo, skinMat, n);
  const neckInst = new THREE.InstancedMesh(neckGeo, skinMat, n);
  const hairInst = new THREE.InstancedMesh(hairGeo, hairMat, n);
  const torsoInst = new THREE.InstancedMesh(torsoGeo, torsoMat, n);
  const pelvisInst = new THREE.InstancedMesh(pelvisGeo, legMat, n);
  const armLInst = new THREE.InstancedMesh(armGeo, armMat, n);
  const armRInst = new THREE.InstancedMesh(armGeo, armMat, n);
  const handLInst = new THREE.InstancedMesh(handGeo, skinMat, n);
  const handRInst = new THREE.InstancedMesh(handGeo, skinMat, n);
  const legLInst = new THREE.InstancedMesh(legGeo, legMat, n);
  const legRInst = new THREE.InstancedMesh(legGeo, legMat, n);
  const shoeLInst = new THREE.InstancedMesh(shoeGeo, shoeMat, n);
  const shoeRInst = new THREE.InstancedMesh(shoeGeo, shoeMat, n);
  const bagInst = new THREE.InstancedMesh(bagGeo, bagMat, n);
  const phoneInst = new THREE.InstancedMesh(phoneGeo, phoneMat, n);

  const skinTones = [0xe0b494, 0xd49d78, 0xc48b63, 0xe8c4a6, 0xb67b54];
  const hairColors = [0x171412, 0x231b17, 0x2e241d, 0x94a3b8];
  const hijabColors = [0x6b21a8, 0x0f766e, 0x9f1239, 0x1e3a8a, 0x475569];
  const workerTops = [0xf8fafc, 0x1e3a8a, 0x334155, 0x0f766e, 0x475569, 0x1d4ed8];
  const casualTops = [0xb91c1c, 0x065f46, 0x6b21a8, 0xd97706, 0x0284c7, 0xe11d48, 0x4f46e5];
  const pantsColors = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f3f46, 0x292524];

  const c = new THREE.Color();
  agents.forEach((ag, i) => {
    c.setHex(skinTones[i % skinTones.length]);
    headInst.setColorAt(i, c);
    neckInst.setColorAt(i, c);
    handLInst.setColorAt(i, c);
    handRInst.setColorAt(i, c);

    if (ag.role === 'security') c.setHex(0x0f172a);
    else if (ag.hasHijab) c.setHex(hijabColors[i % hijabColors.length]);
    else if (ag.role === 'elder') c.setHex(0xd1d5db);
    else c.setHex(hairColors[i % 3]);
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
    pelvisInst.setColorAt(i, c);
    legLInst.setColorAt(i, c);
    legRInst.setColorAt(i, c);
  });

  const allInst = [
    headInst,
    neckInst,
    hairInst,
    torsoInst,
    pelvisInst,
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
  allInst.forEach((im) => {
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    group.add(im);
  });

  const dummy = new THREE.Object3D();
  const basePos = new THREE.Vector3();
  const curveTan = new THREE.Vector3();
  const curveRight = new THREE.Vector3();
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
      const keepVisible = ag.role === 'staff' || ag.role === 'security' || ag.pose === 'talk' || ((i % 10) / 10) < visibleRatio;

      if (!keepVisible) {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        allInst.forEach((im) => im.setMatrixAt(i, dummy.matrix));
        continue;
      }

      ag.walkPhase += dt * (ag.pose === 'talk' ? 1.8 : ag.walkSpeed * 2.1 + 0.45);
      const isMoving = ag.pose === 'walk' || ag.pose === 'street';
      const walkSwing = isMoving ? Math.sin(ag.walkPhase) * 0.42 : 0;
      const idleBreath = Math.sin(ag.walkPhase * 0.9) * 0.014;
      const strollZ =
        ag.pose === 'street'
          ? Math.sin(ag.walkPhase * 0.14) * 32
          : ag.pose === 'walk'
            ? Math.sin(ag.walkPhase * 0.2) * 3.8
            : 0;

      // Natural boarding step toward PSD when train stops & opens doors (stays behind ±4.60m PSD!)
      const targetBoard =
        ag.pose !== 'street' &&
        ag.pose !== 'sit' &&
        ag.pose !== 'talk' &&
        ag.role !== 'staff' &&
        activeStationIdx === ag.stationIdx &&
        doorsOpen
          ? -ag.side * 1.05
          : 0;
      ag.boardingOffset = THREE.MathUtils.damp(ag.boardingOffset, targetBoard, 2.1, dt);

      // Per-agent spline lookup so NPCs follow curved stations exactly without drifting toward tracks
      const sStation = track.stationDistances[ag.stationIdx];
      const sAgent = sStation + ag.baseZ + strollZ;
      const uAgent = THREE.MathUtils.clamp(sAgent / track.totalLength, 0.0005, 0.9995);
      track.centerCurve.getPointAt(uAgent, basePos);
      track.centerCurve.getTangentAt(uAgent, curveTan);
      curveTan.y = 0;
      curveTan.normalize();
      curveRight.crossVectors(curveTan, up).normalize();

      const isStreet = ag.pose === 'street';
      const footY = isStreet ? 0.36 : basePos.y + 1.2;
      const sc = ag.heightScale;

      basePos.addScaledVector(curveRight, ag.baseX + ag.boardingOffset);
      basePos.y = footY;

      let headingYaw = 0;
      if (ag.pose === 'talk' && ag.talkPartnerYaw !== undefined) {
        headingYaw = Math.atan2(curveTan.x, curveTan.z) + ag.talkPartnerYaw;
      } else if (ag.pose === 'sit') {
        headingYaw = Math.atan2(curveRight.x * -ag.side, curveRight.z * -ag.side);
      } else if (isMoving) {
        headingYaw = Math.atan2(curveTan.x, curveTan.z) + (Math.cos(ag.walkPhase * 0.2) < 0 ? Math.PI : 0);
      } else {
        headingYaw = Math.atan2(curveRight.x * -ag.side, curveRight.z * -ag.side);
      }

      forward.set(Math.sin(headingYaw), 0, Math.cos(headingYaw));
      const sideX = Math.cos(headingYaw);
      const sideZ = -Math.sin(headingYaw);

      const hipY = footY + (ag.pose === 'sit' ? 0.48 : 0.72) * sc;
      const shoulderY = hipY + 0.52 * sc + idleBreath;
      const neckY = shoulderY + 0.06 * sc;
      const headY = neckY + 0.14 * sc;

      dummy.scale.set(sc, sc, sc);

      // Pelvis & Torso
      dummy.position.set(basePos.x, hipY + 0.06 * sc, basePos.z);
      dummy.rotation.set(0, headingYaw, 0);
      dummy.updateMatrix();
      pelvisInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(basePos.x, hipY + 0.3 * sc + idleBreath, basePos.z);
      dummy.rotation.set(0, headingYaw, 0);
      dummy.updateMatrix();
      torsoInst.setMatrixAt(i, dummy.matrix);

      // Neck, Oval Head & Hair/Hijab/Cap
      dummy.position.set(basePos.x, neckY, basePos.z);
      dummy.rotation.set(0, headingYaw, 0);
      dummy.updateMatrix();
      neckInst.setMatrixAt(i, dummy.matrix);

      const headNod = ag.pose === 'phone' ? 0.26 : ag.pose === 'talk' ? Math.sin(ag.walkPhase * 1.4) * 0.1 : 0;
      const headTurn = ag.pose === 'talk' ? Math.sin(ag.walkPhase * 0.6) * 0.16 : 0;
      dummy.position.set(basePos.x, headY, basePos.z);
      dummy.rotation.set(headNod, headingYaw + headTurn, 0);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
      hairInst.setMatrixAt(i, dummy.matrix);

      // Arms with natural gesture variation
      const armLRx = ag.pose === 'talk' ? -0.35 + Math.sin(ag.walkPhase * 1.8) * 0.22 : -walkSwing * 0.85;
      const armRRx =
        ag.pose === 'phone'
          ? -0.98
          : ag.pose === 'talk'
            ? -0.45 + Math.cos(ag.walkPhase * 1.5) * 0.28
            : walkSwing;

      dummy.position.set(basePos.x + sideX * 0.22 * sc, shoulderY - 0.02 * sc, basePos.z + sideZ * 0.22 * sc);
      dummy.rotation.set(armLRx, headingYaw, 0.06);
      dummy.updateMatrix();
      armLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        basePos.x + sideX * 0.24 * sc - forward.x * Math.sin(armLRx) * 0.44 * sc,
        shoulderY - Math.cos(armLRx) * 0.44 * sc,
        basePos.z + sideZ * 0.24 * sc - forward.z * Math.sin(armLRx) * 0.44 * sc,
      );
      dummy.rotation.set(0, headingYaw, 0);
      dummy.updateMatrix();
      handLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(basePos.x - sideX * 0.22 * sc, shoulderY - 0.02 * sc, basePos.z - sideZ * 0.22 * sc);
      dummy.rotation.set(armRRx, headingYaw, -0.06);
      dummy.updateMatrix();
      armRInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        basePos.x - sideX * 0.24 * sc - forward.x * Math.sin(armRRx) * 0.44 * sc,
        shoulderY - Math.cos(armRRx) * 0.44 * sc,
        basePos.z - sideZ * 0.24 * sc - forward.z * Math.sin(armRRx) * 0.44 * sc,
      );
      dummy.rotation.set(0, headingYaw, 0);
      dummy.updateMatrix();
      handRInst.setMatrixAt(i, dummy.matrix);

      // Optional commuter backpack
      if (ag.hasBag) {
        dummy.position.set(
          basePos.x - forward.x * 0.16 * sc,
          hipY + 0.34 * sc + idleBreath,
          basePos.z - forward.z * 0.16 * sc,
        );
        dummy.rotation.set(0, headingYaw, 0);
        dummy.scale.set(sc, sc, sc);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      }
      dummy.updateMatrix();
      bagInst.setMatrixAt(i, dummy.matrix);

      // Smartphone
      if (ag.pose === 'phone') {
        dummy.position.set(
          basePos.x - sideX * 0.14 * sc + forward.x * 0.3 * sc,
          shoulderY - 0.14 * sc,
          basePos.z - sideZ * 0.14 * sc + forward.z * 0.3 * sc,
        );
        dummy.rotation.set(-0.55, headingYaw, 0);
        dummy.scale.set(sc, sc, sc);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      }
      dummy.updateMatrix();
      phoneInst.setMatrixAt(i, dummy.matrix);

      // Legs & Shoes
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

      const shoeOffL = ag.pose === 'sit' ? 0.44 * sc : -Math.sin(legAngleL) * 0.65 * sc;
      const shoeOffR = ag.pose === 'sit' ? 0.44 * sc : -Math.sin(legAngleR) * 0.65 * sc;
      dummy.position.set(
        basePos.x + sideX * 0.095 * sc + forward.x * shoeOffL,
        footY + 0.04,
        basePos.z + sideZ * 0.095 * sc + forward.z * shoeOffL,
      );
      dummy.rotation.set(0, headingYaw, 0);
      dummy.updateMatrix();
      shoeLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        basePos.x - sideX * 0.095 * sc + forward.x * shoeOffR,
        footY + 0.04,
        basePos.z - sideZ * 0.095 * sc + forward.z * shoeOffR,
      );
      dummy.updateMatrix();
      shoeRInst.setMatrixAt(i, dummy.matrix);
    }

    allInst.forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
    });
  };

  return {
    group,
    update,
    dispose: () => {
      [headGeo, neckGeo, hairGeo, torsoGeo, pelvisGeo, armGeo, handGeo, legGeo, shoeGeo, bagGeo, phoneGeo].forEach((g) => g.dispose());
      [skinMat, hairMat, torsoMat, armMat, legMat, shoeMat, bagMat, phoneMat].forEach((m) => m.dispose());
    },
  };
}
