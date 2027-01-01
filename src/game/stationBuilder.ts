import * as THREE from 'three';
import { RouteDef, StationDef } from './types';
import { BuiltTrack } from './trackBuilder';
import { ProceduralTexturePack, createStationSignTexture } from './textures';
import { getTrainsetDoorWorldOffsetsZ } from './trainBuilder';

export interface StationPsdPair {
  side: -1 | 1;
  left: THREE.Object3D;
  right: THREE.Object3D;
  baseLeftZ: number;
  baseRightZ: number;
}

export interface BuiltStation {
  def: StationDef;
  sDistance: number;
  group: THREE.Group;
  psdPairs: StationPsdPair[];
  lightsMat: THREE.MeshStandardMaterial;
}

export interface BuiltStationsBundle {
  group: THREE.Group;
  stations: BuiltStation[];
  setNightFactor: (factor: number) => void;
  setStationDoorProgress: (stationIndex: number, progress: number, platformSide?: -1 | 1 | 'both') => void;
  dispose: () => void;
}

export function buildAllStations(
  route: RouteDef,
  track: BuiltTrack,
  textures: ProceduralTexturePack,
): BuiltStationsBundle {
  const group = new THREE.Group();
  const stations: BuiltStation[] = [];
  const allLightMats: THREE.MeshStandardMaterial[] = [];

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    roughness: 0.85,
    metalness: 0.05,
  });
  const platformMat = new THREE.MeshStandardMaterial({
    map: textures.platformMap,
    roughness: 0.72,
    metalness: 0.08,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.74,
    roughness: 0.34,
  });
  const glassCanopyMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.38,
    roughness: 0.08,
    metalness: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const psdGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.36,
    roughness: 0.06,
    metalness: 0.12,
    depthWrite: false,
  });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.45, roughness: 0.5 });
  const kioskMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.1 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(route.accentHex),
    roughness: 0.38,
    metalness: 0.2,
  });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 });
  const tvmMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.2 });

  // Exact shared door centers matching the default trainset for mathematical PSD alignment!
  const doorCentersZ = getTrainsetDoorWorldOffsetsZ(route.defaultTrain);

  route.stations.forEach((st, idx) => {
    const sDist = track.stationDistances[idx];
    const centerPos = new THREE.Vector3();
    const centerTan = new THREE.Vector3();
    track.centerCurve.getPointAt(THREE.MathUtils.clamp(sDist / track.totalLength, 0.001, 0.999), centerPos);
    track.centerCurve.getTangentAt(THREE.MathUtils.clamp(sDist / track.totalLength, 0.001, 0.999), centerTan);
    // CRITICAL: Keep station strictly LEVEL horizontally (never pitch station on track grades!)
    centerTan.y = 0;
    centerTan.normalize();

    const stGroup = new THREE.Group();
    stGroup.position.copy(centerPos);
    stGroup.lookAt(centerPos.clone().add(centerTan));

    // 114m long platform fits full 6-car PT INKA (100.8m) cleanly inside roof & signs!
    const stLen = 114;
    const lightsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff7ed,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    allLightMats.push(lightsMat);

    // Lower concourse suspended cleanly beneath viaduct slab (never penetrates tracks)
    const concourse = new THREE.Mesh(new THREE.BoxGeometry(20.4, 3.6, 62), concreteMat);
    concourse.position.set(0, -4.5, 0);
    concourse.receiveShadow = true;
    stGroup.add(concourse);

    // Ground entrance stair cores & escalators reaching road side (y=0)
    [-8.9, 8.9].forEach((sx) => {
      const lobbyH = Math.max(4, centerPos.y - 5.5);
      const stairCore = new THREE.Mesh(new THREE.BoxGeometry(3.6, lobbyH, 10), concreteMat);
      stairCore.position.set(sx, -centerPos.y + lobbyH / 2, 0);
      stGroup.add(stairCore);

      const esc = new THREE.Mesh(new THREE.BoxGeometry(2.4, lobbyH * 0.92, 12), glassCanopyMat);
      esc.position.set(sx + (sx > 0 ? 1.9 : -1.9), -centerPos.y + lobbyH * 0.55, 8);
      esc.rotation.x = 0.48;
      stGroup.add(esc);
    });

    // Lift glass tower on right side
    const liftH = centerPos.y + 3.2;
    const lift = new THREE.Mesh(new THREE.BoxGeometry(2.8, liftH, 2.8), glassCanopyMat);
    lift.position.set(11.0, -centerPos.y + liftH / 2, -18);
    stGroup.add(lift);
    const liftFrame = new THREE.Mesh(new THREE.BoxGeometry(3.0, liftH, 0.2), steelFrameMat);
    liftFrame.position.set(11.0, -centerPos.y + liftH / 2, -19.45);
    stGroup.add(liftFrame);

    // Side Platforms (clear outside ±4.20m => 0.225m realistic gap to wide 2.75m train wall!)
    const psdPairs: StationPsdPair[] = [];
    const platWidth = 4.8;
    [-1, 1].forEach((sideNum) => {
      const side = sideNum as -1 | 1;
      const px = side * (4.2 + platWidth / 2);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(platWidth, 0.95, stLen), platformMat);
      deck.position.set(px, 0.72, 0);
      deck.receiveShadow = true;
      stGroup.add(deck);

      // Outer balustrade wall / glass screen
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 2.6, stLen),
        st.archetype === 'cbd_glass' ? glassCanopyMat : steelFrameMat,
      );
      backWall.position.set(px + side * (platWidth / 2 - 0.12), 2.45, 0);
      stGroup.add(backWall);

      // Accent station fascia band
      const fasciaColor = st.isExpansion ? new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 }) : accentMat;
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.45, stLen + 0.4), fasciaColor);
      fascia.position.set(px + side * (platWidth / 2 + 0.04), 5.65, 0);
      stGroup.add(fascia);

      // Continuous PSD header lintel beam along full platform edge
      const psdX = side * 4.24;
      const psdHeader = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, stLen), steelFrameMat);
      psdHeader.position.set(psdX, 3.28, 0);
      stGroup.add(psdHeader);

      // Mathematically aligned Platform Screen Doors (PSD) matching EXACT train door positions!
      doorCentersZ.forEach((zCenter) => {
        // Side frame mullions flanking opening (clear opening width 1.6m > 1.2m train door)
        [-0.95, 0.95].forEach((mo) => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.02, 0.16), steelFrameMat);
          pillar.position.set(psdX, 2.18, zCenter + mo);
          stGroup.add(pillar);
        });

        const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.92, 0.84), psdGlassMat);
        const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.92, 0.84), psdGlassMat);
        leftLeaf.position.set(psdX, 2.14, zCenter - 0.43);
        rightLeaf.position.set(psdX, 2.14, zCenter + 0.43);
        stGroup.add(leftLeaf, rightLeaf);
        psdPairs.push({
          side,
          left: leftLeaf,
          right: rightLeaf,
          baseLeftZ: zCenter - 0.43,
          baseRightZ: zCenter + 0.43,
        });
      });

      // Fixed glass safety screens filling gaps near ends outside door array
      [-51, 51].forEach((ez) => {
        const endScreen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 9.5), psdGlassMat);
        endScreen.position.set(psdX, 2.18, ez);
        stGroup.add(endScreen);
      });

      // Amenities safely kept far back from PSD edge!
      [-32, 0, 32].forEach((bz) => {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 3.6), benchMat);
        bench.position.set(px + side * 1.1, 1.44, bz);
        stGroup.add(bench);
      });

      const gateRow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.1), gateMat);
      gateRow.position.set(px + side * 0.7, 1.68, -50);
      const tvm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.72), tvmMat);
      tvm.position.set(px + side * 1.2, 2.05, -47);
      stGroup.add(gateRow, tvm);

      if (st.archetype === 'mall_plaza' || st.archetype === 'cbd_glass' || st.archetype === 'transit_arch') {
        const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 4.5), kioskMat);
        kiosk.position.set(px + side * 1.35, 2.35, 44);
        const kioskSign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 4.3), accentMat);
        kioskSign.position.set(px + side * 0.46, 3.35, 44);
        stGroup.add(kiosk, kioskSign);
      }

      const cctv = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.32), gateMat);
      cctv.position.set(psdX + side * 0.4, 4.95, 16);
      stGroup.add(cctv);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, stLen - 10), lightsMat);
      lamp.position.set(px, 5.42, 0);
      stGroup.add(lamp);
    });

    // Architectural Roof Canopies (spanning full 114m length cleanly!)
    const roofColor =
      st.archetype === 'cbd_glass'
        ? 0x1e293b
        : st.archetype === 'mall_plaza'
          ? 0xf1f5f9
          : st.archetype === 'transit_arch'
            ? 0x334155
            : st.archetype === 'depot_terminus'
              ? 0x475569
              : 0x3f6212;
    const roofMat = new THREE.MeshStandardMaterial({
      color: roofColor,
      metalness: st.archetype === 'suburban_leafy' ? 0.25 : 0.65,
      roughness: st.archetype === 'suburban_leafy' ? 0.6 : 0.32,
      side: THREE.DoubleSide,
    });

    if (st.archetype === 'cbd_glass') {
      const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.55, stLen + 2), roofMat);
      mainRoof.position.set(0, 6.25, 0);
      mainRoof.castShadow = true;
      const skylight = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.62, stLen - 8), glassCanopyMat);
      skylight.position.set(0, 6.31, 0);
      stGroup.add(mainRoof, skylight);
    } else if (st.archetype === 'transit_arch') {
      const archGeo = new THREE.CylinderGeometry(11.1, 11.1, stLen + 2, 16, 1, true, 0, Math.PI);
      archGeo.rotateZ(Math.PI / 2);
      archGeo.rotateY(Math.PI / 2);
      const archRoof = new THREE.Mesh(archGeo, roofMat);
      archRoof.position.set(0, 4.4, 0);
      archRoof.scale.set(1, 0.34, 1);
      stGroup.add(archRoof);
    } else if (st.archetype === 'mall_plaza') {
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.38, stLen + 1), roofMat);
        wing.position.set(side * 5.0, 6.15, 0);
        wing.rotation.z = side * 0.14;
        stGroup.add(wing);
      });
    } else {
      [-1, 1].forEach((side) => {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.32, stLen), roofMat);
        slope.position.set(side * 4.8, 6.15, 0);
        slope.rotation.z = side * -0.18;
        stGroup.add(slope);
      });
    }

    // Steel Portal Ribs safely outside ±9.3m
    for (let rz = -52; rz <= 52; rz += 17.3) {
      [-9.35, 9.35].forEach((rx) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.9, 8), steelFrameMat);
        col.position.set(rx, 3.25, rz);
        stGroup.add(col);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.36, 0.34), steelFrameMat);
      beam.position.set(0, 5.9, rz);
      stGroup.add(beam);
    }

    // Illuminated Station Name Boards at both ends & platform interior
    const signTex = createStationSignTexture(st.name, st.code, route.accentHex, Boolean(st.isExpansion));
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    [-stLen / 2 - 0.1, stLen / 2 + 0.1].forEach((sz, sIdx) => {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 2.2), signMat);
      sign.position.set(0, 7.25, sz);
      if (sIdx === 0) sign.rotation.y = Math.PI;
      stGroup.add(sign);
    });
    [-1, 1].forEach((side) => {
      const pSign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), signMat);
      pSign.position.set(side * 6.0, 4.4, 0);
      pSign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      stGroup.add(pSign);
    });

    // Clear "BATAS HENTI" stop marker board outside cab window
    const stopBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    stopBoard.position.set(4.65, 2.4, 0);
    stGroup.add(stopBoard);

    group.add(stGroup);
    stations.push({
      def: st,
      sDistance: sDist,
      group: stGroup,
      psdPairs,
      lightsMat,
    });
  });

  const setNightFactor = (factor: number) => {
    const inten = 0.25 + factor * 1.9;
    allLightMats.forEach((m) => {
      m.emissiveIntensity = inten;
    });
  };

  const setStationDoorProgress = (stationIndex: number, progress: number, platformSide: -1 | 1 | 'both' = 'both') => {
    const st = stations[stationIndex];
    if (!st) return;
    const slide = progress * 0.72;
    st.psdPairs.forEach((p) => {
      const active = platformSide === 'both' || p.side === platformSide;
      const d = active ? slide : 0;
      p.left.position.z = p.baseLeftZ - d;
      p.right.position.z = p.baseRightZ + d;
    });
  };

  return {
    group,
    stations,
    setNightFactor,
    setStationDoorProgress,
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
