import * as THREE from 'three';
import { GraphicsQuality, RouteDef, StationDef } from './types';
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
  setGraphicsQuality: (quality: GraphicsQuality, isSoftwareGl?: boolean) => void;
  setStationDoorProgress: (stationIndex: number, progress: number, platformSide?: -1 | 1 | 'both') => void;
  dispose: () => void;
}

// Cross-section constants (5.20m track centers; wide Hyundai Rotem wall = ±3.975m; PT INKA = ±3.925m)
const STATION_LENGTH = 114;
const STATION_HALF_LEN = STATION_LENGTH / 2;
const CURVE_SEGMENTS = 24;
const SEG_LEN = STATION_LENGTH / CURVE_SEGMENTS; // 4.75m
const SEG_MESH_LEN = SEG_LEN + 0.85; // Generous overlap eliminates hairline gaps on tight curves

const PLAT_INNER_EDGE = 4.55; // ~0.58m–0.63m comfortable safety gap from train body sides
const PLAT_WIDTH = 4.80; // Spans ±4.55m .. ±9.35m
const PLAT_CENTER_X = PLAT_INNER_EDGE + PLAT_WIDTH / 2; // ±6.95m
const PLAT_OUTER_X = PLAT_INNER_EDGE + PLAT_WIDTH; // ±9.35m
const PSD_X = 4.60; // Set slightly back from tactile safety edge
const COLUMN_X = 9.70; // Portal ribs cleanly outside outer platform wall
const BENCH_X = 8.15;
const STOP_BOARD_X = 5.00;

interface Placement {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale?: THREE.Vector3;
  color?: number;
}

/**
 * High-performance InstancedMesh Curved Station Builder:
 * Preserves the full 24-segment curved architecture, ~0.58-0.63m train clearance,
 * exact PSD alignment, and all 5 station archetypes — while collapsing ~5,500+
 * individual meshes down to ~25 batched draw calls for buttery PC & Android FPS!
 */
export function buildAllStations(
  route: RouteDef,
  track: BuiltTrack,
  textures: ProceduralTexturePack,
): BuiltStationsBundle {
  const group = new THREE.Group();
  const stations: BuiltStation[] = [];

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

  // Shared lightweight PBR Materials (MeshStandardMaterial avoids heavy physical glass shader overhead on Android!)
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteMap,
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  const platformMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.platformMap,
      roughness: 0.24,
      metalness: 0.22,
      envMapIntensity: 1.55,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  const steelFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.78,
      roughness: 0.28,
    }),
  );
  const glassCanopyStdMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.26,
      roughness: 0.04,
      metalness: 0.24,
      envMapIntensity: 1.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const glassCanopyPhysMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9f0ff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.03,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.96,
      envMapIntensity: 2.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const psdGlassStdMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.25,
      roughness: 0.03,
      metalness: 0.22,
      envMapIntensity: 1.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const psdGlassPhysMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf4ff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.02,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 0.98,
      envMapIntensity: 2.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const psdGlassLeafMeshes: THREE.Mesh[] = [];
  const glassCanopyInstMeshes: THREE.InstancedMesh[] = [];
  const psdEndGlassInstMeshes: THREE.InstancedMesh[] = [];
  const psdTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16202e, metalness: 0.82, roughness: 0.24 }),
  );
  const psdSafetyBandMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  const benchMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.36 }),
  );
  const kioskMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.25,
      metalness: 0.65,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(route.accentHex),
      roughness: 0.35,
      metalness: 0.22,
    }),
  );
  const fasciaBatchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.26,
      metalness: 0.62,
    }),
  );
  const endPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.42,
      metalness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  const roofBatchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.62,
      roughness: 0.30,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  const gateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 }),
  );
  const tvmMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.2 }),
  );
  const stopBoardMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const safetyLineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xeab308,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const sharedLightsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xeef6ff,
      emissiveIntensity: 0.42,
      roughness: 0.22,
    }),
  );

  // Batch placement lists
  const platDecks: Placement[] = [];
  const yellowLines: Placement[] = [];
  const backWallsGlass: Placement[] = [];
  const backWallsSolid: Placement[] = [];
  const fascias: Placement[] = [];
  const psdHeaders: Placement[] = [];
  const lamps: Placement[] = [];
  const concourses: Placement[] = [];
  const stairs: Placement[] = [];
  const escalators: Placement[] = [];
  const lifts: Placement[] = [];
  const liftFrames: Placement[] = [];
  const columns: Placement[] = [];
  const beams: Placement[] = [];
  const psdPillars: Placement[] = [];
  const endScreens: Placement[] = [];
  const endScreenRails: Placement[] = [];
  const endScreenBands: Placement[] = [];
  const benches: Placement[] = [];
  const gates: Placement[] = [];
  const tvms: Placement[] = [];
  const kiosks: Placement[] = [];
  const kioskSigns: Placement[] = [];
  const cctvs: Placement[] = [];
  const stopBoards: Placement[] = [];
  const backWallMullions: Placement[] = [];
  const backWallRails: Placement[] = [];
  const endBalCurbs: Placement[] = [];
  const endBalGlass: Placement[] = [];
  const endBalFrames: Placement[] = [];
  const endUnderAprons: Placement[] = [];
  const innerSkirts: Placement[] = [];
  const endWingPanels: Placement[] = [];
  const endWingGlass: Placement[] = [];
  const endWingFrames: Placement[] = [];
  const endWingMullions: Placement[] = [];
  const endCornerSeals: Placement[] = [];
  const cbdRoofs: Placement[] = [];
  const cbdSkylights: Placement[] = [];
  const archRoofs: Placement[] = [];
  const mallWings: Placement[] = [];
  const slopeRoofs: Placement[] = [];

  // Shared Geometries
  const concourseSegGeo = trackGeo(new THREE.BoxGeometry(20.8, 3.6, 21.6));
  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const platDeckGeo = trackGeo(new THREE.BoxGeometry(PLAT_WIDTH, 0.95, SEG_MESH_LEN));
  const yellowLineGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.032, SEG_MESH_LEN));
  const backWallGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.6, SEG_MESH_LEN));
  const fasciaGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.45, SEG_MESH_LEN + 0.1));
  const psdHeaderGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.34, SEG_MESH_LEN));
  const lampSegGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.08, SEG_MESH_LEN));

  const mainRoofSegGeo = trackGeo(new THREE.BoxGeometry(21.2, 0.55, SEG_MESH_LEN + 0.2));
  const skylightSegGeo = trackGeo(new THREE.BoxGeometry(9.0, 0.62, SEG_MESH_LEN + 0.15));
  const archRoofSegGeo = trackGeo(
    new THREE.CylinderGeometry(11.6, 11.6, SEG_MESH_LEN + 0.2, 12, 1, true, 0, Math.PI),
  );
  archRoofSegGeo.rotateZ(Math.PI / 2);
  archRoofSegGeo.rotateY(Math.PI / 2);
  const mallWingSegGeo = trackGeo(new THREE.BoxGeometry(10.8, 0.38, SEG_MESH_LEN + 0.2));
  const slopeRoofSegGeo = trackGeo(new THREE.BoxGeometry(11.0, 0.32, SEG_MESH_LEN + 0.2));

  const colGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 5.9, 6));
  const beamGeo = trackGeo(new THREE.BoxGeometry(COLUMN_X * 2 + 0.5, 0.36, 0.34));

  const psdPillarGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.02, 0.16));
  const psdLeafGeo = trackGeo(new THREE.BoxGeometry(0.075, 1.92, 0.84));
  const endScreenSegGeo = trackGeo(new THREE.BoxGeometry(0.08, 1.96, 1.0));
  const endScreenRailGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.09, 1.0));
  const endScreenBandGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.055, 1.0));

  const benchGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.46, 3.6));
  const gateGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.95, 1.1));
  const tvmGeo = trackGeo(new THREE.BoxGeometry(0.55, 1.72, 0.68));
  const kioskGeo = trackGeo(new THREE.BoxGeometry(0.62, 2.18, 3.6));
  const kioskSignGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.28, 3.4));
  const cctvGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.32));
  const endSignGeo = trackGeo(new THREE.PlaneGeometry(9.6, 2.2));
  const platSignGeo = trackGeo(new THREE.PlaneGeometry(5.2, 1.3));
  const stopBoardGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.42, 0.08));
  const backMullionGeo = trackGeo(new THREE.BoxGeometry(0.12, 2.62, 0.12));
  const backRailGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.11, SEG_MESH_LEN));
  const endBalCurbGeo = trackGeo(new THREE.BoxGeometry(PLAT_WIDTH, 0.72, 0.24));
  const endBalGlassGeo = trackGeo(new THREE.BoxGeometry(PLAT_WIDTH - 0.18, 0.94, 0.06));
  const endBalRailGeo = trackGeo(new THREE.BoxGeometry(PLAT_WIDTH + 0.04, 0.08, 0.16));
  const endUnderApronGeo = trackGeo(new THREE.BoxGeometry(PLAT_WIDTH, 1.12, 0.26));
  const innerSkirtGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.80, SEG_MESH_LEN));
  const endWingSegLen = 2.95;
  const endWingPanelGeo = trackGeo(new THREE.BoxGeometry(0.24, 2.02, endWingSegLen));
  const endWingGlassGeo = trackGeo(new THREE.BoxGeometry(0.08, 1.24, endWingSegLen - 0.08));
  const endWingRailGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.11, endWingSegLen));
  const endWingMullionGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.42, 0.14));
  const endCornerSealGeo = trackGeo(new THREE.BoxGeometry(0.46, 2.52, 0.28));

  // Math helpers for level curved frame transforms
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpLocalVec = new THREE.Vector3();
  const tmpTilt = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const UP = new THREE.Vector3(0, 1, 0);

  const sampleLevelFrame = (s: number): { pos: THREE.Vector3; quat: THREE.Quaternion; y: number } => {
    const u = THREE.MathUtils.clamp(s / track.totalLength, 0.0005, 0.9995);
    track.centerCurve.getPointAt(u, tmpPos);
    track.centerCurve.getTangentAt(u, tmpTan);
    tmpTan.y = 0;
    tmpTan.normalize();
    tmpTarget.copy(tmpPos).add(tmpTan);
    tmpMat.lookAt(tmpTarget, tmpPos, UP);
    tmpQuat.setFromRotationMatrix(tmpMat);
    return { pos: tmpPos.clone(), quat: tmpQuat.clone(), y: tmpPos.y };
  };

  const pushPlacement = (
    list: Placement[],
    framePos: THREE.Vector3,
    frameQuat: THREE.Quaternion,
    lx: number,
    ly: number,
    lz: number,
    opts?: { rotX?: number; rotZ?: number; scale?: THREE.Vector3; color?: number },
  ) => {
    tmpLocalVec.set(lx, ly, lz).applyQuaternion(frameQuat).add(framePos);
    const q = frameQuat.clone();
    if (opts?.rotX || opts?.rotZ) {
      tmpEuler.set(opts.rotX ?? 0, 0, opts.rotZ ?? 0);
      tmpTilt.setFromEuler(tmpEuler);
      q.multiply(tmpTilt);
    }
    list.push({
      pos: tmpLocalVec.clone(),
      quat: q,
      scale: opts?.scale,
      color: opts?.color,
    });
  };

  const buildInst = (
    list: Placement[],
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    receiveShadow = false,
    renderOrder = 0,
  ): THREE.InstancedMesh | null => {
    if (list.length === 0) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.receiveShadow = receiveShadow;
    im.renderOrder = renderOrder;
    const m = new THREE.Matrix4();
    const sOne = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();
    let hasColors = false;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      m.compose(it.pos, it.quat, it.scale ?? sOne);
      im.setMatrixAt(i, m);
      if (it.color !== undefined) {
        col.setHex(it.color);
        im.setColorAt(i, col);
        hasColors = true;
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (hasColors && im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
    return im;
  };

  const routeAccentHex = new THREE.Color(route.accentHex).getHex();
  const doorCentersZ = getTrainsetDoorWorldOffsetsZ(route.defaultTrain);

  route.stations.forEach((st, idx) => {
    const sDist = track.stationDistances[idx];
    const stGroup = new THREE.Group();
    const psdPairs: StationPsdPair[] = [];

    // Unified modern architectural glass-and-steel station styling across ALL LRT Jakarta & Jabodebek stations
    const roofColor = st.isExpansion ? 0x5c6b7a : 0x6b7c8d;
    const fasciaHex = 0x94a3b8;

    // 1. Curved lower concourse (3 segments × 21m)
    [-21, 0, 21].forEach((cz) => {
      const fr = sampleLevelFrame(sDist + cz);
      pushPlacement(concourses, fr.pos, fr.quat, 0, -4.5, 0);
    });

    // 2. Ground entrance stair cores, escalators & glass lift tower
    {
      const fr = sampleLevelFrame(sDist);
      const lobbyH = Math.max(4, fr.y - 5.5);
      [-9.3, 9.3].forEach((sx) => {
        pushPlacement(stairs, fr.pos, fr.quat, sx, -fr.y + lobbyH / 2, 0, {
          scale: new THREE.Vector3(3.6, lobbyH, 10),
        });
        pushPlacement(escalators, fr.pos, fr.quat, sx + (sx > 0 ? 1.9 : -1.9), -fr.y + lobbyH * 0.55, 8, {
          rotX: 0.48,
          scale: new THREE.Vector3(2.4, lobbyH * 0.92, 12),
        });
      });
    }
    {
      const fr = sampleLevelFrame(sDist - 18);
      const liftH = fr.y + 3.2;
      pushPlacement(lifts, fr.pos, fr.quat, 11.4, -fr.y + liftH / 2, 0, {
        scale: new THREE.Vector3(2.8, liftH, 2.8),
      });
      pushPlacement(liftFrames, fr.pos, fr.quat, 11.4, -fr.y + liftH / 2, -1.45, {
        scale: new THREE.Vector3(3.0, liftH, 0.2),
      });
    }

    // 3. 24 Smooth Curved Segments pushed into batched InstancedMesh lists
    for (let i = 0; i < CURVE_SEGMENTS; i++) {
      const localZ = -STATION_HALF_LEN + (i + 0.5) * SEG_LEN;
      const fr = sampleLevelFrame(sDist + localZ);
      const altY = i % 2 === 0 ? 0 : 0.016;
      const altX = i % 2 === 0 ? 0 : 0.012;

      [-1, 1].forEach((sideNum) => {
        const side = sideNum as -1 | 1;
        const px = side * PLAT_CENTER_X;

        pushPlacement(platDecks, fr.pos, fr.quat, px, 0.72 + altY, 0);
        // Under-platform inner grey skirt sealing the hollow edge gap above the concrete viaduct deck
        pushPlacement(innerSkirts, fr.pos, fr.quat, side * (PLAT_INNER_EDGE + 0.09), -0.14 + altY, 0);
        // Double crisp yellow safety edge lines (inner PSD side + outer glass balustrade side)
        pushPlacement(yellowLines, fr.pos, fr.quat, side * (PLAT_INNER_EDGE + 0.20), 1.216 + altY, 0);
        pushPlacement(yellowLines, fr.pos, fr.quat, side * (PLAT_OUTER_X - 0.34), 1.216 + altY, 0);

        // Full framed outer glass curtain wall so city skyline gleams through cleanly on ALL stations
        const outerX = side * (PLAT_OUTER_X - 0.12 + altX);
        pushPlacement(backWallsGlass, fr.pos, fr.quat, outerX, 2.48, 0);
        pushPlacement(backWallRails, fr.pos, fr.quat, outerX, 1.38, 0);
        pushPlacement(backWallRails, fr.pos, fr.quat, outerX, 1.98, 0);
        pushPlacement(backWallRails, fr.pos, fr.quat, outerX, 3.74, 0);
        pushPlacement(backWallMullions, fr.pos, fr.quat, outerX, 2.50, -SEG_LEN * 0.5);

        pushPlacement(fascias, fr.pos, fr.quat, side * (PLAT_OUTER_X + 0.04 + altX), 5.95 + altY, 0, {
          color: fasciaHex,
        });
        pushPlacement(psdHeaders, fr.pos, fr.quat, side * (PSD_X + altX), 3.24 + altY, 0);

        // Bright cool-white linear LED canopy lighting (center strip + outer wall cove + inner soffit strip)
        if (i >= 1 && i <= CURVE_SEGMENTS - 2) {
          pushPlacement(lamps, fr.pos, fr.quat, px, 5.66 + altY, 0);
          pushPlacement(lamps, fr.pos, fr.quat, side * (PLAT_OUTER_X - 0.24 + altX), 3.66 + altY, 0, {
            scale: new THREE.Vector3(0.45, 0.8, 1),
          });
          pushPlacement(lamps, fr.pos, fr.quat, side * (PSD_X + 0.45 + altX), 5.66 + altY, 0, {
            scale: new THREE.Vector3(0.5, 0.9, 1),
          });
        }
      });

      // Sleek uniform modern cantilevered flat-beam canopy with central glazed skylight ribbon
      pushPlacement(cbdRoofs, fr.pos, fr.quat, 0, 6.24 + altY, 0, { color: roofColor });
      if (i >= 1 && i <= CURVE_SEGMENTS - 2) {
        pushPlacement(cbdSkylights, fr.pos, fr.quat, 0, 6.38 + altY, 0);
      }
    }

    // Platform-end architectural safety parapet + under-platform grey apron + framed glass wing-walls
    [-STATION_HALF_LEN, STATION_HALF_LEN].forEach((endZ) => {
      const endSign = endZ < 0 ? -1 : 1;
      const fr = sampleLevelFrame(sDist + endZ);
      [-1, 1].forEach((sideNum) => {
        const side = sideNum as -1 | 1;
        const cx = side * PLAT_CENTER_X;
        pushPlacement(endBalCurbs, fr.pos, fr.quat, cx, 1.56, 0);
        pushPlacement(endUnderAprons, fr.pos, fr.quat, cx, -0.31, 0);
        pushPlacement(endBalFrames, fr.pos, fr.quat, cx, 1.94, 0);
        pushPlacement(endBalGlass, fr.pos, fr.quat, cx, 2.43, 0);
        pushPlacement(endBalFrames, fr.pos, fr.quat, cx, 2.94, 0);
        // 4 vertical steel balustrade posts framing 3 crisp glass bays across the platform width
        for (let bp = 0; bp <= 3; bp++) {
          const postX = side * (PLAT_INNER_EDGE + 0.08 + (bp / 3) * (PLAT_WIDTH - 0.16));
          pushPlacement(endBalFrames, fr.pos, fr.quat, postX, 2.44, 0, {
            scale: new THREE.Vector3(0.11 / (PLAT_WIDTH + 0.04), 1.04 / 0.08, 0.14 / 0.16),
          });
        }
        // Corner seal bridging PSD edge, platform curb, and viaduct parapet (zero pinhole gap!)
        pushPlacement(endCornerSeals, fr.pos, fr.quat, side * 4.74, 0.68, 0);

        // Framed glass + grey lower panel transition wing-walls sealing both left/right ends onto the viaduct barriers
        const wingX = side * 4.86;
        [1.45, 4.25].forEach((ext) => {
          const wFr = sampleLevelFrame(sDist + endZ + endSign * ext);
          pushPlacement(endWingPanels, wFr.pos, wFr.quat, wingX, 0.56, 0);
          pushPlacement(endWingFrames, wFr.pos, wFr.quat, wingX, 1.60, 0);
          pushPlacement(endWingGlass, wFr.pos, wFr.quat, wingX, 2.24, 0);
          pushPlacement(endWingFrames, wFr.pos, wFr.quat, wingX, 2.90, 0);
        });
        [0.05, 2.85, 5.65].forEach((mExt) => {
          const mFr = sampleLevelFrame(sDist + endZ + endSign * mExt);
          pushPlacement(endWingMullions, mFr.pos, mFr.quat, wingX, 2.24, 0);
        });
      });
    });

    // 4. Curved Steel Portal Ribs & Columns cleanly outside outer platform walls (±9.70m)
    for (let k = 0; k <= 6; k++) {
      const rz = -52 + k * (104 / 6);
      const fr = sampleLevelFrame(sDist + rz);
      [-COLUMN_X, COLUMN_X].forEach((rx) => {
        pushPlacement(columns, fr.pos, fr.quat, rx, 3.25, 0);
      });
      pushPlacement(beams, fr.pos, fr.quat, 0, 5.9, 0);
    }

    // 5. PSD pillars batched + lightweight sliding door leaves per curved doorway
    doorCentersZ.forEach((zCenter) => {
      const fr = sampleLevelFrame(sDist + zCenter);
      const doorFrame = new THREE.Group();
      doorFrame.position.copy(fr.pos);
      doorFrame.quaternion.copy(fr.quat);

      [-1, 1].forEach((sideNum) => {
        const side = sideNum as -1 | 1;
        const px = side * PSD_X;

        [-0.95, 0.95].forEach((mo) => {
          pushPlacement(psdPillars, fr.pos, fr.quat, px, 2.18, mo);
        });

        const buildFramedPsdLeaf = (baseZ: number): THREE.Group => {
          const leafGrp = new THREE.Group();
          const glass = new THREE.Mesh(psdLeafGeo, psdGlassStdMat);
          glass.renderOrder = 4;
          psdGlassLeafMeshes.push(glass);

          const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.08, 0.86)), psdTrimMat);
          topRail.position.y = 0.94;
          const botRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.14, 0.86)), psdTrimMat);
          botRail.position.y = -0.92;
          const centerMullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 1.92, 0.055)), psdTrimMat);
          centerMullion.position.z = baseZ < 0 ? 0.40 : -0.40;
          const safetyStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.105, 0.05, 0.78)), psdSafetyBandMat);
          safetyStripe.position.y = -0.18;

          leafGrp.add(glass, topRail, botRail, centerMullion, safetyStripe);
          leafGrp.position.set(px, 2.14, baseZ);
          return leafGrp;
        };

        const leftLeaf = buildFramedPsdLeaf(-0.43);
        const rightLeaf = buildFramedPsdLeaf(0.43);
        doorFrame.add(leftLeaf, rightLeaf);

        psdPairs.push({
          side,
          left: leftLeaf,
          right: rightLeaf,
          baseLeftZ: -0.43,
          baseRightZ: 0.43,
        });
      });
      stGroup.add(doorFrame);
    });

    // Continuous fixed platform safety glass panels sealing EVERY gap between PSD doorways (-57m .. +57m)
    const sortedDoors = [...doorCentersZ].sort((a, b) => a - b);
    const fixedSpans: Array<[number, number]> = [];
    let spanCursor = -STATION_HALF_LEN;
    const DOOR_BAY_HALF = 0.95;
    for (const dz of sortedDoors) {
      const gapEnd = dz - DOOR_BAY_HALF;
      if (gapEnd - spanCursor > 0.12) {
        fixedSpans.push([spanCursor, gapEnd]);
      }
      spanCursor = Math.max(spanCursor, dz + DOOR_BAY_HALF);
    }
    if (STATION_HALF_LEN - spanCursor > 0.12) {
      fixedSpans.push([spanCursor, STATION_HALF_LEN]);
    }

    fixedSpans.forEach(([zA, zB]) => {
      const totalSpan = zB - zA;
      const subCount = Math.max(1, Math.round(totalSpan / 2.2));
      const subLen = totalSpan / subCount;
      for (let sIdx = 0; sIdx < subCount; sIdx++) {
        const zMid = zA + (sIdx + 0.5) * subLen;
        const fr = sampleLevelFrame(sDist + zMid);
        const segScale = new THREE.Vector3(1, 1, subLen + 0.08);
        [-1, 1].forEach((sideNum) => {
          const px = sideNum * PSD_X;
          pushPlacement(endScreens, fr.pos, fr.quat, px, 2.18, 0, { scale: segScale });
          pushPlacement(endScreenRails, fr.pos, fr.quat, px, 3.16, 0, { scale: segScale });
          pushPlacement(endScreenRails, fr.pos, fr.quat, px, 1.24, 0, { scale: segScale });
          pushPlacement(endScreenBands, fr.pos, fr.quat, px, 1.96, 0, { scale: segScale });
        });
        if (sIdx > 0) {
          const jointZ = zA + sIdx * subLen;
          const jFr = sampleLevelFrame(sDist + jointZ);
          [-1, 1].forEach((sideNum) => {
            pushPlacement(psdPillars, jFr.pos, jFr.quat, sideNum * PSD_X, 2.18, 0);
          });
        }
      }
    });
    // Outer station-end corner mullions sealing platform tips cleanly
    [-STATION_HALF_LEN, STATION_HALF_LEN].forEach((tipZ) => {
      const fr = sampleLevelFrame(sDist + tipZ);
      [-1, 1].forEach((sideNum) => {
        pushPlacement(psdPillars, fr.pos, fr.quat, sideNum * PSD_X, 2.18, 0);
      });
    });

    // 6. Platform furniture batched
    [-32, 0, 32].forEach((bz) => {
      const fr = sampleLevelFrame(sDist + bz);
      [-1, 1].forEach((sideNum) => {
        pushPlacement(benches, fr.pos, fr.quat, sideNum * BENCH_X, 1.44, 0);
      });
    });
    {
      const fr = sampleLevelFrame(sDist - 50);
      [-1, 1].forEach((sideNum) => pushPlacement(gates, fr.pos, fr.quat, sideNum * 7.65, 1.68, 0));
    }
    {
      const fr = sampleLevelFrame(sDist - 47);
      [-1, 1].forEach((sideNum) => pushPlacement(tvms, fr.pos, fr.quat, sideNum * (PLAT_OUTER_X - 0.56), 2.04, 0));
    }
    if (st.archetype === 'mall_plaza' || st.archetype === 'cbd_glass' || st.archetype === 'transit_arch') {
      // Slim modern dark-framed glass kiosk tucked flush against the outer glass wall (never blocks walkway!)
      const fr = sampleLevelFrame(sDist + 42);
      [-1, 1].forEach((sideNum) => {
        pushPlacement(kiosks, fr.pos, fr.quat, sideNum * (PLAT_OUTER_X - 0.52), 2.28, 0);
        pushPlacement(kioskSigns, fr.pos, fr.quat, sideNum * (PLAT_OUTER_X - 0.85), 3.12, 0);
      });
    }
    {
      const fr = sampleLevelFrame(sDist + 16);
      [-1, 1].forEach((sideNum) => pushPlacement(cctvs, fr.pos, fr.quat, sideNum * (PSD_X + 0.40), 4.95, 0));
    }

    // 7. Station Name Signs (unique texture per station) + batched STOP markers
    const signTex = createStationSignTexture(st.name, st.code, route.accentHex, Boolean(st.isExpansion));
    const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
    [-STATION_HALF_LEN - 0.15, STATION_HALF_LEN + 0.15].forEach((sz, sIdx) => {
      const fr = sampleLevelFrame(sDist + sz);
      const sign = new THREE.Mesh(endSignGeo, signMat);
      const gSign = new THREE.Group();
      gSign.position.copy(fr.pos);
      gSign.quaternion.copy(fr.quat);
      sign.position.set(0, 7.25, 0);
      if (sIdx === 0) sign.rotation.y = Math.PI;
      gSign.add(sign);
      stGroup.add(gSign);
    });
    {
      const fr = sampleLevelFrame(sDist);
      const gCenter = new THREE.Group();
      gCenter.position.copy(fr.pos);
      gCenter.quaternion.copy(fr.quat);
      [-1, 1].forEach((side) => {
        const pSign = new THREE.Mesh(platSignGeo, signMat);
        pSign.position.set(side * 6.50, 4.4, 0);
        pSign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        gCenter.add(pSign);
        pushPlacement(stopBoards, fr.pos, fr.quat, side * STOP_BOARD_X, 2.4, 0);
      });
      stGroup.add(gCenter);
    }

    group.add(stGroup);
    stations.push({
      def: st,
      sDistance: sDist,
      group: stGroup,
      psdPairs,
      lightsMat: sharedLightsMat,
    });
  });

  // Flush ALL curved station geometry in ~24 GPU-friendly InstancedMesh draw calls!
  buildInst(concourses, concourseSegGeo, concreteMat, true);
  buildInst(stairs, unitBoxGeo, concreteMat);
  const escIm = buildInst(escalators, unitBoxGeo, glassCanopyStdMat, false, 3);
  const liftIm = buildInst(lifts, unitBoxGeo, glassCanopyStdMat, false, 3);
  buildInst(liftFrames, unitBoxGeo, steelFrameMat);

  buildInst(platDecks, platDeckGeo, platformMat, true);
  buildInst(yellowLines, yellowLineGeo, safetyLineMat);
  const backGlassIm = buildInst(backWallsGlass, backWallGeo, glassCanopyStdMat, false, 3);
  buildInst(backWallsSolid, backWallGeo, steelFrameMat);
  buildInst(backWallMullions, backMullionGeo, psdTrimMat);
  buildInst(backWallRails, backRailGeo, psdTrimMat);
  buildInst(endBalCurbs, endBalCurbGeo, endPanelMat, true);
  buildInst(endUnderAprons, endUnderApronGeo, endPanelMat, true);
  buildInst(innerSkirts, innerSkirtGeo, endPanelMat);
  buildInst(endWingPanels, endWingPanelGeo, endPanelMat, true);
  buildInst(endCornerSeals, endCornerSealGeo, endPanelMat);
  const endBalGlassIm = buildInst(endBalGlass, endBalGlassGeo, glassCanopyStdMat, false, 4);
  const endWingGlassIm = buildInst(endWingGlass, endWingGlassGeo, glassCanopyStdMat, false, 4);
  buildInst(endBalFrames, endBalRailGeo, psdTrimMat);
  buildInst(endWingFrames, endWingRailGeo, psdTrimMat);
  buildInst(endWingMullions, endWingMullionGeo, psdTrimMat);
  buildInst(fascias, fasciaGeo, fasciaBatchMat);
  buildInst(psdHeaders, psdHeaderGeo, steelFrameMat);
  buildInst(lamps, lampSegGeo, sharedLightsMat);

  buildInst(cbdRoofs, mainRoofSegGeo, roofBatchMat);
  const skyIm = buildInst(cbdSkylights, skylightSegGeo, glassCanopyStdMat, false, 3);
  buildInst(archRoofs, archRoofSegGeo, roofBatchMat);
  buildInst(mallWings, mallWingSegGeo, roofBatchMat);
  buildInst(slopeRoofs, slopeRoofSegGeo, roofBatchMat);

  buildInst(columns, colGeo, steelFrameMat);
  buildInst(beams, beamGeo, steelFrameMat);
  buildInst(psdPillars, psdPillarGeo, steelFrameMat);
  const endScreenIm = buildInst(endScreens, endScreenSegGeo, psdGlassStdMat, false, 4);
  buildInst(endScreenRails, endScreenRailGeo, psdTrimMat);
  buildInst(endScreenBands, endScreenBandGeo, psdSafetyBandMat);

  [escIm, liftIm, backGlassIm, skyIm, endBalGlassIm, endWingGlassIm].forEach((m) => {
    if (m) glassCanopyInstMeshes.push(m);
  });
  if (endScreenIm) psdEndGlassInstMeshes.push(endScreenIm);

  buildInst(benches, benchGeo, benchMat);
  buildInst(gates, gateGeo, gateMat);
  buildInst(tvms, tvmGeo, tvmMat);
  buildInst(kiosks, kioskGeo, kioskMat);
  buildInst(kioskSigns, kioskSignGeo, accentMat);
  buildInst(cctvs, cctvGeo, gateMat);
  buildInst(stopBoards, stopBoardGeo, stopBoardMat);

  const setNightFactor = (factor: number) => {
    sharedLightsMat.emissiveIntensity = 0.36 + factor * 2.85;
  };

  const setGraphicsQuality = (quality: GraphicsQuality, isSoftwareGl = false) => {
    // Keep heavy clearcoat physical glass solely on sliding PSD doors in Ultra mode to prevent
    // DoubleSide transparent overdraw stalls on large curtain walls & skylights across Low–Ultra!
    const usePhysicalLeaves = !isSoftwareGl && quality === 'ultra';
    const targetPsdLeaf = usePhysicalLeaves ? psdGlassPhysMat : psdGlassStdMat;
    glassCanopyInstMeshes.forEach((im) => {
      im.material = glassCanopyStdMat;
    });
    psdEndGlassInstMeshes.forEach((im) => {
      im.material = psdGlassStdMat;
    });
    psdGlassLeafMeshes.forEach((m) => {
      m.material = targetPsdLeaf;
    });
    // Keep unused glassCanopyPhysMat clean for disposal symmetry
    void glassCanopyPhysMat;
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
    setGraphicsQuality,
    setStationDoorProgress,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
