import * as THREE from 'three';
import { RouteDef, StationDef } from './types';
import { BuiltTrack } from './trackBuilder';
import { ProceduralTexturePack, createStationSignTexture } from './textures';

export interface StationPsdPair {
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
  setStationDoorProgress: (stationIndex: number, progress: number) => void;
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
    metalness: 0.06,
  });
  const platformMat = new THREE.MeshStandardMaterial({
    map: textures.platformMap,
    roughness: 0.72,
    metalness: 0.08,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.36,
  });
  const glassCanopyMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.42,
    roughness: 0.1,
    metalness: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const psdGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.35,
    roughness: 0.08,
    metalness: 0.1,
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

  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();

  route.stations.forEach((st, idx) => {
    const sDist = track.stationDistances[idx];
    track.getPointAndFrame(sDist, 'A', pos, tan, right);
    // Re-center on centerline
    const centerPos = new THREE.Vector3();
    const centerTan = new THREE.Vector3();
    track.centerCurve.getPointAt(THREE.MathUtils.clamp(sDist / track.totalLength, 0.001, 0.999), centerPos);
    track.centerCurve.getTangentAt(THREE.MathUtils.clamp(sDist / track.totalLength, 0.001, 0.999), centerTan).normalize();

    const stGroup = new THREE.Group();
    stGroup.position.copy(centerPos);
    stGroup.lookAt(centerPos.clone().add(centerTan));

    const stLen = 96; // Fits 6-car trainset comfortably
    const lightsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff7ed,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    allLightMats.push(lightsMat);

    // Lower concourse level suspended beneath viaduct
    const concourse = new THREE.Mesh(new THREE.BoxGeometry(20, 3.6, 56), concreteMat);
    concourse.position.set(0, -4.4, 0);
    concourse.receiveShadow = true;
    stGroup.add(concourse);

    // Ground lobby columns & entrance pavilion reaching road side (y=0)
    [-8.5, 8.5].forEach((sx) => {
      const lobbyH = Math.max(4, centerPos.y - 5.5);
      const stairCore = new THREE.Mesh(new THREE.BoxGeometry(3.6, lobbyH, 10), concreteMat);
      stairCore.position.set(sx, -centerPos.y + lobbyH / 2, 0);
      stGroup.add(stairCore);

      // Escalator inclined glass housing
      const esc = new THREE.Mesh(new THREE.BoxGeometry(2.4, lobbyH * 0.92, 12), glassCanopyMat);
      esc.position.set(sx + (sx > 0 ? 1.8 : -1.8), -centerPos.y + lobbyH * 0.55, 8);
      esc.rotation.x = 0.48;
      stGroup.add(esc);
    });

    // Lift glass tower on right side
    const liftH = centerPos.y + 3.2;
    const lift = new THREE.Mesh(new THREE.BoxGeometry(2.8, liftH, 2.8), glassCanopyMat);
    lift.position.set(10.6, -centerPos.y + liftH / 2, -16);
    stGroup.add(lift);
    const liftFrame = new THREE.Mesh(new THREE.BoxGeometry(3.0, liftH, 0.2), steelFrameMat);
    liftFrame.position.set(10.6, -centerPos.y + liftH / 2, -17.45);
    stGroup.add(liftFrame);

    // Side Platforms (left & right of the two elevated tracks, outside ±4.2m)
    const psdPairs: StationPsdPair[] = [];
    const platWidth = 4.6;
    [-1, 1].forEach((side) => {
      const px = side * (4.15 + platWidth / 2);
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

      // Platform Screen Doors (PSD) edge framing & animated sliding glass pairs
      const psdX = side * 4.22;
      for (let z = -38; z <= 38; z += 9.5) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.15, 0.28), steelFrameMat);
        pillar.position.set(psdX, 2.25, z);
        stGroup.add(pillar);

        // Two sliding glass leaves between pillars
        const zCenter = z + 4.75;
        if (zCenter < 42) {
          const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.92, 1.15), psdGlassMat);
          const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.92, 1.15), psdGlassMat);
          leftLeaf.position.set(psdX, 2.14, zCenter - 0.6);
          rightLeaf.position.set(psdX, 2.14, zCenter + 0.6);
          stGroup.add(leftLeaf, rightLeaf);
          psdPairs.push({
            left: leftLeaf,
            right: rightLeaf,
            baseLeftZ: zCenter - 0.6,
            baseRightZ: zCenter + 0.6,
          });
        }
      }

      // Station amenities: waiting benches, CCTV cams, route map totems, commercial kiosk
      [-26, 0, 26].forEach((bz) => {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 3.6), benchMat);
        bench.position.set(px + side * 0.9, 1.44, bz);
        stGroup.add(bench);
      });

      // Ticket gates (AFC) & Ticket Vending Machines (TVM) on platform entry zone
      const gateRow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.1), gateMat);
      gateRow.position.set(px + side * 0.6, 1.68, -42);
      const tvm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.72), tvmMat);
      tvm.position.set(px + side * 1.1, 2.05, -39.5);
      stGroup.add(gateRow, tvm);

      // Commercial retail kiosk on larger stations
      if (st.archetype === 'mall_plaza' || st.archetype === 'cbd_glass' || st.archetype === 'transit_arch') {
        const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 4.5), kioskMat);
        kiosk.position.set(px + side * 1.25, 2.35, 34);
        const kioskSign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 4.3), accentMat);
        kioskSign.position.set(px + side * 0.36, 3.35, 34);
        stGroup.add(kiosk, kioskSign);
      }

      // CCTV tiny housing
      const cctv = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.32), gateMat);
      cctv.position.set(psdX + side * 0.3, 4.95, 14);
      stGroup.add(cctv);

      // Hanging overhead LED lamp bar
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, stLen - 10), lightsMat);
      lamp.position.set(px, 5.42, 0);
      stGroup.add(lamp);
    });

    // Unique Architectural Roof Canopy per archetype!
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
      // Modern futuristic cantilevered glass & dark steel ribs
      const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.55, stLen + 2), roofMat);
      mainRoof.position.set(0, 6.2, 0);
      mainRoof.castShadow = true;
      const skylight = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.62, stLen - 8), glassCanopyMat);
      skylight.position.set(0, 6.26, 0);
      stGroup.add(mainRoof, skylight);
    } else if (st.archetype === 'transit_arch') {
      // Wide arched tubular Jakarta transit canopy
      const archGeo = new THREE.CylinderGeometry(10.6, 10.6, stLen + 2, 16, 1, true, 0, Math.PI);
      archGeo.rotateZ(Math.PI / 2);
      archGeo.rotateY(Math.PI / 2);
      const archRoof = new THREE.Mesh(archGeo, roofMat);
      archRoof.position.set(0, 4.4, 0);
      archRoof.scale.set(1, 0.34, 1);
      stGroup.add(archRoof);
    } else if (st.archetype === 'mall_plaza') {
      // Bright white wave-wing modern canopy (Kelapa Gading / Velodrome aesthetic)
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.38, stLen + 1), roofMat);
        wing.position.set(side * 4.8, 6.1, 0);
        wing.rotation.z = side * 0.14;
        stGroup.add(wing);
      });
    } else {
      // Gabled pitched tropical canopy (suburban Cibubur / TMII / depot)
      [-1, 1].forEach((side) => {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.32, stLen), roofMat);
        slope.position.set(side * 4.6, 6.1, 0);
        slope.rotation.z = side * -0.18;
        stGroup.add(slope);
      });
    }

    // Structural steel portal ribs every 16m
    for (let rz = -42; rz <= 42; rz += 14) {
      [-9.1, 9.1].forEach((rx) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.8, 8), steelFrameMat);
        col.position.set(rx, 3.2, rz);
        stGroup.add(col);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.36, 0.34), steelFrameMat);
      beam.position.set(0, 5.85, rz);
      stGroup.add(beam);
    }

    // Crisp illuminated Station Name Boards facing both ends & platforms
    const signTex = createStationSignTexture(st.name, st.code, route.accentHex, Boolean(st.isExpansion));
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    [-stLen / 2 - 0.1, stLen / 2 + 0.1].forEach((sz, sIdx) => {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.2), signMat);
      sign.position.set(0, 7.2, sz);
      if (sIdx === 0) sign.rotation.y = Math.PI;
      stGroup.add(sign);
    });
    // Platform side signs
    [-1, 1].forEach((side) => {
      const pSign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), signMat);
      pSign.position.set(side * 5.8, 4.4, 0);
      pSign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      stGroup.add(pSign);
    });

    // Perfect stop marker board ("BATAS HENTI")
    const stopBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    stopBoard.position.set(4.5, 2.4, 0);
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

  const setStationDoorProgress = (stationIndex: number, progress: number) => {
    const st = stations[stationIndex];
    if (!st) return;
    const slide = progress * 0.92;
    st.psdPairs.forEach((p) => {
      p.left.position.z = p.baseLeftZ - slide;
      p.right.position.z = p.baseRightZ + slide;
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
