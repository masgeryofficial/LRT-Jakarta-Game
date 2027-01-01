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

// Cross-section constants (5.20m track centers; wide Hyundai Rotem wall = ±3.975m; PT INKA = ±3.925m)
const STATION_LENGTH = 114;
const STATION_HALF_LEN = STATION_LENGTH / 2;
const CURVE_SEGMENTS = 24;
const SEG_LEN = STATION_LENGTH / CURVE_SEGMENTS; // 4.75m
const SEG_MESH_LEN = SEG_LEN + 0.65; // Overlap prevents hairline gaps on outer radius of tight curves

const PLAT_INNER_EDGE = 4.55; // ~0.58m–0.63m comfortable safety gap from train body sides
const PLAT_WIDTH = 4.80; // Spans ±4.55m .. ±9.35m
const PLAT_CENTER_X = PLAT_INNER_EDGE + PLAT_WIDTH / 2; // ±6.95m
const PLAT_OUTER_X = PLAT_INNER_EDGE + PLAT_WIDTH; // ±9.35m
const PSD_X = 4.60; // Set slightly back from tactile safety edge
const COLUMN_X = 9.70; // Portal ribs cleanly outside outer platform wall
const BENCH_X = 8.15;
const STOP_BOARD_X = 5.00;

export function buildAllStations(
  route: RouteDef,
  track: BuiltTrack,
  textures: ProceduralTexturePack,
): BuiltStationsBundle {
  const group = new THREE.Group();
  const stations: BuiltStation[] = [];
  const allLightMats: THREE.MeshStandardMaterial[] = [];

  const disposableGeos = new Set<THREE.BufferGeometry>();
  const disposableMats = new Set<THREE.Material>();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.add(m);
    return m;
  };

  // Shared PBR Materials
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteMap,
      roughness: 0.85,
      metalness: 0.05,
    }),
  );
  const platformMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.platformMap,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const steelFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.74,
      roughness: 0.34,
    }),
  );
  const glassCanopyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.38,
      roughness: 0.08,
      metalness: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const psdGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.36,
      roughness: 0.06,
      metalness: 0.12,
      depthWrite: false,
    }),
  );
  const benchMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.45, roughness: 0.5 }),
  );
  const kioskMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.1 }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(route.accentHex),
      roughness: 0.38,
      metalness: 0.2,
    }),
  );
  const expansionFasciaMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 }),
  );
  const gateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 }),
  );
  const tvmMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.2 }),
  );
  const stopBoardMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const safetyLineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xeab308 }));

  // Shared Geometries for curved segments & fixtures (low memory & fast draw on Android!)
  const concourseSegGeo = trackGeo(new THREE.BoxGeometry(20.8, 3.6, 21.6));
  const platDeckGeo = trackGeo(new THREE.BoxGeometry(PLAT_WIDTH, 0.95, SEG_MESH_LEN));
  const yellowLineGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.02, SEG_MESH_LEN));
  const backWallGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.6, SEG_MESH_LEN));
  const fasciaGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.45, SEG_MESH_LEN + 0.1));
  const psdHeaderGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.34, SEG_MESH_LEN));
  const lampSegGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.08, SEG_MESH_LEN));

  const mainRoofSegGeo = trackGeo(new THREE.BoxGeometry(21.2, 0.55, SEG_MESH_LEN + 0.2));
  const skylightSegGeo = trackGeo(new THREE.BoxGeometry(9.0, 0.62, SEG_MESH_LEN + 0.15));
  const archRoofSegGeo = trackGeo(
    new THREE.CylinderGeometry(11.6, 11.6, SEG_MESH_LEN + 0.2, 16, 1, true, 0, Math.PI),
  );
  archRoofSegGeo.rotateZ(Math.PI / 2);
  archRoofSegGeo.rotateY(Math.PI / 2);
  const mallWingSegGeo = trackGeo(new THREE.BoxGeometry(10.8, 0.38, SEG_MESH_LEN + 0.2));
  const slopeRoofSegGeo = trackGeo(new THREE.BoxGeometry(11.0, 0.32, SEG_MESH_LEN + 0.2));

  const colGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 5.9, 8));
  const beamGeo = trackGeo(new THREE.BoxGeometry(COLUMN_X * 2 + 0.5, 0.36, 0.34));

  const psdPillarGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.02, 0.16));
  const psdLeafGeo = trackGeo(new THREE.BoxGeometry(0.075, 1.92, 0.84));
  const endScreenSegGeo = trackGeo(new THREE.BoxGeometry(0.08, 2.0, 4.4));

  const benchGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.48, 3.6));
  const gateGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.95, 1.1));
  const tvmGeo = trackGeo(new THREE.BoxGeometry(0.95, 1.75, 0.72));
  const kioskGeo = trackGeo(new THREE.BoxGeometry(1.75, 2.35, 4.5));
  const kioskSignGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.42, 4.3));
  const cctvGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.32));
  const endSignGeo = trackGeo(new THREE.PlaneGeometry(9.6, 2.2));
  const platSignGeo = trackGeo(new THREE.PlaneGeometry(5.2, 1.3));
  const stopBoardGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.42, 0.08));

  // Shared helpers to orient every element strictly horizontally along the spline at arc-length s
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();

  const createLevelFrameGroup = (s: number): { frame: THREE.Group; y: number } => {
    const u = THREE.MathUtils.clamp(s / track.totalLength, 0.0005, 0.9995);
    track.centerCurve.getPointAt(u, tmpPos);
    track.centerCurve.getTangentAt(u, tmpTan);
    // Keep every curved station segment horizontally level (never pitch on track grades)
    tmpTan.y = 0;
    tmpTan.normalize();

    const frame = new THREE.Group();
    frame.position.copy(tmpPos);
    tmpTarget.copy(tmpPos).add(tmpTan);
    frame.lookAt(tmpTarget);
    return { frame, y: tmpPos.y };
  };

  // Exact shared door centers matching the default trainset for mathematical PSD alignment
  const doorCentersZ = getTrainsetDoorWorldOffsetsZ(route.defaultTrain);

  route.stations.forEach((st, idx) => {
    const sDist = track.stationDistances[idx];
    const stGroup = new THREE.Group();
    const psdPairs: StationPsdPair[] = [];

    const lightsMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff7ed,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      }),
    );
    allLightMats.push(lightsMat);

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
    const roofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: roofColor,
        metalness: st.archetype === 'suburban_leafy' ? 0.25 : 0.65,
        roughness: st.archetype === 'suburban_leafy' ? 0.6 : 0.32,
        side: THREE.DoubleSide,
      }),
    );

    const fasciaMat = st.isExpansion ? expansionFasciaMat : accentMat;
    const wallMat = st.archetype === 'cbd_glass' ? glassCanopyMat : steelFrameMat;

    // 1. Curved lower concourse suspended cleanly beneath viaduct slab (3 segments × 21m)
    [-21, 0, 21].forEach((cz) => {
      const { frame } = createLevelFrameGroup(sDist + cz);
      const concourse = new THREE.Mesh(concourseSegGeo, concreteMat);
      concourse.position.set(0, -4.5, 0);
      concourse.receiveShadow = true;
      frame.add(concourse);
      stGroup.add(frame);
    });

    // 2. Ground entrance stair cores, escalators & glass lift tower following curve at sDist
    {
      const { frame, y: centerY } = createLevelFrameGroup(sDist);
      const lobbyH = Math.max(4, centerY - 5.5);
      const stairGeo = trackGeo(new THREE.BoxGeometry(3.6, lobbyH, 10));
      const escGeo = trackGeo(new THREE.BoxGeometry(2.4, lobbyH * 0.92, 12));
      [-9.3, 9.3].forEach((sx) => {
        const stairCore = new THREE.Mesh(stairGeo, concreteMat);
        stairCore.position.set(sx, -centerY + lobbyH / 2, 0);
        frame.add(stairCore);

        const esc = new THREE.Mesh(escGeo, glassCanopyMat);
        esc.position.set(sx + (sx > 0 ? 1.9 : -1.9), -centerY + lobbyH * 0.55, 8);
        esc.rotation.x = 0.48;
        frame.add(esc);
      });
      stGroup.add(frame);
    }

    {
      const { frame, y: liftY } = createLevelFrameGroup(sDist - 18);
      const liftH = liftY + 3.2;
      const lift = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, liftH, 2.8)), glassCanopyMat);
      lift.position.set(11.4, -liftY + liftH / 2, 0);
      const liftFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.0, liftH, 0.2)), steelFrameMat);
      liftFrame.position.set(11.4, -liftY + liftH / 2, -1.45);
      frame.add(lift, liftFrame);
      stGroup.add(frame);
    }

    // 3. 24 Smooth Curved Segments: Side Platforms, Safety Edge, Back Wall, Fascia, PSD Header, Lamps & Roof
    for (let i = 0; i < CURVE_SEGMENTS; i++) {
      const localZ = -STATION_HALF_LEN + (i + 0.5) * SEG_LEN;
      const { frame } = createLevelFrameGroup(sDist + localZ);
      // Tiny alternating offsets prevent z-fighting across overlapping curved segments
      const altY = i % 2 === 0 ? 0 : 0.004;
      const altX = i % 2 === 0 ? 0 : 0.003;

      [-1, 1].forEach((sideNum) => {
        const side = sideNum as -1 | 1;
        const px = side * PLAT_CENTER_X;

        const deck = new THREE.Mesh(platDeckGeo, platformMat);
        deck.position.set(px, 0.72 + altY, 0);
        deck.receiveShadow = true;
        frame.add(deck);

        // Tactile yellow safety strip along ±4.68m (just inside ±4.55m edge)
        const sLine = new THREE.Mesh(yellowLineGeo, safetyLineMat);
        sLine.position.set(side * (PLAT_INNER_EDGE + 0.20), 1.202 + altY, 0);
        frame.add(sLine);

        const backWall = new THREE.Mesh(backWallGeo, wallMat);
        backWall.position.set(side * (PLAT_OUTER_X - 0.12 + altX), 2.45, 0);
        frame.add(backWall);

        const fascia = new THREE.Mesh(fasciaGeo, fasciaMat);
        fascia.position.set(side * (PLAT_OUTER_X + 0.04 + altX), 5.65 + altY, 0);
        frame.add(fascia);

        const psdHeader = new THREE.Mesh(psdHeaderGeo, steelFrameMat);
        psdHeader.position.set(side * (PSD_X + altX), 3.28 + altY, 0);
        frame.add(psdHeader);

        // Continuous curved ceiling LED strips (trimmed slightly from very ends)
        if (i >= 1 && i <= CURVE_SEGMENTS - 2) {
          const lamp = new THREE.Mesh(lampSegGeo, lightsMat);
          lamp.position.set(px, 5.42 + altY, 0);
          frame.add(lamp);
        }
      });

      // Architectural roof canopy segment following curve
      if (st.archetype === 'cbd_glass') {
        const mainRoof = new THREE.Mesh(mainRoofSegGeo, roofMat);
        mainRoof.position.set(0, 6.25 + altY, 0);
        mainRoof.castShadow = true;
        frame.add(mainRoof);

        if (i >= 1 && i <= CURVE_SEGMENTS - 2) {
          const skylight = new THREE.Mesh(skylightSegGeo, glassCanopyMat);
          skylight.position.set(0, 6.31 + altY, 0);
          frame.add(skylight);
        }
      } else if (st.archetype === 'transit_arch') {
        const archRoof = new THREE.Mesh(archRoofSegGeo, roofMat);
        archRoof.position.set(0, 4.4 + altY, 0);
        archRoof.scale.set(1, 0.34, 1);
        frame.add(archRoof);
      } else if (st.archetype === 'mall_plaza') {
        [-1, 1].forEach((side) => {
          const wing = new THREE.Mesh(mallWingSegGeo, roofMat);
          wing.position.set(side * 5.2, 6.15 + altY, 0);
          wing.rotation.z = side * 0.14;
          frame.add(wing);
        });
      } else {
        [-1, 1].forEach((side) => {
          const slope = new THREE.Mesh(slopeRoofSegGeo, roofMat);
          slope.position.set(side * 5.0, 6.15 + altY, 0);
          slope.rotation.z = side * -0.18;
          frame.add(slope);
        });
      }

      stGroup.add(frame);
    }

    // 4. Curved Steel Portal Ribs & Columns cleanly outside outer platform walls (±9.70m)
    for (let k = 0; k <= 6; k++) {
      const rz = -52 + k * (104 / 6);
      const { frame } = createLevelFrameGroup(sDist + rz);
      [-COLUMN_X, COLUMN_X].forEach((rx) => {
        const col = new THREE.Mesh(colGeo, steelFrameMat);
        col.position.set(rx, 3.25, 0);
        frame.add(col);
      });
      const beam = new THREE.Mesh(beamGeo, steelFrameMat);
      beam.position.set(0, 5.9, 0);
      frame.add(beam);
      stGroup.add(frame);
    }

    // 5. Individually Curved Platform Screen Doors (PSD) aligned precisely to each train door arc-length
    doorCentersZ.forEach((zCenter) => {
      const { frame } = createLevelFrameGroup(sDist + zCenter);
      [-1, 1].forEach((sideNum) => {
        const side = sideNum as -1 | 1;
        const px = side * PSD_X;

        [-0.95, 0.95].forEach((mo) => {
          const pillar = new THREE.Mesh(psdPillarGeo, steelFrameMat);
          pillar.position.set(px, 2.18, mo);
          frame.add(pillar);
        });

        const leftLeaf = new THREE.Mesh(psdLeafGeo, psdGlassMat);
        const rightLeaf = new THREE.Mesh(psdLeafGeo, psdGlassMat);
        leftLeaf.position.set(px, 2.14, -0.43);
        rightLeaf.position.set(px, 2.14, 0.43);
        frame.add(leftLeaf, rightLeaf);

        psdPairs.push({
          side,
          left: leftLeaf,
          right: rightLeaf,
          baseLeftZ: -0.43,
          baseRightZ: 0.43,
        });
      });
      stGroup.add(frame);
    });

    // Fixed curved end safety glass screens filling space strictly outside outermost PSD pillar (±48.13m)
    [-54.8, -50.5, 50.5, 54.8].forEach((ez) => {
      const { frame } = createLevelFrameGroup(sDist + ez);
      [-1, 1].forEach((sideNum) => {
        const endScreen = new THREE.Mesh(endScreenSegGeo, psdGlassMat);
        endScreen.position.set(sideNum * PSD_X, 2.18, 0);
        frame.add(endScreen);
      });
      stGroup.add(frame);
    });

    // 6. Curved Platform Furniture (Benches, AFC Gates, TVMs, Kiosks, CCTV)
    [-32, 0, 32].forEach((bz) => {
      const { frame } = createLevelFrameGroup(sDist + bz);
      [-1, 1].forEach((sideNum) => {
        const bench = new THREE.Mesh(benchGeo, benchMat);
        bench.position.set(sideNum * BENCH_X, 1.44, 0);
        frame.add(bench);
      });
      stGroup.add(frame);
    });

    {
      const { frame } = createLevelFrameGroup(sDist - 50);
      [-1, 1].forEach((sideNum) => {
        const gateRow = new THREE.Mesh(gateGeo, gateMat);
        gateRow.position.set(sideNum * 7.65, 1.68, 0);
        frame.add(gateRow);
      });
      stGroup.add(frame);
    }
    {
      const { frame } = createLevelFrameGroup(sDist - 47);
      [-1, 1].forEach((sideNum) => {
        const tvm = new THREE.Mesh(tvmGeo, tvmMat);
        tvm.position.set(sideNum * 8.15, 2.05, 0);
        frame.add(tvm);
      });
      stGroup.add(frame);
    }

    if (st.archetype === 'mall_plaza' || st.archetype === 'cbd_glass' || st.archetype === 'transit_arch') {
      const { frame } = createLevelFrameGroup(sDist + 44);
      [-1, 1].forEach((sideNum) => {
        const kiosk = new THREE.Mesh(kioskGeo, kioskMat);
        kiosk.position.set(sideNum * 8.30, 2.35, 0);
        const kioskSign = new THREE.Mesh(kioskSignGeo, accentMat);
        kioskSign.position.set(sideNum * 7.41, 3.35, 0);
        frame.add(kiosk, kioskSign);
      });
      stGroup.add(frame);
    }

    {
      const { frame } = createLevelFrameGroup(sDist + 16);
      [-1, 1].forEach((sideNum) => {
        const cctv = new THREE.Mesh(cctvGeo, gateMat);
        cctv.position.set(sideNum * (PSD_X + 0.40), 4.95, 0);
        frame.add(cctv);
      });
      stGroup.add(frame);
    }

    // 7. Illuminated Station Name Boards oriented along tangent at both ends & platform center
    const signTex = createStationSignTexture(st.name, st.code, route.accentHex, Boolean(st.isExpansion));
    const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
    [-STATION_HALF_LEN - 0.15, STATION_HALF_LEN + 0.15].forEach((sz, sIdx) => {
      const { frame } = createLevelFrameGroup(sDist + sz);
      const sign = new THREE.Mesh(endSignGeo, signMat);
      sign.position.set(0, 7.25, 0);
      if (sIdx === 0) sign.rotation.y = Math.PI;
      frame.add(sign);
      stGroup.add(frame);
    });

    {
      const { frame } = createLevelFrameGroup(sDist);
      [-1, 1].forEach((side) => {
        const pSign = new THREE.Mesh(platSignGeo, signMat);
        pSign.position.set(side * 6.50, 4.4, 0);
        pSign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        frame.add(pSign);

        // Clear "BATAS HENTI" stop marker board positioned safely clear at ±5.00m
        const stopBoard = new THREE.Mesh(stopBoardGeo, stopBoardMat);
        stopBoard.position.set(side * STOP_BOARD_X, 2.4, 0);
        frame.add(stopBoard);
      });
      stGroup.add(frame);
    }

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

  const setStationDoorProgress = (
    stationIndex: number,
    progress: number,
    platformSide: -1 | 1 | 'both' = 'both',
  ) => {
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
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
