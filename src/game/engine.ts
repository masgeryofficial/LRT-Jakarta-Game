import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  DoorState,
  DrivingMode,
  GRAPHICS_PRESETS,
  GraphicsQuality,
  LightingMode,
  MissionResult,
  PassengerSeatPreset,
  RouteDirection,
  SessionConfig,
  SignalAspect,
  TelemetrySnapshot,
  TextureQuality,
  TrafficCondition,
  TrainId,
  WeatherType,
  formatClock,
  isRushHour,
} from './types';
import { ROUTES, TRAIN_SPECS } from './data/routes';
import { GAME_MODES } from './data/modes';
import { MissionStateEngine } from './missionEngine';
import { LrtAudioEngine } from './audio';
import {
  ProceduralTexturePack,
  createProceduralTexturePack,
  setTextureAnisotropy,
  updatePackTextureQuality,
} from './textures';
import { ActiveCrossoverTraversal, BuiltTrack, SWITCH_SPEED_LIMIT_KMH, buildRouteTrack } from './trackBuilder';
import { BuiltTrain, buildTrain } from './trainBuilder';
import { BuiltStationsBundle, buildAllStations } from './stationBuilder';
import { BuiltCity, buildJakartaCity } from './cityBuilder';
import {
  BuiltCarriagePassengers,
  BuiltStationHumans,
  buildCarriagePassengers,
  buildStationHumans,
} from './humanCrowd';
import { EnvironmentRig, createEnvironmentRig } from './environment';

export interface EngineCallbacks {
  onTelemetry: (snap: TelemetrySnapshot) => void;
  onMissionComplete: (result: MissionResult) => void;
  onContextLost: () => void;
}

export class LrtSimulatorEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private envRig: EnvironmentRig;
  private audio: LrtAudioEngine;

  private track: BuiltTrack | null = null;
  private train: BuiltTrain | null = null;
  private aiPool: { trainId: TrainId; train: BuiltTrain; passengers: BuiltCarriagePassengers }[] = [];
  private activeAiIdx = 0;
  private aiCycleCount = 0;
  private aiTrainLight: THREE.PointLight;
  private stations: BuiltStationsBundle | null = null;
  private city: BuiltCity | null = null;
  private stationHumans: BuiltStationHumans | null = null;
  private carriagePassengers: BuiltCarriagePassengers | null = null;

  // Companion AI LRT train running on the opposite parallel track!
  private aiS = 0;
  private aiSpeedMs = 0;
  private aiLastSpeedMs = 0;
  private aiDir: RouteDirection = 'forward';
  private aiMode: 'side_by_side' | 'oncoming' = 'side_by_side';
  private aiModeTimer = 0;
  private aiWheelRot = 0;
  private aiHornCooldown = 0;
  private aiDistanceToPlayer = 999;
  private aiStopState: 'cruising' | 'decelerating' | 'dwell' | 'departing' = 'cruising';
  private aiTargetStationIdx = -1;
  private aiLastStoppedStationIdx = -1;
  private aiDwellTimer = 0;
  private aiDoorProgress = 0;
  private aiPidsTimer = 0;
  private aiSpawnDelayTimer = 0;

  private config: SessionConfig;
  private graphicsQuality: GraphicsQuality = 'medium';
  private activeMode: 'menu' | 'playing' | 'paused' = 'menu';

  // Simulation physics & operational state
  private s = 0; // Train front car centerline arc distance
  private speedMs = 0;
  private notch = 0; // -4..+4
  private emergencyBrake = false;
  private drivingMode: DrivingMode = 'manual';
  private direction: RouteDirection = 'forward';
  private trackLine: 'A' | 'B' = 'A';
  private activeTraversal: ActiveCrossoverTraversal | null = null;
  private autoSwitchState: {
    phase: 'out_across' | 'pause_reverse' | 'return_platform';
    zoneIndex: number;
    fromTrack: 'A' | 'B';
    targetTrack: 'A' | 'B';
    switchOutDir: 1 | -1;
    stationIndex: number;
    pauseTimer: number;
  } | null = null;
  private doorState: DoorState = 'closed';
  private doorProgress = 0;
  private lightsOn = true;
  private cabLightOn = true;
  private wiperOn = false;
  private weather: WeatherType = 'cerah';
  private timeHour = 8.2;
  private cameraMode: CameraMode = 'driver';
  private wheelRotation = 0;
  private wiperPhase = 0;
  private suspPhase = 0;
  private overspeedTimer = 0;
  private atoDwellTimer = 0;
  private autoAnnouncementEnabled = true;
  private trafficCondition: TrafficCondition = 'auto';
  private screenRecordMode = false;
  private adaptiveFps = true;
  private textureQuality: TextureQuality = 'high';
  private shadowsEnabled = true;
  private reflectionsEnabled = true;
  private lightingMode: LightingMode = 'seimbang';
  private batterySaver = false;
  private externalCamDistance = 22;
  private avgFrameDt = 0.0167;
  private activePixelRatioCap = 1.35;
  private frameCounter = 0;
  private stationNightLightA: THREE.PointLight;
  private stationNightLightB: THREE.PointLight;

  // Trip scoring & stats
  private visitedStationIndices = new Set<number>();
  private lastAnnouncedStation = -1;
  private prefetchedApproachStation = -1;
  private lastSpeedMs = 0;
  private safetyNoticeTimer = 26;
  private safetyNoticeIndex = 0;
  private stopErrorsMeters: number[] = [];
  private overspeedEvents = 0;
  private emergencyBrakeCount = 0;
  private maxSpeedRecordedKmh = 0;
  private distanceTraveledM = 0;
  private tripElapsedSeconds = 0;
  private comfortRating = 100;
  private score = 1000;
  private passengersOnBoard = 140;
  private activeAlert: string | null = null;
  private activeAlertLevel: 'info' | 'warning' | 'danger' | 'success' = 'info';
  private activeAlertTimeout = 0;
  private isTerminusReached = false;
  private missionEnded = false;
  private missionEngine: MissionStateEngine;
  private passengerCarIndex = 1;
  private passengerSeatPreset: PassengerSeatPreset = 'window_left';
  private pidsTimer = 0;

  // Camera orbit/drag state
  private dragActive = false;
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private camYaw = 0;
  private camPitch = 0;
  private freeOrbitYaw = 0.6;
  private freeOrbitPitch = 0.35;
  private freeOrbitDist = 28;
  private cameraDragEnabled = true;
  private invertCameraDrag = false;
  private cameraSensitivity = 1.0;
  private camBlendTimer = 0;
  private camBlendDuration = 0.32;
  private smoothedAccel = 0;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Loop management
  private frameId = 0;
  private lastTimeMs = 0;
  private telemetryTimer = 0;
  private cabScreenTimer = 0;
  private disposed = false;

  // Pre-allocated math helpers (zero GC inside render loop!)
  private _pos = new THREE.Vector3();
  private _tan = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _targetPos = new THREE.Vector3();
  private _lookTarget = new THREE.Vector3();
  private _camDesiredPos = new THREE.Vector3();
  private _camDesiredLook = new THREE.Vector3();
  private _camFromPos = new THREE.Vector3();
  private _camFromLook = new THREE.Vector3();
  private _camForward = new THREE.Vector3();
  private _camRight = new THREE.Vector3();
  private _frontPos = new THREE.Vector3();
  private _frontTan = new THREE.Vector3();
  private _frontRight = new THREE.Vector3();
  private _carForward = new THREE.Vector3();
  private _carRight = new THREE.Vector3();
  private _carUp = new THREE.Vector3();
  private _toAi = new THREE.Vector3();
  private _toTrain = new THREE.Vector3();
  private _up = new THREE.Vector3(0, 1, 0);

  private resizeObserver: ResizeObserver;
  private keyDownHandler: (e: KeyboardEvent) => void;
  private pointerDownHandler: (e: PointerEvent) => void;
  private pointerMoveHandler: (e: PointerEvent) => void;
  private pointerUpHandler: (e: PointerEvent) => void;
  private pointerCancelHandler: (e: PointerEvent) => void;
  private wheelHandler: (e: WheelEvent) => void;
  private contextLostHandler: (e: Event) => void;

  constructor(
    container: HTMLElement,
    initialConfig: SessionConfig,
    initialQuality: GraphicsQuality,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.graphicsQuality = initialQuality;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && GRAPHICS_PRESETS[initialQuality].shadows;
    this.renderer.shadowMap.type =
      initialQuality === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, GRAPHICS_PRESETS[initialQuality].pixelRatioCap),
    );
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    setTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const preset = GRAPHICS_PRESETS[initialQuality];
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.42,
      preset.drawDistance,
    );

    this.textures = createProceduralTexturePack();
    this.envRig = createEnvironmentRig(this.scene, this.isSoftwareGl);
    this.envRig.setGraphicsQuality(initialQuality);
    this.scene.add(this.envRig.group);
    this.stationNightLightA = new THREE.PointLight(0xeef5ff, 0, 72, 0.78);
    this.stationNightLightB = new THREE.PointLight(0xeef5ff, 0, 72, 0.78);
    this.aiTrainLight = new THREE.PointLight(0xfef9c3, 0, 22, 1.0);
    this.scene.add(this.stationNightLightA, this.stationNightLightB, this.aiTrainLight);
    this.activePixelRatioCap = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio, preset.pixelRatioCap);
    this.audio = new LrtAudioEngine();
    this.missionEngine = new MissionStateEngine(initialConfig.modeId, {
      difficulty: initialConfig.challengeDifficulty,
      careerMissionId: initialConfig.careerMissionId,
      trainingModuleId: initialConfig.trainingModuleId,
    });

    // Load initial live 3D showcase world
    this.buildWorld(initialConfig);

    // Events
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.keyDownHandler = (e) => this.handleKeyDown(e);
    this.pointerDownHandler = (e) => this.handlePointerDown(e);
    this.pointerMoveHandler = (e) => this.handlePointerMove(e);
    this.pointerUpHandler = (e) => {
      if (this.activePointerId === null || e.pointerId === this.activePointerId) {
        this.dragActive = false;
        this.activePointerId = null;
      }
    };
    this.pointerCancelHandler = (e) => {
      if (this.activePointerId === null || e.pointerId === this.activePointerId) {
        this.dragActive = false;
        this.activePointerId = null;
      }
    };
    this.wheelHandler = (e) => {
      if (!this.cameraDragEnabled) return;
      if (this.cameraMode === 'free' || this.cameraMode === 'third_person') {
        this.freeOrbitDist = THREE.MathUtils.clamp(this.freeOrbitDist + e.deltaY * 0.025, 10, 95);
      }
    };
    this.contextLostHandler = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost();
    };

    this.renderer.domElement.style.touchAction = this.cameraDragEnabled ? 'none' : 'auto';
    window.addEventListener('keydown', this.keyDownHandler);
    this.renderer.domElement.addEventListener('pointerdown', this.pointerDownHandler);
    window.addEventListener('pointermove', this.pointerMoveHandler);
    window.addEventListener('pointerup', this.pointerUpHandler);
    window.addEventListener('pointercancel', this.pointerCancelHandler);
    this.renderer.domElement.addEventListener('wheel', this.wheelHandler, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimeMs = performance.now();
    this.startLoop();
  }

  private clearWorld(): void {
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
      this.track = null;
    }
    if (this.stations) {
      this.scene.remove(this.stations.group);
      this.stations.dispose();
      this.stations = null;
    }
    if (this.city) {
      this.scene.remove(this.city.group);
      this.city.dispose();
      this.city = null;
    }
    if (this.stationHumans) {
      this.scene.remove(this.stationHumans.group);
      this.stationHumans.dispose();
      this.stationHumans = null;
    }
    if (this.carriagePassengers) {
      this.carriagePassengers.groups.forEach((g) => g.parent?.remove(g));
      this.carriagePassengers.dispose();
      this.carriagePassengers = null;
    }
    if (this.train) {
      this.train.cars.forEach((c) => this.scene.remove(c));
      this.train.dispose();
      this.train = null;
    }
    if (this.aiPool.length > 0) {
      this.aiPool.forEach((entry) => {
        entry.passengers.groups.forEach((g) => g.parent?.remove(g));
        entry.passengers.dispose();
        entry.train.cars.forEach((c) => this.scene.remove(c));
        entry.train.dispose();
      });
      this.aiPool = [];
    }
  }

  public buildWorld(cfg: SessionConfig): void {
    this.clearWorld();
    this.config = { ...cfg };

    const route = ROUTES[cfg.routeId];
    const modeDef = GAME_MODES[cfg.modeId];

    this.track = buildRouteTrack(route, this.textures);
    this.scene.add(this.track.group);

    this.stations = buildAllStations(route, this.track, this.textures);
    this.stations.setGraphicsQuality(this.graphicsQuality, this.isSoftwareGl);
    this.scene.add(this.stations.group);

    this.city = buildJakartaCity(route, this.track, this.textures);
    this.city.setGraphicsQuality(this.graphicsQuality);
    this.scene.add(this.city.group);

    this.stationHumans = buildStationHumans(route, this.track);
    this.scene.add(this.stationHumans.group);

    const destStation = route.stations[this.getTargetDestinationIndex(cfg)];
    this.train = buildTrain(cfg.trainId, this.textures, destStation.shortName, false);
    this.carriagePassengers = buildCarriagePassengers(cfg.trainId, this.train.cars.length);
    this.train.cars.forEach((c, idx) => {
      const paxGroup = this.carriagePassengers?.groups[idx];
      if (paxGroup) c.add(paxGroup);
      this.scene.add(c);
    });
    this.audio.setTrainId(cfg.trainId);

    // Pre-build alternating companion AI LRT pool: authentic LRT Jakarta (Hyundai Rotem) & LRT Jabodebek (PT INKA)
    // Complete with full interiors & visible male/female passengers inside every carriage!
    const aiDirInit: RouteDirection = cfg.direction === 'forward' ? 'reverse' : 'forward';
    const aiDest =
      aiDirInit === 'forward'
        ? route.stations[route.stations.length - 1]
        : route.stations[0];
    const aiOrder: TrainId[] =
      cfg.trainId === 'jakarta_hyundai'
        ? ['jabodebek_inka', 'jakarta_hyundai']
        : ['jakarta_hyundai', 'jabodebek_inka'];
    this.aiPool = aiOrder.map((tid, idx) => {
      const built = buildTrain(tid, this.textures, aiDest.shortName, true);
      const pax = buildCarriagePassengers(tid, built.cars.length, tid === 'jakarta_hyundai' ? 107 + idx * 19 : 213 + idx * 23);
      built.cars.forEach((c, cIdx) => {
        const pg = pax.groups[cIdx];
        if (pg) c.add(pg);
        c.visible = idx === 0;
        this.scene.add(c);
      });
      // Initialize passenger matrices immediately so passengers are visible from the very first frame
      pax.update(0, 0, 0, 0, 1, 0.85, 1.0, 'full');
      return { trainId: tid, train: built, passengers: pax };
    });
    this.activeAiIdx = 0;
    this.aiCycleCount = 0;
    this.aiStopState = 'cruising';
    this.aiLastStoppedStationIdx = -1;
    this.aiDwellTimer = 0;
    this.aiDoorProgress = 0;
    this.aiPidsTimer = 0;
    this.aiSpawnDelayTimer = 0;
    this.aiLastSpeedMs = 12.5;

    // Position player train centered symmetrically at selected start station
    const clampedIdx = THREE.MathUtils.clamp(cfg.startStationIndex, 0, route.stations.length - 1);
    this.s = this.track.stationDistances[clampedIdx];
    this.direction = cfg.direction;
    this.trackLine = cfg.direction === 'forward' ? 'A' : 'B';
    this.activeTraversal = null;
    this.autoSwitchState = null;

    // Position oncoming AI train naturally ahead on the opposite parallel track (zero teleporting!)
    const activeAi = this.getActiveAi();
    const dirSignInit = cfg.direction === 'forward' ? 1 : -1;
    const halfAiLen = activeAi
      ? activeAi.train.spec.carCount * (activeAi.train.spec.carLength + activeAi.train.spec.gap) * 0.5
      : 32;
    const aiMin = this.track.bufferMinS + halfAiLen + 10;
    const aiMax = this.track.bufferMaxS - halfAiLen - 10;
    this.aiDir = aiDirInit;
    this.aiMode = 'oncoming';
    this.aiModeTimer = 0;
    const desiredStartAiS = this.s + dirSignInit * 195;
    this.aiS =
      desiredStartAiS >= aiMin && desiredStartAiS <= aiMax
        ? desiredStartAiS
        : THREE.MathUtils.clamp(this.s - dirSignInit * 195, aiMin, aiMax);
    this.aiSpeedMs = 12.5;
    this.aiTargetStationIdx = this.pickNextAiStationIdx(this.aiS, this.aiDir, -1);
    this.aiHornCooldown = 0;
    this.smoothedAccel = 0;
    this.camBlendTimer = 0;
    this.speedMs = 0;
    this.notch = 0;
    this.emergencyBrake = false;
    this.doorState = 'closed';
    this.doorProgress = 0;
    this.drivingMode = cfg.modeId === 'passenger' ? 'ato' : cfg.drivingMode;
    this.weather = cfg.weather;
    this.timeHour = cfg.timeHour;
    this.wiperOn = cfg.weather === 'hujan';
    this.cameraMode = cfg.modeId === 'passenger' ? 'passenger' : modeDef.defaultCamera || 'driver';
    this.passengerCarIndex = Math.min(1, this.train.cars.length - 1);
    this.passengerSeatPreset = 'window_left';
    this.pidsTimer = 0;
    this.camYaw = 0;
    this.camPitch = 0;
    this.overspeedTimer = 0;
    this.atoDwellTimer = 0;

    // Reset trip tracking
    this.visitedStationIndices.clear();
    this.visitedStationIndices.add(clampedIdx);
    this.lastAnnouncedStation = clampedIdx;
    this.prefetchedApproachStation = -1;
    this.lastSpeedMs = 0;
    this.safetyNoticeTimer = 26;
    this.safetyNoticeIndex = 0;
    this.stopErrorsMeters = [];
    this.overspeedEvents = 0;
    this.emergencyBrakeCount = 0;
    this.maxSpeedRecordedKmh = 0;
    this.distanceTraveledM = 0;
    this.tripElapsedSeconds = 0;
    this.comfortRating = 100;
    this.score = 1000;
    this.passengersOnBoard = isRushHour(this.timeHour) ? 260 : 120;
    this.isTerminusReached = false;
    this.missionEnded = false;

    const targetDestIdx = this.getTargetDestinationIndex(cfg);
    const firstTargetStationIdx =
      cfg.direction === 'forward'
        ? Math.min(route.stations.length - 1, clampedIdx + 1)
        : Math.max(0, clampedIdx - 1);
    const scheduleStopIndices: number[] = [];
    if (cfg.direction === 'forward') {
      for (let idx = clampedIdx + 1; idx <= targetDestIdx; idx++) scheduleStopIndices.push(idx);
    } else {
      for (let idx = clampedIdx - 1; idx >= targetDestIdx; idx--) scheduleStopIndices.push(idx);
    }
    this.missionEngine = new MissionStateEngine(cfg.modeId, {
      difficulty: cfg.challengeDifficulty,
      careerMissionId: cfg.careerMissionId,
      trainingModuleId: cfg.trainingModuleId,
      totalStopsTarget: Math.max(1, Math.abs(targetDestIdx - clampedIdx)),
      nextStationIndex: firstTargetStationIdx,
      scheduleStopIndices,
      startClockHour: cfg.timeHour,
    });

    this.placeTrainCars(0);
    this.placeAiTrainCars();
    this.snapCameraImmediate();
    this.emitTelemetry();
  }

  private getTargetDestinationIndex(cfg: SessionConfig = this.config): number {
    const route = ROUTES[cfg.routeId];
    const maxIdx = route.stations.length - 1;
    const defaultDest = cfg.direction === 'forward' ? maxIdx : 0;
    if (typeof cfg.endStationIndex !== 'number') return defaultDest;
    const clampedEnd = THREE.MathUtils.clamp(cfg.endStationIndex, 0, maxIdx);
    const startIdx = THREE.MathUtils.clamp(cfg.startStationIndex, 0, maxIdx);
    if (cfg.direction === 'forward' && clampedEnd > startIdx) return clampedEnd;
    if (cfg.direction === 'reverse' && clampedEnd < startIdx) return clampedEnd;
    return defaultDest;
  }

  public startGame(cfg: SessionConfig): void {
    this.audio.unlock();
    this.buildWorld(cfg);
    this.activeMode = 'playing';
    const route = ROUTES[cfg.routeId];
    const dest = route.stations[this.getTargetDestinationIndex(cfg)]?.name || route.stations[0].name;
    const startName = route.stations[cfg.startStationIndex]?.name || route.stations[0].name;
    this.showAlert(`Berangkat dari ${startName} menuju ${dest}`, 'info', 4.5);
    if (this.autoAnnouncementEnabled) {
      this.audio.playChimeAndAnnounce(
        `Selamat datang di ${TRAIN_SPECS[cfg.trainId].operator}. Kereta tujuan akhir ${dest} akan segera berangkat dari Stasiun ${startName}. Demi keselamatan bersama, silakan berpegangan erat dan dahulukan penumpang yang akan turun.`,
        { priority: true },
      );
    }
  }

  public setPaused(paused: boolean): void {
    if (this.activeMode === 'menu') return;
    this.activeMode = paused ? 'paused' : 'playing';
    this.lastTimeMs = performance.now();
  }

  public returnToMenu(): void {
    this.activeMode = 'menu';
    this.speedMs = 11.5; // Gentle animated cruising speed on menu backdrop
    this.doorState = 'closed';
    this.doorProgress = 0;
    this.emitTelemetry();
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    const p = GRAPHICS_PRESETS[quality];
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && p.shadows && this.shadowsEnabled;
    this.renderer.shadowMap.type = quality === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.envRig.setGraphicsQuality(quality);
    this.syncRendererResolution(true);
    this.camera.near = 0.42;
    this.camera.far = p.drawDistance;
    this.camera.updateProjectionMatrix();
    this.stations?.setGraphicsQuality(quality, this.isSoftwareGl);
    this.city?.setGraphicsQuality(quality);
  }

  public applyExtendedGraphicsPrefs(prefs: {
    adaptiveFps: boolean;
    textureQuality: TextureQuality;
    shadowsEnabled: boolean;
    reflectionsEnabled: boolean;
    lightingMode: LightingMode;
    batterySaver: boolean;
    externalCamDistance: number;
  }): void {
    this.adaptiveFps = prefs.adaptiveFps;
    this.textureQuality = prefs.textureQuality;
    this.shadowsEnabled = prefs.shadowsEnabled;
    this.reflectionsEnabled = prefs.reflectionsEnabled;
    this.lightingMode = prefs.lightingMode;
    this.batterySaver = prefs.batterySaver;
    this.externalCamDistance = THREE.MathUtils.clamp(prefs.externalCamDistance, 14, 42);

    const p = GRAPHICS_PRESETS[this.graphicsQuality];
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && p.shadows && this.shadowsEnabled;
    this.renderer.shadowMap.needsUpdate = true;
    updatePackTextureQuality(
      this.textures,
      this.renderer.capabilities.getMaxAnisotropy(),
      this.textureQuality,
    );
    this.syncRendererResolution(true);
  }

  private syncRendererResolution(force = false): void {
    if (this.isSoftwareGl) return;
    const p = GRAPHICS_PRESETS[this.graphicsQuality];
    const dprCap = this.batterySaver ? Math.min(1.0, p.pixelRatioCap) : p.pixelRatioCap;
    const baseCap = Math.min(window.devicePixelRatio, dprCap);
    const minCap = Math.min(
      baseCap,
      this.graphicsQuality === 'low'
        ? 0.72
        : this.graphicsQuality === 'medium'
          ? 0.78
          : this.graphicsQuality === 'high'
            ? 0.85
            : 0.95,
    );
    let targetCap = this.activePixelRatioCap;
    if (force) {
      targetCap = this.screenRecordMode || this.batterySaver ? Math.min(1.0, baseCap) : baseCap;
    } else if (this.screenRecordMode || this.batterySaver) {
      targetCap = Math.min(1.0, baseCap);
    } else if (!this.adaptiveFps) {
      targetCap = baseCap;
    } else {
      // Smooth hysteresis adaptive scaling keeps FPS rock-steady across Low–Ultra without oscillating sharpness
      if (this.avgFrameDt > 0.028) {
        targetCap = Math.max(minCap, this.activePixelRatioCap - 0.14);
      } else if (this.avgFrameDt > 0.0225) {
        targetCap = Math.max(minCap, this.activePixelRatioCap - 0.08);
      } else if (this.avgFrameDt < 0.0172) {
        targetCap = Math.min(baseCap, this.activePixelRatioCap + 0.06);
      } else {
        targetCap = Math.min(this.activePixelRatioCap, baseCap);
      }
    }
    if (force || Math.abs(targetCap - this.activePixelRatioCap) > 0.04) {
      this.activePixelRatioCap = targetCap;
      this.renderer.setPixelRatio(targetCap);
    }
  }

  public applyAudioSettings(s: Parameters<LrtAudioEngine['applySettings']>[0]): void {
    this.audio.applySettings(s);
  }

  public setControlPrefs(
    invertDrag: boolean,
    sensitivity: number,
    autoAnnounce: boolean,
    cameraDragEnabled = true,
    trafficCondition: TrafficCondition = 'auto',
    screenRecordMode = false,
  ): void {
    this.invertCameraDrag = invertDrag;
    this.cameraSensitivity = sensitivity;
    this.autoAnnouncementEnabled = autoAnnounce;
    this.cameraDragEnabled = cameraDragEnabled;
    this.trafficCondition = trafficCondition;
    this.screenRecordMode = screenRecordMode;
    this.syncRendererResolution(true);
    this.renderer.domElement.style.touchAction = cameraDragEnabled ? 'none' : 'auto';
    if (!cameraDragEnabled) {
      this.dragActive = false;
      this.activePointerId = null;
    }
  }

  public setWeather(weather: WeatherType): void {
    this.weather = weather;
    this.wiperOn = weather === 'hujan';
    this.emitTelemetry();
  }

  public setTimeHour(hour: number): void {
    this.timeHour = ((hour % 24) + 24) % 24;
    this.emitTelemetry();
  }

  // ===== TRAIN CONTROLS =====
  public setNotch(newNotch: number): void {
    this.audio.unlock();
    if (this.emergencyBrake && newNotch > 0) {
      this.showAlert('Lepas Rem Darurat terlebih dahulu!', 'warning', 2.5);
      return;
    }
    if (this.doorState !== 'closed' && newNotch > 0) {
      this.showAlert('Pintu masih terbuka! Tutup pintu sebelum bergerak.', 'danger', 2.8);
      this.audio.playAlertTone();
      return;
    }
    if (this.drivingMode === 'ato') {
      this.drivingMode = 'manual';
      this.showAlert('Beralih ke kendali Manual Masinis.', 'info', 2.2);
    }
    this.notch = THREE.MathUtils.clamp(Math.round(newNotch), -4, 4);
    this.emitTelemetry();
  }

  public stepNotch(delta: number): void {
    this.setNotch(this.notch + delta);
  }

  public toggleEmergencyBrake(): void {
    this.audio.unlock();
    this.emergencyBrake = !this.emergencyBrake;
    if (this.emergencyBrake) {
      this.notch = -4;
      if (this.autoSwitchState) {
        this.autoSwitchState = null;
        this.showAlert('Manuver wesel otomatis dihentikan oleh Rem Darurat.', 'danger', 3.2);
      }
      this.emergencyBrakeCount++;
      this.comfortRating = Math.max(20, this.comfortRating - 12);
      this.score = Math.max(0, this.score - 60);
      this.missionEngine.notifyEmergencyBrake();
      this.audio.playAlertTone();
      this.showAlert('REM DARURAT AKTIF!', 'danger', 3.5);
    } else {
      this.notch = -1;
      this.showAlert('Rem darurat dilepas.', 'info', 2.0);
    }
    this.emitTelemetry();
  }

  public toggleDoors(): void {
    this.audio.unlock();
    if (this.doorState === 'closed' || this.doorState === 'closing') {
      if (this.speedMs > 0.35) {
        this.missionEngine.notifyMovingDoorAttempt();
        this.showAlert('Hentikan kereta penuh sebelum membuka pintu!', 'warning', 2.5);
        this.audio.playAlertTone();
        return;
      }
      const stIdx = this.findCurrentStationZone();
      if (stIdx === -1 || !this.track) {
        this.showAlert('Pintu hanya dapat dibuka di zona peron stasiun.', 'warning', 2.8);
        this.audio.playAlertTone();
        return;
      }
      const alignErr = Math.abs(this.s - this.track.stationDistances[stIdx]);
      if (alignErr > 5.5) {
        this.showAlert(
          `Pintu tidak sejajar PSD (${alignErr.toFixed(1)} m). Geser hingga ≤ 5.5 m!`,
          'warning',
          2.8,
        );
        this.audio.playAlertTone();
        return;
      }
      this.doorState = 'opening';
      this.notch = Math.min(this.notch, 0);
      this.audio.playDoorSlide(true);
      this.recordStationStop(stIdx);
      if (this.autoAnnouncementEnabled && this.track) {
        const route = ROUTES[this.config.routeId];
        const stName = route.stations[stIdx]?.name || 'Stasiun';
        const doorSideTxt = this.getDoorSideLabel();
        const targetTerminus = this.direction === 'forward' ? route.stations.length - 1 : 0;
        const msg =
          stIdx === targetTerminus
            ? `Telah tiba di stasiun akhir, Stasiun ${stName}. Pintu sebelah ${doorSideTxt} dibuka. Silakan turun dengan tertib dan perhatikan celah antara kereta dan peron. Terima kasih atas perjalanan Anda.`
            : `Stasiun ${stName}. Pintu sebelah ${doorSideTxt} dibuka. Harap berhati-hati melangkah dan perhatikan celah antara kereta dan peron.`;
        this.audio.playChimeAndAnnounce(msg, { priority: true });
      }
    } else {
      this.doorState = 'closing';
      this.audio.playDoorSlide(false);
      if (this.autoAnnouncementEnabled) {
        this.audio.playChimeAndAnnounce(
          'Perhatian, pintu akan segera ditutup. Harap tidak memaksakan diri masuk atau menahan pintu.',
          { priority: true },
        );
      }
    }
    this.emitTelemetry();
  }

  public openDoors(): void {
    if (this.doorState === 'closed' || this.doorState === 'closing') this.toggleDoors();
  }

  public closeDoors(): void {
    if (this.doorState === 'open' || this.doorState === 'opening') this.toggleDoors();
  }

  public toggleLights(): void {
    this.audio.unlock();
    this.lightsOn = !this.lightsOn;
    this.emitTelemetry();
  }

  public toggleCabLight(): void {
    this.audio.unlock();
    this.cabLightOn = !this.cabLightOn;
    this.emitTelemetry();
  }

  public toggleWiper(): void {
    this.wiperOn = !this.wiperOn;
    this.emitTelemetry();
  }

  public toggleDrivingMode(): void {
    this.audio.unlock();
    if (this.config.modeId === 'passenger') {
      this.drivingMode = 'ato';
      this.showAlert('Mode Penumpang menggunakan kemudi otomatis ATO.', 'info', 2.4);
      this.emitTelemetry();
      return;
    }
    this.drivingMode = this.drivingMode === 'manual' ? 'ato' : 'manual';
    this.showAlert(
      this.drivingMode === 'ato' ? 'Mode Otomatis GoA3 (ATO) diaktifkan.' : 'Mode Manual Masinis diaktifkan.',
      'info',
      2.6,
    );
    this.emitTelemetry();
  }

  public playHorn(): void {
    this.audio.playHorn();
    this.showAlert('Klakson dibunyikan.', 'info', 1.4);
  }

  private getDoorSideLabel(): 'kanan' | 'kiri' {
    // Track A lies on +right of centerline (+s). When heading forward, platform is on train's RIGHT side; when reversed on same Track A, platform is on train's LEFT side.
    if (this.trackLine === 'A') return this.direction === 'forward' ? 'kanan' : 'kiri';
    return this.direction === 'forward' ? 'kiri' : 'kanan';
  }

  public triggerAnnouncement(): void {
    const info = this.getNextStationInfo();
    const route = ROUTES[this.config.routeId];
    const dest = this.direction === 'forward' ? route.stations[route.stations.length - 1].name : route.stations[0].name;
    const doorSideTxt = this.getDoorSideLabel();
    const curIdx = this.findCurrentStationZone();
    const text =
      curIdx >= 0
        ? `Stasiun ${route.stations[curIdx].name}. Pintu sebelah ${doorSideTxt} dibuka, harap berhati-hati melangkah dan perhatikan celah antara kereta dan peron. Perjalanan selanjutnya menuju ${dest}.`
        : `Perhatian penumpang, stasiun berikutnya adalah Stasiun ${info.name}. Harap bersiap bagi penumpang yang akan turun dan utamakan tempat duduk prioritas bagi lansia, ibu hamil, penyandang disabilitas, serta penumpang membawa balita.`;
    this.missionEngine.notifyAnnouncement();
    this.audio.playChimeAndAnnounce(text, { priority: true });
    this.showAlert('Pengumuman stasiun disiarkan.', 'info', 2.4);
  }

  /**
   * Reverse travel direction while staying strictly on the SAME track (zero unwanted track jump).
   * Synchronizes train head/tail orientation, LED destination board, AI opposite heading, camera, and controls.
   */
  public reverseDirection(): void {
    if (!this.track) return;
    if (this.speedMs > 0.35 || this.doorState !== 'closed') {
      this.showAlert('Hentikan kereta & tutup pintu sebelum membalik arah.', 'warning', 2.8);
      this.audio.playAlertTone();
      return;
    }
    this.direction = this.direction === 'forward' ? 'reverse' : 'forward';
    this.aiDir = this.direction === 'forward' ? 'reverse' : 'forward';
    this.notch = 0;
    this.smoothedAccel = 0;
    this.lastAnnouncedStation = -1;
    this.prefetchedApproachStation = -1;
    this.safetyNoticeTimer = 22;
    this.isTerminusReached = false;

    const route = ROUTES[this.config.routeId];
    const dest =
      this.direction === 'forward'
        ? route.stations[route.stations.length - 1].shortName
        : route.stations[0].shortName;
    const aiDest =
      this.aiDir === 'forward'
        ? route.stations[route.stations.length - 1].shortName
        : route.stations[0].shortName;
    this.train?.setDestination(dest);
    this.aiPool.forEach((entry) => entry.train.setDestination(aiDest));
    this.aiStopState = 'cruising';
    this.aiLastStoppedStationIdx = -1;
    this.aiDwellTimer = 0;
    this.aiDoorProgress = 0;
    this.closeAllAiDoors();
    const newDirSign = this.direction === 'forward' ? 1 : -1;
    const relAfterRev = (this.aiS - this.s) * newDirSign;
    if (relAfterRev < -140) {
      // Wait naturally before next alternating LRT glides into view from far down the opposite track (no instant pop!)
      this.aiSpawnDelayTimer = 7.5;
      this.aiPool.forEach((entry) => entry.train.cars.forEach((c) => { c.visible = false; }));
      this.aiTrainLight.intensity = 0;
    } else {
      this.aiSpawnDelayTimer = 0;
      this.aiTargetStationIdx = this.pickNextAiStationIdx(this.aiS, this.aiDir, -1);
    }

    this.placeTrainCars(0);
    this.placeAiTrainCars();
    this.resetCamera(true);
    this.showAlert(`Arah dibalik di Jalur ${this.trackLine} menuju ${dest}.`, 'success', 3.0);
    this.emitTelemetry();
  }

  public toggleSwitchPosition(): void {
    if (!this.track) return;
    if (this.activeTraversal || this.autoSwitchState) {
      this.showAlert('Wesel terkunci saat rangkaian sedang melintasi jalur silang.', 'warning', 2.6);
      this.audio.playAlertTone();
      return;
    }
    const nearest = this.track.getNearestSwitchZone(this.s, 155);
    if (!nearest) {
      this.showAlert('Dekati area wesel stasiun akhir untuk memindahkan jalur.', 'info', 2.4);
      return;
    }
    const nextPos: 'normal' | 'reversed' = nearest.zone.position === 'normal' ? 'reversed' : 'normal';
    this.track.setSwitchPosition(nearest.index, nextPos);
    this.audio.playAlertTone();
    this.showAlert(
      nextPos === 'reversed'
        ? `${nearest.zone.label}: BELOK (Batas ${SWITCH_SPEED_LIMIT_KMH} km/j)`
        : `${nearest.zone.label}: LURUS`,
      nextPos === 'reversed' ? 'warning' : 'success',
      2.8,
    );
    this.emitTelemetry();
  }

  public switchTrackAndReverse(): void {
    if (!this.track || !this.train) return;
    if (this.autoSwitchState || this.activeTraversal) {
      this.showAlert('Manuver pindah jalur sedang berlangsung.', 'info', 2.2);
      return;
    }
    if (this.speedMs > 0.35 || this.doorState !== 'closed') {
      this.showAlert('Hentikan kereta & tutup pintu untuk manuver wesel.', 'warning', 2.5);
      this.audio.playAlertTone();
      return;
    }
    if (this.emergencyBrake) {
      this.showAlert('Lepas Rem Darurat sebelum memulai manuver wesel.', 'warning', 2.5);
      return;
    }
    const nearest = this.track.getNearestSwitchZone(this.s, 145);
    if (!nearest) {
      this.showAlert('Manuver wesel hanya tersedia di area stasiun akhir.', 'warning', 2.8);
      this.audio.playAlertTone();
      return;
    }
    const zone = nearest.zone;
    const switchOutDir: 1 | -1 = zone.terminusSide === 'start' ? 1 : -1;
    const targetTrack: 'A' | 'B' = this.trackLine === 'A' ? 'B' : 'A';
    this.track.setSwitchPosition(nearest.index, 'reversed');
    this.activeTraversal = {
      zoneIndex: nearest.index,
      fromTrack: this.trackLine,
      toTrack: targetTrack,
      crossDir: switchOutDir,
    };
    this.autoSwitchState = {
      phase: 'out_across',
      zoneIndex: nearest.index,
      fromTrack: this.trackLine,
      targetTrack,
      switchOutDir,
      stationIndex: zone.stationIndex,
      pauseTimer: 0,
    };
    this.direction = switchOutDir === 1 ? 'forward' : 'reverse';
    this.drivingMode = 'manual';
    this.notch = 0;
    this.smoothedAccel = 0;
    this.isTerminusReached = false;
    this.showAlert(`Manuver wesel ${zone.label} menuju Jalur ${targetTrack} (18 km/j)...`, 'info', 3.5);
    this.emitTelemetry();
  }

  public setCameraMode(mode: CameraMode): void {
    if (this.cameraMode !== mode) {
      this._camFromPos.copy(this.camera.position);
      this.camera.getWorldDirection(this._camFromLook).multiplyScalar(25).add(this.camera.position);
      this.camBlendTimer = this.camBlendDuration;
      this.missionEngine.notifyCameraSwitched();
    }
    this.cameraMode = mode;
    this.camYaw = 0;
    this.camPitch = 0;
    const inside = mode === 'driver' || mode === 'passenger' || mode === 'interior';
    this.audio.setAcousticMode(inside, 0);
    this.emitTelemetry();
  }

  public setPassengerSeatPreset(preset: PassengerSeatPreset): void {
    this.passengerSeatPreset = preset;
    this.camYaw = 0;
    this.camPitch = 0;
    if (this.cameraMode !== 'passenger') {
      this.setCameraMode('passenger');
    } else {
      this._camFromPos.copy(this.camera.position);
      this.camera.getWorldDirection(this._camFromLook).multiplyScalar(16).add(this.camera.position);
      this.camBlendTimer = 0.24;
      this.emitTelemetry();
    }
  }

  public setPassengerCarIndex(carIdxOrDelta: number, isDelta = false): void {
    const carCount = this.train?.cars.length || 4;
    const raw = isDelta ? this.passengerCarIndex + carIdxOrDelta : carIdxOrDelta;
    this.passengerCarIndex = ((raw % carCount) + carCount) % carCount;
    this.camYaw = 0;
    this.camPitch = 0;
    if (this.cameraMode !== 'passenger') {
      this.setCameraMode('passenger');
    } else {
      this._camFromPos.copy(this.camera.position);
      this.camera.getWorldDirection(this._camFromLook).multiplyScalar(16).add(this.camera.position);
      this.camBlendTimer = 0.24;
      this.emitTelemetry();
    }
  }

  public resetCamera(silent = false): void {
    this.camYaw = 0;
    this.camPitch = 0;
    this.freeOrbitYaw = this.cameraMode === 'free' ? 0.6 : 0;
    this.freeOrbitPitch = 0.35;
    this.freeOrbitDist = 28;
    this.camera.up.set(0, 1, 0);
    if (
      this.cameraMode === 'front' ||
      this.cameraMode === 'driver' ||
      this.cameraMode === 'passenger' ||
      this.cameraMode === 'interior'
    ) {
      this.camBlendTimer = 0;
      this.snapCameraImmediate();
    } else {
      this._camFromPos.copy(this.camera.position);
      this.camera.getWorldDirection(this._camFromLook).multiplyScalar(25).add(this.camera.position);
      this.camBlendTimer = 0.25;
    }
    if (!silent) this.showAlert('Sudut kamera direset ke tengah.', 'info', 1.5);
    this.emitTelemetry();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['driver', 'third_person', 'front', 'rear', 'side', 'passenger', 'interior', 'free'];
    const idx = order.indexOf(this.cameraMode);
    this.setCameraMode(order[(idx + 1) % order.length]);
  }

  private showAlert(text: string, level: 'info' | 'warning' | 'danger' | 'success', duration = 2.6): void {
    this.activeAlert = text;
    this.activeAlertLevel = level;
    this.activeAlertTimeout = duration;
  }

  private findCurrentStationZone(): number {
    if (!this.track) return -1;
    let best = -1;
    let bestDist = Infinity;
    this.track.stationDistances.forEach((sd, i) => {
      const d = Math.abs(this.s - sd);
      if (d < 22 && d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  }

  private getNextStationInfo(): { idx: number; name: string; distanceM: number; isExpansion: boolean } {
    const route = ROUTES[this.config.routeId];
    if (!this.track) return { idx: 0, name: route.stations[0].name, distanceM: 0, isExpansion: false };

    if (this.direction === 'forward') {
      for (let i = 0; i < this.track.stationDistances.length; i++) {
        const d = this.track.stationDistances[i] - this.s;
        if (d > -10) {
          const st = route.stations[i];
          return { idx: i, name: st.name, distanceM: Math.max(0, d * 3.2), isExpansion: Boolean(st.isExpansion) };
        }
      }
      const last = route.stations[route.stations.length - 1];
      return { idx: route.stations.length - 1, name: last.name, distanceM: 0, isExpansion: Boolean(last.isExpansion) };
    } else {
      for (let i = this.track.stationDistances.length - 1; i >= 0; i--) {
        const d = this.s - this.track.stationDistances[i];
        if (d > -10) {
          const st = route.stations[i];
          return { idx: i, name: st.name, distanceM: Math.max(0, d * 3.2), isExpansion: Boolean(st.isExpansion) };
        }
      }
      const first = route.stations[0];
      return { idx: 0, name: first.name, distanceM: 0, isExpansion: Boolean(first.isExpansion) };
    }
  }

  private recordStationStop(stIdx: number): void {
    if (!this.track || this.visitedStationIndices.has(stIdx)) return;
    this.visitedStationIndices.add(stIdx);
    const err = Math.abs(this.s - this.track.stationDistances[stIdx]);
    this.stopErrorsMeters.push(err);
    const bonus = err < 3 ? 150 : err < 7 ? 100 : err < 13 ? 60 : 25;
    this.score += bonus;

    // Dynamic passenger turnover
    const rush = isRushHour(this.timeHour) ? 1 : 0.45;
    const boarding = Math.round((28 + Math.random() * 44) * rush);
    const alighting = Math.round(this.passengersOnBoard * (0.2 + Math.random() * 0.25));
    this.passengersOnBoard = THREE.MathUtils.clamp(this.passengersOnBoard - alighting + boarding, 24, this.train?.spec.capacityNormal || 600);

    const schedResult = this.missionEngine.recordScheduleStop(stIdx, this.tripElapsedSeconds);
    const route = ROUTES[this.config.routeId];
    const stName = route.stations[stIdx].name;
    const schedNote =
      this.config.modeId === 'schedule'
        ? schedResult.onTime
          ? ' · Tepat Jadwal!'
          : ` · ${schedResult.deltaSec > 0 ? `+${schedResult.deltaSec}d` : `${schedResult.deltaSec}d`} jadwal`
        : '';
    this.showAlert(
      `Tiba di ${stName} · Deviasi henti ${err.toFixed(1)} m (+${bonus} poin)${schedNote}`,
      err < 5 ? 'success' : 'info',
      3.8,
    );

    // Check target destination or corridor terminus completion
    const targetTerminus = this.direction === 'forward' ? route.stations.length - 1 : 0;
    const customTarget = this.getTargetDestinationIndex();
    if (stIdx === customTarget || stIdx === targetTerminus) {
      this.isTerminusReached = true;
      if (!this.missionEnded && GAME_MODES[this.config.modeId].isScored) {
        this.missionEnded = true;
        setTimeout(() => this.finishTrip(), 1400);
      }
    }
  }

  public finishTrip(): void {
    const route = ROUTES[this.config.routeId];
    const spec = TRAIN_SPECS[this.config.trainId];
    const mode = GAME_MODES[this.config.modeId];
    const destName = route.stations[this.getTargetDestinationIndex()]?.name || route.shortName;
    const avgErr =
      this.stopErrorsMeters.length > 0
        ? this.stopErrorsMeters.reduce((a, b) => a + b, 0) / this.stopErrorsMeters.length
        : 2.5;
    const finalScore = Math.max(100, Math.round(this.score + this.comfortRating * 3 - this.overspeedEvents * 45));
    const grade: MissionResult['grade'] =
      finalScore >= 1850 ? 'A+' : finalScore >= 1450 ? 'A' : finalScore >= 1100 ? 'B' : finalScore >= 750 ? 'C' : 'D';
    let badgeUnlocked: string | undefined;
    if (this.overspeedEvents === 0 && this.stopErrorsMeters.length >= 2) badgeUnlocked = 'Disiplin Kecepatan';
    else if (this.weather === 'hujan') badgeUnlocked = 'Navigator Hujan Jakarta';
    else if (this.timeHour >= 19 || this.timeHour < 5) badgeUnlocked = 'Pengemudi Malam Ibu Kota';

    const baseResult: MissionResult = {
      score: finalScore,
      grade,
      routeName: route.shortName,
      trainName: spec.name,
      modeName: mode.name,
      modeId: this.config.modeId,
      stopsCompleted: Math.max(1, this.visitedStationIndices.size - 1),
      avgStopErrorMeters: Number(avgErr.toFixed(1)),
      overspeedEvents: this.overspeedEvents,
      emergencyBrakeCount: this.emergencyBrakeCount,
      comfortRating: Math.round(this.comfortRating),
      distanceKm: Number((this.distanceTraveledM * 0.0032).toFixed(2)),
      durationSeconds: Math.round(this.tripElapsedSeconds),
      destinationName: destName,
      badgeUnlocked,
    };

    this.callbacks.onMissionComplete(this.missionEngine.enrichResult(baseResult));
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (this.disposed) return;
      const rawDt = (nowMs - this.lastTimeMs) / 1000;
      this.lastTimeMs = nowMs;
      const clampedRawDt = Math.min(0.1, Math.max(0.001, rawDt));
      this.avgFrameDt = this.avgFrameDt * 0.92 + clampedRawDt * 0.08;
      this.frameCounter += 1;
      if (this.frameCounter % 24 === 0) {
        this.syncRendererResolution(false);
      }
      if (this.renderer.shadowMap.enabled) {
        const shadowStride = this.screenRecordMode
          ? 4
          : this.graphicsQuality === 'medium'
            ? 3
            : this.graphicsQuality === 'high'
              ? 2
              : 1;
        if (this.frameCounter % shadowStride === 0) {
          this.renderer.shadowMap.needsUpdate = true;
        }
      }

      const dt = Math.min(0.05, clampedRawDt);
      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(() => tick(performance.now()));
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private stepSimulation(dt: number): void {
    if (!this.track || !this.train || !this.stations || !this.city || !this.stationHumans) return;

    const speedLimitKmh = this.track.getSpeedLimitAt(this.s, Boolean(this.activeTraversal));
    const rainFactorTarget = this.weather === 'hujan' ? 1 : 0;

    // Gentle living city showcase while on Main Menu
    if (this.activeMode === 'menu') {
      this.s += 11.5 * dt;
      if (this.s > this.track.totalLength - 140) this.s = 120;
      this.wheelRotation += (11.5 * dt) / 0.42;
      this.placeTrainCars(dt);
      const aiTrackLineMenu: 'A' | 'B' = this.trackLine === 'A' ? 'B' : 'A';
      this.track.updateSignals(this.s, 'forward', this.trackLine, this.aiS, aiTrackLineMenu, this.aiDir);

      const focus = this.train.cars[0].position;
      const { nightFactor, rainFactor } = this.envRig.update(
        dt,
        this.timeHour,
        this.weather,
        focus,
        this.batterySaver
          ? Math.min(GRAPHICS_PRESETS[this.graphicsQuality].rainParticles, 260)
          : GRAPHICS_PRESETS[this.graphicsQuality].rainParticles,
        this.renderer,
        this.reflectionsEnabled,
        this.lightingMode,
      );
      this.city.setNightFactor(nightFactor);
      this.city.setWetness(rainFactor);
      this.stations.setNightFactor(nightFactor);
      const menuPreset = GRAPHICS_PRESETS[this.graphicsQuality];
      this.city.updateTraffic(
        dt,
        0.65,
        nightFactor,
        rainFactor,
        menuPreset.trafficDensity,
        this.s,
        menuPreset.drawDistance,
        this.trafficCondition,
      );
      this.updateStationNightLights(nightFactor);
      this.stationHumans.update(dt, this.s, -1, false, 1, 0.65, menuPreset.npcDensity);
      this.carriagePassengers?.update(dt, 0, Math.sin(this.suspPhase * 0.85) * 0.008, 0, -1, 0.65, menuPreset.npcDensity, 'throttled');
      this.stepAiTrain(dt, nightFactor, rainFactor, true);

      // Orbit cinematic camera around front car on menu
      this.freeOrbitYaw += dt * 0.14;
      this.camDesiredMenuLook();
      return;
    }

    if (this.activeMode === 'paused') {
      return;
    }

    // ACTIVE PLAYING SIMULATION
    this.tripElapsedSeconds += dt;
    this.timeHour = (this.timeHour + dt * 0.008) % 24; // Gentle real-time clock progression

    if (this.activeAlertTimeout > 0) {
      this.activeAlertTimeout -= dt;
      if (this.activeAlertTimeout <= 0) this.activeAlert = null;
    }

    // Door animation + Platform Screen Doors sync
    const stIdx = this.findCurrentStationZone();
    if (this.doorState === 'opening') {
      this.doorProgress = Math.min(1, this.doorProgress + dt * 0.72);
      if (this.doorProgress >= 1) this.doorState = 'open';
    } else if (this.doorState === 'closing') {
      this.doorProgress = Math.max(0, this.doorProgress - dt * 0.78);
      if (this.doorProgress <= 0) this.doorState = 'closed';
    }
    const playerDoorLocalSide: -1 | 1 =
      this.trackLine === 'A'
        ? this.direction === 'forward' ? -1 : 1
        : this.direction === 'forward' ? 1 : -1;
    this.train.doors.forEach((d) => {
      const slide = d.side === playerDoorLocalSide ? this.doorProgress * 0.56 : 0;
      d.left.position.z = d.baseLeftZ - slide;
      d.right.position.z = d.baseRightZ + slide;
    });
    if (stIdx >= 0) {
      // Open ONLY the player's adjacent side-platform PSD (aligned with Object3D.lookAt local -X = +right)
      const stationPsdSide: -1 | 1 = this.trackLine === 'A' ? -1 : 1;
      this.stations.setStationDoorProgress(stIdx, this.doorProgress, stationPsdSide);
    }

    // ATO / GoA3 Automatic Driving Mode
    const nextInfo = this.getNextStationInfo();
    if (this.drivingMode === 'ato' && !this.emergencyBrake) {
      const rawDistToNext = this.direction === 'forward'
        ? this.track.stationDistances[nextInfo.idx] - this.s
        : this.s - this.track.stationDistances[nextInfo.idx];
      if (this.doorState !== 'closed') {
        this.notch = -2;
        this.atoDwellTimer += dt;
        if (this.atoDwellTimer > 4.5) {
          this.atoDwellTimer = 0;
          this.closeDoors();
        }
      } else if (stIdx === nextInfo.idx && Math.abs(rawDistToNext) < 2.2 && !this.visitedStationIndices.has(stIdx)) {
        this.speedMs = 0;
        this.notch = -2;
        this.atoDwellTimer = 0;
        this.openDoors();
      } else {
        // Compute target braking curve
        const targetKmh = Math.min(
          speedLimitKmh - 2,
          rawDistToNext < 95 ? Math.max(8, Math.sqrt(Math.max(0, rawDistToNext) * 18)) : speedLimitKmh - 2,
        );
        const curKmh = this.speedMs * 3.6;
        if (curKmh < targetKmh - 3) this.notch = 3;
        else if (curKmh > targetKmh + 2.5) this.notch = -2;
        else this.notch = 0;
      }
    }

    // Train Physics (inertia, traction, wet-rail brake reduction, gradient force, door interlock)
    const spec = this.train.spec;
    const halfTrainLen = spec.carCount * (spec.carLength + spec.gap) * 0.5;
    const safeMinS = this.track.bufferMinS + halfTrainLen + 4;
    const safeMaxS = this.track.bufferMaxS - halfTrainLen - 4;
    let dirSign = this.direction === 'forward' ? 1 : -1;
    let stepM = 0;

    if (this.autoSwitchState) {
      // Real 3-phase automatic S-curve wesel maneuver (out across switch -> pause -> return onto target platform)
      const sw = this.autoSwitchState;
      const zone = this.track.switchZones[sw.zoneIndex];
      if (sw.phase === 'out_across') {
        const targetOutS =
          sw.switchOutDir === 1 ? zone.endS + halfTrainLen + 2.5 : zone.startS - halfTrainLen - 2.5;
        const distRemain = (targetOutS - this.s) * sw.switchOutDir;
        const targetSpd = distRemain < 14 ? Math.max(1.8, distRemain * 0.36) : 5.0; // ~18 km/h through wesel
        this.speedMs = THREE.MathUtils.damp(this.speedMs, targetSpd, 4.5, dt);
        this.smoothedAccel = 0;
        this.notch = 1;
        stepM = this.speedMs * dt;
        this.s = THREE.MathUtils.clamp(this.s + sw.switchOutDir * stepM, safeMinS, safeMaxS);
        if (distRemain <= 0.45) {
          this.s = targetOutS;
          this.speedMs = 0;
          this.notch = 0;
          this.trackLine = sw.targetTrack;
          this.activeTraversal = null;
          this.track.setSwitchPosition(sw.zoneIndex, 'normal');
          sw.phase = 'pause_reverse';
          sw.pauseTimer = 0.85;
          this.showAlert(`Melintasi wesel selesai — kembali ke peron Jalur ${this.trackLine}.`, 'info', 2.4);
        }
        dirSign = sw.switchOutDir;
      } else if (sw.phase === 'pause_reverse') {
        this.speedMs = 0;
        this.notch = -1;
        sw.pauseTimer -= dt;
        if (sw.pauseTimer <= 0) {
          sw.phase = 'return_platform';
        }
      } else {
        const platS = this.track.stationDistances[sw.stationIndex];
        const moveSign: 1 | -1 = sw.switchOutDir === 1 ? -1 : 1;
        const distRemain = (platS - this.s) * moveSign;
        const targetSpd = distRemain < 18 ? Math.max(1.5, distRemain * 0.34) : 5.8; // ~21 km/h back into platform
        this.speedMs = THREE.MathUtils.damp(this.speedMs, targetSpd, 4.5, dt);
        this.smoothedAccel = 0;
        this.notch = -1;
        stepM = this.speedMs * dt;
        this.s += moveSign * stepM;
        if (distRemain <= 0.25) {
          this.s = platS;
          this.speedMs = 0;
          this.notch = 0;
          this.direction = sw.switchOutDir === 1 ? 'forward' : 'reverse';
          this.aiDir = this.direction === 'forward' ? 'reverse' : 'forward';
          this.lastAnnouncedStation = -1;
          this.prefetchedApproachStation = -1;
          this.safetyNoticeTimer = 22;
          this.isTerminusReached = false;
          const routeNow = ROUTES[this.config.routeId];
          const destNow =
            this.direction === 'forward'
              ? routeNow.stations[routeNow.stations.length - 1].shortName
              : routeNow.stations[0].shortName;
          const aiDestNow =
            this.aiDir === 'forward'
              ? routeNow.stations[routeNow.stations.length - 1].shortName
              : routeNow.stations[0].shortName;
          this.train.setDestination(destNow);
          this.aiPool.forEach((entry) => entry.train.setDestination(aiDestNow));
          this.aiTargetStationIdx = this.pickNextAiStationIdx(this.aiS, this.aiDir, -1);
          this.autoSwitchState = null;
          this.showAlert(`Manuver wesel selesai! Siap di Jalur ${this.trackLine} menuju ${destNow}.`, 'success', 3.4);
          this.emitTelemetry();
        }
        dirSign = moveSign;
      }
      this.distanceTraveledM += stepM;
      this.wheelRotation += (stepM * dirSign) / 0.42;
    } else {
      const gradPct = this.track.getGradientAt(this.s) * (this.direction === 'forward' ? 1 : -1);
      const gripFactor = 1 - rainFactorTarget * 0.24; // Longer braking distance in rain!
      let accel = 0;

      if (this.emergencyBrake) {
        accel = -spec.emergencyBrakeMs2 * gripFactor;
      } else if (this.doorState !== 'closed') {
        // Interlock prevents traction while doors are open
        accel = this.speedMs > 0 ? -spec.serviceBrakeMs2 : 0;
      } else if (this.notch > 0) {
        accel = (this.notch / 4) * spec.maxAccelMs2;
      } else if (this.notch < 0) {
        accel = (this.notch / 4) * spec.serviceBrakeMs2 * gripFactor;
      } else {
        // Natural aerodynamic & rolling drag
        accel = -0.055 - this.speedMs * 0.008;
      }

      // Slope gravity component + jerk-limited smooth acceleration curve for realistic ride comfort
      const targetAccel = accel - (gradPct / 100) * 1.4;
      this.smoothedAccel = this.emergencyBrake
        ? targetAccel
        : THREE.MathUtils.damp(this.smoothedAccel, targetAccel, 6.5, dt);

      this.speedMs = THREE.MathUtils.clamp(
        this.speedMs + this.smoothedAccel * dt,
        0,
        (spec.maxSpeedKmh + 10) / 3.6,
      );
      if (this.speedMs < 0.05 && this.notch <= 0 && !this.emergencyBrake) this.speedMs = 0;
      if (this.speedMs < 0.05 && this.emergencyBrake) this.speedMs = 0;

      stepM = this.speedMs * dt;
      const nextS = this.s + dirSign * stepM;
      if (nextS <= safeMinS || nextS >= safeMaxS) {
        if (this.speedMs > 1.2 && !this.emergencyBrake) {
          this.emergencyBrake = true;
          this.emergencyBrakeCount++;
          this.audio.playAlertTone();
          this.showAlert('REM BATAS UJUNG REL (BUFFER STOP) AKTIF!', 'danger', 3.0);
        }
        this.s = THREE.MathUtils.clamp(nextS, safeMinS, safeMaxS);
        this.speedMs = 0;
      } else {
        this.s = nextS;
      }
      this.distanceTraveledM += stepM;
      this.wheelRotation += (stepM * dirSign) / 0.42;

      // Manual wesel (S-curve crossover) entry/commit/exit detection
      if (!this.activeTraversal) {
        const nearest = this.track.getNearestSwitchZone(this.s, 95);
        if (nearest && nearest.zone.position === 'reversed') {
          const leadS = this.s + dirSign * halfTrainLen;
          if (dirSign === 1 && leadS >= nearest.zone.startS - 0.5 && leadS <= nearest.zone.endS) {
            this.activeTraversal = {
              zoneIndex: nearest.index,
              fromTrack: this.trackLine,
              toTrack: this.trackLine === 'A' ? 'B' : 'A',
              crossDir: 1,
            };
          } else if (dirSign === -1 && leadS <= nearest.zone.endS + 0.5 && leadS >= nearest.zone.startS) {
            this.activeTraversal = {
              zoneIndex: nearest.index,
              fromTrack: this.trackLine,
              toTrack: this.trackLine === 'A' ? 'B' : 'A',
              crossDir: -1,
            };
          }
        }
      } else {
        const z = this.track.switchZones[this.activeTraversal.zoneIndex];
        if (this.activeTraversal.crossDir === 1) {
          if (this.s - halfTrainLen > z.endS + 0.25) {
            this.trackLine = this.activeTraversal.toTrack;
            this.activeTraversal = null;
            this.showAlert(`Pindah jalur selesai di Jalur ${this.trackLine}.`, 'success', 2.6);
          } else if (this.s + halfTrainLen < z.startS - 0.6) {
            this.activeTraversal = null;
          }
        } else {
          if (this.s + halfTrainLen < z.startS - 0.25) {
            this.trackLine = this.activeTraversal.toTrack;
            this.activeTraversal = null;
            this.showAlert(`Pindah jalur selesai di Jalur ${this.trackLine}.`, 'success', 2.6);
          } else if (this.s - halfTrainLen > z.endS + 0.6) {
            this.activeTraversal = null;
          }
        }
      }
    }

    // Strict ATP Speed limit check & auto-braking
    const speedKmh = this.speedMs * 3.6;
    if (speedKmh > this.maxSpeedRecordedKmh) this.maxSpeedRecordedKmh = speedKmh;
    const overspeed = speedKmh > speedLimitKmh + 2.5;
    if (overspeed) {
      this.overspeedTimer += dt;
      if (this.overspeedTimer > 1.2) {
        if (Math.floor(this.overspeedTimer) > Math.floor(this.overspeedTimer - dt)) {
          this.overspeedEvents++;
          this.comfortRating = Math.max(20, this.comfortRating - 2.5);
          this.audio.playAlertTone();
          this.showAlert(`MELEBIHI BATAS KECEPATAN (${Math.round(speedKmh)} / ${speedLimitKmh} km/j)`, 'warning', 1.8);
        }
      }
      // Strict ATP emergency brake if exceeding limit > 2.6s or +10 km/j over limit!
      if ((speedKmh > speedLimitKmh + 10 || this.overspeedTimer > 2.6) && !this.emergencyBrake) {
        this.toggleEmergencyBrake();
        this.showAlert('ATP INTERVENSI: REM DARURAT BATAS KECEPATAN!', 'danger', 2.8);
      }
    } else {
      this.overspeedTimer = 0;
    }

    // Pre-fetch upcoming Indonesian announcement ~390m ahead so Web Audio plays immediately at approach mark
    if (
      this.autoAnnouncementEnabled &&
      nextInfo.distanceM > 280 &&
      nextInfo.distanceM < 410 &&
      nextInfo.idx !== this.prefetchedApproachStation
    ) {
      this.prefetchedApproachStation = nextInfo.idx;
      this.audio.prefetchVoice(this.buildApproachAnnouncement(nextInfo.idx, nextInfo.name));
    }

    // Auto approach announcement ~240m calibrated before station (with dedicated stasiun akhir wording)
    if (
      this.autoAnnouncementEnabled &&
      nextInfo.distanceM > 140 &&
      nextInfo.distanceM < 250 &&
      nextInfo.idx !== this.lastAnnouncedStation
    ) {
      this.lastAnnouncedStation = nextInfo.idx;
      this.safetyNoticeTimer = Math.max(this.safetyNoticeTimer, 18);
      this.audio.playChimeAndAnnounce(this.buildApproachAnnouncement(nextInfo.idx, nextInfo.name));
    }

    // Periodic Indonesian LRT priority seat & passenger safety announcements between stations
    if (
      this.autoAnnouncementEnabled &&
      this.speedMs > 5.0 &&
      nextInfo.distanceM > 280 &&
      this.doorState === 'closed'
    ) {
      this.safetyNoticeTimer -= dt;
      if (this.safetyNoticeTimer <= 0) {
        this.safetyNoticeTimer = 42;
        const safetyMessages = [
          'Mohon perhatian. Kursi prioritas diperuntukkan bagi lanjut usia, ibu hamil, penyandang disabilitas, serta penumpang yang membawa anak kecil. Terima kasih atas kepedulian Anda.',
          'Demi kenyamanan dan keselamatan bersama, mohon tetap berpegangan pada pegangan tangan, perhatikan barang bawaan Anda, dan tidak makan, minum, maupun merokok di dalam kereta.',
          'Pemberitahuan kepada seluruh penumpang, mohon selalu mendahulukan penumpang yang akan turun dan menjaga kebersihan di dalam rangkaian kereta maupun area stasiun.',
        ];
        const msg = safetyMessages[this.safetyNoticeIndex % safetyMessages.length];
        this.safetyNoticeIndex += 1;
        this.audio.playChimeAndAnnounce(msg, { withChime: true });
      }
    }

    // Animate train cars, bogie wheels, wipers, driver lever & hand
    const accelMs2 = dt > 0.001 ? (this.speedMs - this.lastSpeedMs) / dt : 0;
    this.lastSpeedMs = this.speedMs;
    this.placeTrainCars(dt);
    this.train.bogieWheels.forEach((ws) => {
      ws.rotation.x = this.wheelRotation;
    });

    const targetLeverRot = -(this.emergencyBrake ? -4.5 : this.notch) * 0.14;
    this.train.leverPivot.rotation.x = THREE.MathUtils.damp(this.train.leverPivot.rotation.x, targetLeverRot, 10, dt);
    this.train.driverHand.position.z = -0.18 + Math.sin(targetLeverRot) * 0.24;
    this.train.driverHand.position.y = 0.44 + Math.cos(targetLeverRot) * 0.04;

    if (this.wiperOn) {
      this.wiperPhase += dt * 4.2;
      const wAng = Math.sin(this.wiperPhase) * 0.72;
      this.train.wiperLeft.rotation.z = wAng;
      this.train.wiperRight.rotation.z = wAng;
    } else {
      this.train.wiperLeft.rotation.z = THREE.MathUtils.damp(this.train.wiperLeft.rotation.z, 0, 5, dt);
      this.train.wiperRight.rotation.z = THREE.MathUtils.damp(this.train.wiperRight.rotation.z, 0, 5, dt);
    }

    // Update signals, lighting, environment, traffic, realistic humans (station + inside carriages)
    const aiTrackLineNow: 'A' | 'B' = this.trackLine === 'A' ? 'B' : 'A';
    const sigAspect = this.track.updateSignals(
      this.s,
      this.direction,
      this.trackLine,
      this.aiSpawnDelayTimer > 0 ? undefined : this.aiS,
      aiTrackLineNow,
      this.aiDir,
    );
    const focus = this.train.cars[0].position;
    const preset = GRAPHICS_PRESETS[this.graphicsQuality];
    const effectiveRainCap = this.batterySaver
      ? Math.min(preset.rainParticles, 280)
      : this.screenRecordMode
        ? Math.min(preset.rainParticles, 450)
        : preset.rainParticles;
    const { nightFactor, rainFactor } = this.envRig.update(
      dt,
      this.timeHour,
      this.weather,
      focus,
      effectiveRainCap,
      this.renderer,
      this.reflectionsEnabled,
      this.lightingMode,
    );

    const rushBase = isRushHour(this.timeHour) ? 1.0 : 0.35;
    const rush = THREE.MathUtils.clamp(rushBase * this.missionEngine.rushCrowdMultiplier, 0.35, 1.35);
    const doorsOpenNow = this.doorState === 'open' || this.doorState === 'opening';
    const humanPlatformSide: -1 | 1 = this.trackLine === 'A' ? 1 : -1;
    const paxDoorLocalSide: -1 | 1 =
      this.trackLine === 'A'
        ? this.direction === 'forward' ? -1 : 1
        : this.direction === 'forward' ? 1 : -1;
    const lateralSway = Math.sin(this.suspPhase * 0.85) * 0.008 * Math.min(1, this.speedMs / 18);

    this.city.setNightFactor(nightFactor);
    this.city.setWetness(rainFactor);
    this.stations.setNightFactor(nightFactor);
    this.updateStationNightLights(nightFactor);
    this.city.updateTraffic(
      dt,
      rush,
      nightFactor,
      rainFactor,
      this.batterySaver ? preset.trafficDensity * 0.65 : preset.trafficDensity,
      this.s,
      preset.drawDistance,
      this.trafficCondition,
    );
    this.stationHumans.update(dt, this.s, stIdx, doorsOpenNow, humanPlatformSide, rush, preset.npcDensity);
    const carriageUpdateMode =
      this.cameraMode === 'passenger' || this.cameraMode === 'interior' || this.doorProgress > 0.02
        ? 'full'
        : this.cameraMode === 'driver'
          ? 'hidden'
          : 'throttled';
    this.carriagePassengers?.update(
      dt,
      accelMs2,
      lateralSway,
      this.doorProgress,
      paxDoorLocalSide,
      rush,
      preset.npcDensity,
      carriageUpdateMode,
    );

    // Update companion AI LRT train running on the LEFT parallel track!
    this.stepAiTrain(dt, nightFactor, rainFactor, false);

    // Balanced soft neutral-white night headlamps (crisp concrete/rail detail, zero blinding glare!)
    const lightBoost =
      this.lightingMode === 'sinematik' ? 1.15 : this.lightingMode === 'hemat' ? 0.8 : 1.0;
    const beamOn = this.lightsOn ? Math.max(nightFactor * 48 + 6, rainFactor * 26) * lightBoost : 0;
    if (this.train.headlightSpotLeft) this.train.headlightSpotLeft.intensity = beamOn;
    if (this.train.headlightSpotRight) this.train.headlightSpotRight.intensity = beamOn;
    if (this.train.tailLight) this.train.tailLight.intensity = this.lightsOn ? 1.5 + nightFactor * 2.8 : 0;
    this.train.headlightsFront.emissiveIntensity = this.lightsOn ? 1.95 + nightFactor * 0.65 : 0.15;
    this.train.headlightsRear.emissiveIntensity = this.lightsOn ? 1.85 + nightFactor * 0.55 : 0.15;
    if (this.train.cabLight) this.train.cabLight.intensity = this.cabLightOn ? 0.95 + nightFactor * 1.1 : 0.15;
    const showInteriorPoints =
      (!this.batterySaver && this.graphicsQuality !== 'low') ||
      this.cameraMode === 'passenger' ||
      this.cameraMode === 'interior' ||
      this.doorProgress > 0.05;
    const intPointPower = showInteriorPoints ? (1.1 + nightFactor * 1.9) * lightBoost : 0;
    this.train.interiorPointLights.forEach((pLight) => {
      pLight.intensity = intPointPower;
    });
    this.train.interiorLights.emissiveIntensity = 0.85 + nightFactor * 1.35;

    // Step MissionStateEngine (Challenge countdown & dynamic objectives, Career 6-Stage Tutorial, Training checks)
    const offsetActiveNow =
      Math.abs(this.camYaw) > 0.03 ||
      Math.abs(this.camPitch) > 0.03 ||
      (this.cameraMode === 'third_person' && Math.abs(this.freeOrbitYaw) > 0.05) ||
      (this.cameraMode === 'free' &&
        (Math.abs(this.freeOrbitYaw - 0.6) > 0.05 || Math.abs(this.freeOrbitDist - 28) > 1.5));
    const alignNowM = stIdx >= 0 ? this.s - this.track.stationDistances[stIdx] : 0;
    this.missionEngine.step({
      dt,
      speedKmh,
      speedLimitKmh,
      overspeed,
      notch: this.notch,
      emergencyBrake: this.emergencyBrake,
      doorState: this.doorState,
      lightsOn: this.lightsOn,
      cameraMode: this.cameraMode,
      cameraOffsetActive: offsetActiveNow,
      atStationIndex: stIdx,
      stationAlignmentMeters: alignNowM,
      stopsCompleted: Math.max(0, this.visitedStationIndices.size - 1),
      nextStationIndex: nextInfo.idx,
      signalAspect: sigAspect as SignalAspect,
      comfortRating: this.comfortRating,
    });
    if (this.missionEngine.scoreDeltaAccumulator !== 0) {
      this.score = Math.max(0, this.score + this.missionEngine.scoreDeltaAccumulator);
      this.missionEngine.scoreDeltaAccumulator = 0;
    }
    if (
      this.missionEngine.modeId === 'challenge' &&
      this.missionEngine.countdownSeconds !== null &&
      this.missionEngine.countdownSeconds <= 0 &&
      !this.missionEnded
    ) {
      this.missionEnded = true;
      this.showAlert('Waktu tantangan selesai!', 'warning', 3.0);
      setTimeout(() => this.finishTrip(), 1100);
    } else if (
      this.missionEngine.modeId === 'career' &&
      this.missionEngine.careerMission.isTutorial &&
      this.missionEngine.getCompletedTutorialStages() >= 6 &&
      !this.missionEnded
    ) {
      this.missionEnded = true;
      this.showAlert('Tutorial 6 Tahap berhasil diselesaikan!', 'success', 3.5);
      setTimeout(() => this.finishTrip(), 1500);
    }

    // Dynamic passenger crowd acoustics shifting smoothly by camera location, station proximity & door state
    let nearestStationDist = Infinity;
    for (const sd of this.track.stationDistances) {
      nearestStationDist = Math.min(nearestStationDist, Math.abs(this.s - sd));
    }
    const nearStationFactor = THREE.MathUtils.clamp(1 - nearestStationDist / 160, 0, 1);
    const crowdLoc =
      this.cameraMode === 'driver'
        ? 'cab'
        : this.cameraMode === 'passenger' || this.cameraMode === 'interior'
          ? 'interior'
          : nearestStationDist < 75
            ? 'station'
            : 'outside';
    this.audio.setCrowdAcousticState(crowdLoc, doorsOpenNow, nearStationFactor, (0.45 + rush * 0.55) * preset.npcDensity);

    // Audio synthesizer update
    this.audio.update(
      dt,
      speedKmh,
      this.notch,
      this.emergencyBrake,
      rainFactor,
      this.doorState === 'opening' || this.doorState === 'closing',
      rush,
    );

    // Update camera smoothly
    this.updateCamera(dt, speedKmh);

    // Refresh cab canvas screen @ 10Hz + carriage digital PIDS screen @ ~3Hz
    this.cabScreenTimer += dt;
    if (this.cabScreenTimer >= 0.1) {
      this.cabScreenTimer = 0;
      this.train.updateCabScreen(
        speedKmh,
        speedLimitKmh,
        this.notch,
        this.doorState !== 'closed',
        this.drivingMode === 'ato',
        this.emergencyBrake,
        nextInfo.name,
      );
    }

    this.pidsTimer += dt;
    if (this.pidsTimer >= 0.35) {
      this.pidsTimer = 0;
      const routeNow = ROUTES[this.config.routeId];
      const curStName = stIdx >= 0 ? routeNow.stations[stIdx].name : nextInfo.name;
      const destShort =
        this.direction === 'forward'
          ? routeNow.stations[routeNow.stations.length - 1].shortName
          : routeNow.stations[0].shortName;
      this.train.updatePids(routeNow.shortName, curStName, nextInfo.name, destShort, speedKmh, doorsOpenNow);
    }

    // Emit React telemetry @ ~10Hz
    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.1) {
      this.telemetryTimer = 0;
      this.emitTelemetry(sigAspect);
    }
  }

  private placeTrainCars(dt: number): void {
    if (!this.track || !this.train) return;
    const spec = this.train.spec;
    const spacing = spec.carLength + spec.gap;
    const centerBias = ((spec.carCount - 1) * spacing) / 2;
    const dirSign = this.direction === 'forward' ? 1 : -1;

    this.suspPhase += dt * (2.5 + this.speedMs * 0.5);
    // Keep cab, front, passenger, and interior cameras 100% vibration-free; subtle suspension sway only on external views
    const steadyView =
      this.cameraMode === 'driver' ||
      this.cameraMode === 'front' ||
      this.cameraMode === 'passenger' ||
      this.cameraMode === 'interior';
    const speedFactor = steadyView ? 0 : Math.min(1, this.speedMs / 18);
    const bobY = Math.sin(this.suspPhase * 1.9) * 0.018 * speedFactor;
    const swayRoll = Math.sin(this.suspPhase * 0.85) * 0.008 * speedFactor;

    for (let i = 0; i < this.train.cars.length; i++) {
      // Center full trainset symmetrically at this.s and follow S-curve wesel cleanly!
      const carS = this.s + dirSign * (centerBias - i * spacing);
      this.track.getPointAndFrameWithSwitch(carS, this.trackLine, this.activeTraversal, this._pos, this._tan, this._right);
      const car = this.train.cars[i];
      car.position.set(this._pos.x, this._pos.y + bobY * (i === 0 ? 1 : 0.7), this._pos.z);
      this._lookTarget.set(
        this._pos.x + this._tan.x * dirSign,
        this._pos.y + this._tan.y * dirSign + bobY * 0.6,
        this._pos.z + this._tan.z * dirSign,
      );
      car.lookAt(this._lookTarget);
      if (swayRoll !== 0) car.rotateZ(swayRoll);
    }
  }

  private getActiveAi(): { trainId: TrainId; train: BuiltTrain; passengers: BuiltCarriagePassengers } | null {
    return this.aiPool[this.activeAiIdx] ?? null;
  }

  private closeAllAiDoors(): void {
    this.aiPool.forEach((entry) => {
      entry.train.doors.forEach((d) => {
        d.left.position.z = d.baseLeftZ;
        d.right.position.z = d.baseRightZ;
      });
    });
  }

  private pickNextAiStationIdx(sPos: number, dir: RouteDirection, excludeIdx: number): number {
    if (!this.track) return -1;
    const dists = this.track.stationDistances;
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < dists.length; i++) {
      if (i === excludeIdx) continue;
      const ahead = dir === 'forward' ? dists[i] - sPos : sPos - dists[i];
      if (ahead >= -1.5 && ahead < bestDist) {
        bestDist = ahead;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private switchToNextAiTrain(preferredAheadDist = 420): void {
    if (!this.track || this.aiPool.length === 0) return;
    this.activeAiIdx = (this.activeAiIdx + 1) % this.aiPool.length;
    this.aiCycleCount += 1;

    this.aiPool.forEach((entry, idx) => {
      const vis = idx === this.activeAiIdx;
      entry.train.cars.forEach((c) => {
        c.visible = vis;
      });
    });

    const active = this.getActiveAi();
    if (!active) return;

    const route = ROUTES[this.config.routeId];
    const aiDest =
      this.aiDir === 'forward'
        ? route.stations[route.stations.length - 1].shortName
        : route.stations[0].shortName;
    active.train.setDestination(aiDest);

    const halfTrainLen =
      active.train.spec.carCount * (active.train.spec.carLength + active.train.spec.gap) * 0.5;
    const safeMin = this.track.bufferMinS + halfTrainLen + 10;
    const safeMax = this.track.bufferMaxS - halfTrainLen - 10;
    const dirSign = this.direction === 'forward' ? 1 : -1;
    const desired = this.s + dirSign * preferredAheadDist;
    if (desired >= safeMin && desired <= safeMax) {
      this.aiS = desired;
    } else {
      // Near terminus buffer: start gracefully from opposite overrun end so it approaches head-on
      this.aiS = this.aiDir === 'forward' ? safeMin + 12 : safeMax - 12;
    }
    this.aiSpeedMs = 11.5;
    this.aiLastSpeedMs = 11.5;
    this.aiStopState = 'cruising';
    this.aiLastStoppedStationIdx = -1;
    this.aiDwellTimer = 0;
    this.aiDoorProgress = 0;
    this.closeAllAiDoors();
    this.aiTargetStationIdx = this.pickNextAiStationIdx(this.aiS, this.aiDir, -1);

    // Refresh passenger occupancy mix for this cycle so every passing train looks varied & populated
    const cycleRush = [0.76, 0.94, 0.64, 0.88][this.aiCycleCount % 4];
    active.passengers.update(0, 0, 0, 0, 1, cycleRush, 1.0, 'full');
  }

  private placeAiTrainCars(): void {
    const active = this.getActiveAi();
    if (!this.track || !active) return;
    const spec = active.train.spec;
    const spacing = spec.carLength + spec.gap;
    const centerBias = ((spec.carCount - 1) * spacing) / 2;
    const aiDirSign = this.aiDir === 'forward' ? 1 : -1;
    // Opposite parallel track: LEFT of player when going forward on Track A; RIGHT of reversed camera when going reverse on Track A!
    const aiTrackLine: 'A' | 'B' = this.trackLine === 'A' ? 'B' : 'A';

    for (let i = 0; i < active.train.cars.length; i++) {
      const carS = this.aiS + aiDirSign * (centerBias - i * spacing);
      this.track.getPointAndFrame(carS, aiTrackLine, this._pos, this._tan, this._right);
      const car = active.train.cars[i];
      car.position.copy(this._pos);
      this._lookTarget.set(
        this._pos.x + this._tan.x * aiDirSign,
        this._pos.y + this._tan.y * aiDirSign,
        this._pos.z + this._tan.z * aiDirSign,
      );
      car.lookAt(this._lookTarget);
    }
  }

  private stepAiTrain(dt: number, nightFactor: number, rainFactor: number, isMenuPreview: boolean): void {
    const active = this.getActiveAi();
    if (!this.track || !active) return;
    const dirSign = this.direction === 'forward' ? 1 : -1;
    const halfTrainLen =
      active.train.spec.carCount * (active.train.spec.carLength + active.train.spec.gap) * 0.5;
    const safeMin = this.track.bufferMinS + halfTrainLen + 10;
    const safeMax = this.track.bufferMaxS - halfTrainLen - 10;

    this.aiHornCooldown = Math.max(0, this.aiHornCooldown - dt);
    this.aiModeTimer += dt;

    // Realistic dual-track operation: AI ALWAYS runs in the opposite direction on the opposite parallel track
    this.aiDir = this.direction === 'forward' ? 'reverse' : 'forward';
    this.aiMode = 'oncoming';

    // Natural headway delay after reversing so oncoming train glides in later instead of popping immediately
    if (this.aiSpawnDelayTimer > 0 && !isMenuPreview) {
      this.aiSpawnDelayTimer -= dt;
      this.aiTrainLight.intensity = 0;
      this.aiDistanceToPlayer = 999;
      if (this.aiSpawnDelayTimer <= 0) {
        this.aiSpawnDelayTimer = 0;
        this.switchToNextAiTrain(640);
      } else {
        return;
      }
    }
    const aiDirSign = this.aiDir === 'forward' ? 1 : -1;
    const aiTrackLine: 'A' | 'B' = this.trackLine === 'A' ? 'B' : 'A';
    const trackLimitMs = this.track.getSpeedLimitAt(this.aiS) / 3.6;

    // Ensure valid next station target along aiDir
    if (this.aiTargetStationIdx < 0) {
      this.aiTargetStationIdx = this.pickNextAiStationIdx(this.aiS, this.aiDir, this.aiLastStoppedStationIdx);
    }

    // Station stopping & brief dwell cycle (only during active gameplay; menu preview cruises smoothly)
    let targetSpd = isMenuPreview ? Math.min(12.5, trackLimitMs) : Math.min(16.5, trackLimitMs);
    if (!isMenuPreview) {
      // Respect red signals directly ahead along AI travel direction
      let aiSignalSlow = false;
      let aiSignalStop = false;
      for (const sig of this.track.signals) {
        if (sig.side !== aiTrackLine) continue;
        const ahead = (sig.s - this.aiS) * aiDirSign;
        if (ahead > 4 && ahead < 85) {
          if (sig.redMat.color.r > 0.5) aiSignalStop = true;
          else if (sig.yellowMat.color.r > 0.5 && ahead < 60) aiSignalSlow = true;
        }
      }

      if (this.aiStopState === 'dwell') {
        this.aiSpeedMs = 0;
        targetSpd = 0;
        this.aiDwellTimer += dt;
        const dwellDuration = 4.6;
        if (this.aiDwellTimer < dwellDuration - 1.25) {
          this.aiDoorProgress = Math.min(1, this.aiDoorProgress + dt * 0.9);
        } else {
          this.aiDoorProgress = Math.max(0, this.aiDoorProgress - dt * 0.95);
        }
        if (this.aiDwellTimer >= dwellDuration) {
          this.aiDoorProgress = 0;
          this.aiDwellTimer = 0;
          this.aiLastStoppedStationIdx = this.aiTargetStationIdx;
          this.aiStopState = 'departing';
          this.aiTargetStationIdx = this.pickNextAiStationIdx(this.aiS, this.aiDir, this.aiLastStoppedStationIdx);
        }
      } else {
        this.aiDoorProgress = Math.max(0, this.aiDoorProgress - dt * 1.1);
        if (this.aiTargetStationIdx >= 0) {
          const stS = this.track.stationDistances[this.aiTargetStationIdx];
          const distToSt = (stS - this.aiS) * aiDirSign;
          if (distToSt >= -1.5 && distToSt <= 115) {
            this.aiStopState = 'decelerating';
            const brakeSpd = Math.sqrt(2 * 0.95 * Math.max(0, distToSt));
            targetSpd = Math.min(targetSpd, brakeSpd);
            if (distToSt <= 1.8 && this.aiSpeedMs < 3.6) {
              this.aiS = stS;
              this.aiSpeedMs = 0;
              this.aiStopState = 'dwell';
              this.aiDwellTimer = 0;
              targetSpd = 0;
            }
          } else if (this.aiStopState === 'departing' && this.aiSpeedMs > 5.5) {
            this.aiStopState = 'cruising';
          }
        }
        if (aiSignalStop && this.aiStopState !== 'dwell') {
          targetSpd = 0;
        } else if (aiSignalSlow) {
          targetSpd = Math.min(targetSpd, 7.5);
        }
      }
    }

    if (this.aiStopState !== 'dwell') {
      const accelRate = targetSpd < this.aiSpeedMs ? 2.2 : 1.15;
      this.aiSpeedMs = THREE.MathUtils.damp(this.aiSpeedMs, targetSpd, accelRate, dt);
      if (this.aiSpeedMs < 0.08 && targetSpd === 0) this.aiSpeedMs = 0;
      this.aiS += aiDirSign * this.aiSpeedMs * dt;
    }

    // Recycle & alternate LRT Jakarta <-> LRT Jabodebek safely outside player view (never teleport mid-screen!)
    const relAlong = (this.aiS - this.s) * dirSign;
    if (this.aiS <= safeMin || this.aiS >= safeMax || relAlong < -460) {
      this.switchToNextAiTrain(420);
    }

    this.aiS = THREE.MathUtils.clamp(this.aiS, safeMin, safeMax);
    this.aiWheelRot += (this.aiSpeedMs * dt) / 0.42;
    active.train.bogieWheels.forEach((ws) => {
      ws.rotation.x = this.aiWheelRot;
    });

    // Animate AI carriage sliding doors strictly on the platform side only (opposite track-side doors stay tightly closed!)
    const aiDoorLocalSide: -1 | 1 =
      aiTrackLine === 'A'
        ? this.aiDir === 'forward' ? -1 : 1
        : this.aiDir === 'forward' ? 1 : -1;
    active.train.doors.forEach((d) => {
      const aiSlide = d.side === aiDoorLocalSide ? this.aiDoorProgress * 0.56 : 0;
      d.left.position.z = d.baseLeftZ - aiSlide;
      d.right.position.z = d.baseRightZ + aiSlide;
    });

    // Soft neutral-white exterior headlamps/taillights & clear interior strips (balanced night visibility, zero glare!)
    active.train.headlightsFront.emissiveIntensity = 2.05 + nightFactor * 0.65 + rainFactor * 0.35;
    active.train.headlightsRear.emissiveIntensity = 1.85 + nightFactor * 0.55;
    active.train.interiorLights.emissiveIntensity = 0.9 + nightFactor * 1.4;

    this.placeAiTrainCars();

    // Update single reusable warm interior light inside active AI train at night so passengers stand out through glass!
    const midCarIdx = Math.min(1, active.train.cars.length - 1);
    const midCar = active.train.cars[midCarIdx];
    this.aiTrainLight.position.set(midCar.position.x, midCar.position.y + 2.25, midCar.position.z);
    this.aiTrainLight.intensity = nightFactor > 0.05 ? nightFactor * 3.2 : 0;

    // Update passengers inside the active AI train (visible when moving AND stopped at stations!)
    const aiAccelMs2 = dt > 0.001 ? (this.aiSpeedMs - this.aiLastSpeedMs) / dt : 0;
    this.aiLastSpeedMs = this.aiSpeedMs;
    const aiLead = active.train.cars[0];
    const dist = this.camera.position.distanceTo(aiLead.position);
    this.aiDistanceToPlayer = Math.abs(this.aiS - this.s);
    const cycleRush = [0.76, 0.94, 0.64, 0.88][this.aiCycleCount % 4];
    const aiPaxMode = dist < 175 ? 'full' : dist < 420 ? 'throttled' : 'hidden';
    const preset = GRAPHICS_PRESETS[this.graphicsQuality];
    active.passengers.update(
      dt,
      aiAccelMs2,
      0,
      this.aiDoorProgress,
      aiDoorLocalSide,
      cycleRush,
      Math.max(0.72, preset.npcDensity),
      aiPaxMode,
    );

    // Refresh digital PIDS inside passing AI train ~1Hz when nearby
    this.aiPidsTimer += dt;
    if (dist < 140 && this.aiPidsTimer >= 0.95) {
      this.aiPidsTimer = 0;
      const routeNow = ROUTES[this.config.routeId];
      const nextIdx = THREE.MathUtils.clamp(
        this.aiTargetStationIdx >= 0 ? this.aiTargetStationIdx : 0,
        0,
        routeNow.stations.length - 1,
      );
      const nextName = routeNow.stations[nextIdx]?.name || routeNow.shortName;
      const destShort =
        this.aiDir === 'forward'
          ? routeNow.stations[routeNow.stations.length - 1].shortName
          : routeNow.stations[0].shortName;
      active.train.updatePids(
        routeNow.shortName,
        nextName,
        nextName,
        destShort,
        this.aiSpeedMs * 3.6,
        this.aiDoorProgress > 0.2,
      );
    }

    // Zero-GC spatial audio with Doppler shift + stereo pan + oncoming horn salute!
    this._camRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    this._toAi.subVectors(aiLead.position, this.camera.position);
    const pan = this._toAi.lengthSq() > 0.01 ? this._camRight.dot(this._toAi.normalize()) : -0.6;

    const playerVelAlong = this.speedMs * dirSign;
    const aiVelAlong = this.aiSpeedMs * aiDirSign;
    const relPosAlong = this.aiS - this.s;
    const closingSpeedMs = relPosAlong > 0 ? playerVelAlong - aiVelAlong : aiVelAlong - playerVelAlong;

    if (!isMenuPreview) {
      this.audio.updateAiTrainAudio(pan, dist, this.aiSpeedMs * 3.6, closingSpeedMs);
      if (dist > 18 && dist < 85 && relAlong > 12 && this.aiSpeedMs > 3 && this.aiHornCooldown <= 0) {
        this.aiHornCooldown = 16;
        this.audio.playAiPassHorn(pan, dist);
      }
    }
  }

  private camDesiredMenuLook(): void {
    if (!this.train) return;
    const lead = this.train.cars[0];
    this._camDesiredPos.set(
      lead.position.x + Math.cos(this.freeOrbitYaw) * 26,
      lead.position.y + 8.5,
      lead.position.z + Math.sin(this.freeOrbitYaw) * 26,
    );
    this._camDesiredLook.set(lead.position.x, lead.position.y + 2.1, lead.position.z);
    this.camera.position.lerp(this._camDesiredPos, 0.06);
    this.camera.lookAt(this._camDesiredLook);
  }

  private buildApproachAnnouncement(nextIdx: number, nextName: string): string {
    const route = ROUTES[this.config.routeId];
    const targetTerminus = this.direction === 'forward' ? route.stations.length - 1 : 0;
    const doorSideTxt = this.getDoorSideLabel();
    if (nextIdx === targetTerminus) {
      return `Perhatian penumpang, sesaat lagi kereta akan tiba di stasiun akhir perjalanan, Stasiun ${nextName}. Kami mengucapkan terima kasih telah menggunakan layanan ${TRAIN_SPECS[this.config.trainId].operator}. Harap periksa kembali barang bawaan Anda dan berhati-hati saat pintu sebelah ${doorSideTxt} dibuka.`;
    }
    return `Perhatian penumpang, sesaat lagi kereta akan tiba di Stasiun ${nextName}. Pintu sebelah ${doorSideTxt} akan dibuka. Harap bersiap dan periksa kembali barang bawaan Anda.`;
  }

  private updateStationNightLights(nightFactor: number): void {
    if (!this.track || nightFactor <= 0.12) {
      this.stationNightLightA.intensity = 0;
      this.stationNightLightB.intensity = 0;
      return;
    }
    let bestS = 0;
    let bestD = Infinity;
    for (const sd of this.track.stationDistances) {
      const d = Math.abs(this.s - sd);
      if (d < bestD) {
        bestD = d;
        bestS = sd;
      }
    }
    if (bestD > 190) {
      this.stationNightLightA.intensity = 0;
      this.stationNightLightB.intensity = 0;
      return;
    }
    const u = THREE.MathUtils.clamp(bestS / this.track.totalLength, 0.001, 0.999);
    this.track.centerCurve.getPointAt(u, this._frontPos);
    this.track.centerCurve.getTangentAt(u, this._frontTan).normalize();
    this._frontRight.crossVectors(this._frontTan, this._up).normalize();
    this.stationNightLightA.position.set(
      this._frontPos.x + this._frontRight.x * 5.2,
      this._frontPos.y + 5.2,
      this._frontPos.z + this._frontRight.z * 5.2,
    );
    this.stationNightLightB.position.set(
      this._frontPos.x - this._frontRight.x * 5.2,
      this._frontPos.y + 5.2,
      this._frontPos.z - this._frontRight.z * 5.2,
    );
    const power = nightFactor * 8.2;
    this.stationNightLightA.intensity = power;
    this.stationNightLightB.intensity = power;
  }

  private computeCameraDesiredPose(): void {
    if (!this.train || !this.track) return;
    const lead = this.train.cars[0];
    const rear = this.train.cars[this.train.cars.length - 1];
    this._camForward.set(0, 0, 1).applyQuaternion(lead.quaternion).normalize();
    this._camRight.crossVectors(this._camForward, this._up).normalize();

    const halfL = this.train.spec.carLength / 2;
    const yawSin = Math.sin(this.camYaw);
    const pitchSin = Math.sin(this.camPitch);

    if (this.cameraMode === 'driver') {
      // Strictly car-matrix-locked driver viewpoint (ZERO relative forward/backward drift over curves & hills!)
      this._carUp.set(0, 1, 0).applyQuaternion(lead.quaternion).normalize();
      this._carRight.crossVectors(this._camForward, this._carUp).normalize();
      this._camDesiredPos
        .copy(lead.position)
        .addScaledVector(this._carUp, 2.46)
        .addScaledVector(this._camForward, halfL - 1.48);
      this._camDesiredLook
        .copy(this._camDesiredPos)
        .addScaledVector(this._camForward, 36)
        .addScaledVector(this._carUp, -0.34 + pitchSin * 12)
        .addScaledVector(this._carRight, yawSin * 18);
    } else if (this.cameraMode === 'front') {
      // Rock-solid rail-locked Front Camera: sampled straight from spline + active wesel — ZERO jitter!
      const spec = this.train.spec;
      const dirSign = this.direction === 'forward' ? 1 : -1;
      const halfTrainLen = ((spec.carCount - 1) * (spec.carLength + spec.gap)) / 2;
      const frontS = this.s + dirSign * (halfTrainLen + halfL + 2.3);
      const lookS = frontS + dirSign * 42;
      this.track.getPointAndFrameWithSwitch(frontS, this.trackLine, this.activeTraversal, this._frontPos, this._frontTan, this._frontRight);
      this._frontTan.multiplyScalar(dirSign);
      this._frontRight.crossVectors(this._frontTan, this._up).normalize();
      this._camDesiredPos.copy(this._frontPos).addScaledVector(this._up, 2.28);

      // Pure spline forward look + optional user drag yaw/pitch (clamped safely ahead of the nose)
      this.track.getPointAndFrameWithSwitch(lookS, this.trackLine, this.activeTraversal, this._camDesiredLook, this._tan, this._right);
      this._camDesiredLook
        .addScaledVector(this._up, 1.95 + pitchSin * 14)
        .addScaledVector(this._frontRight, yawSin * 20);
    } else if (this.cameraMode === 'rear') {
      this._camDesiredPos
        .copy(rear.position)
        .addScaledVector(this._camForward, -12)
        .addScaledVector(this._camRight, yawSin * 6)
        .addScaledVector(this._up, 4.4 + pitchSin * 3);
      this._camDesiredLook
        .copy(lead.position)
        .addScaledVector(this._camRight, yawSin * 8)
        .addScaledVector(this._up, 2.2 + pitchSin * 5);
    } else if (this.cameraMode === 'side') {
      this._camDesiredPos
        .copy(lead.position)
        .addScaledVector(this._camRight, 15.5)
        .addScaledVector(this._up, 3.8 + pitchSin * 4)
        .addScaledVector(this._camForward, 4 + yawSin * 12);
      this._camDesiredLook.copy(lead.position).addScaledVector(this._up, 2.0);
    } else if (this.cameraMode === 'passenger') {
      // Strictly car-matrix-locked interior passenger viewpoints (zero Z drift or wall clipping)
      const pCarIdx = THREE.MathUtils.clamp(this.passengerCarIndex, 0, this.train.cars.length - 1);
      const pCar = this.train.cars[pCarIdx];
      this._carForward.set(0, 0, 1).applyQuaternion(pCar.quaternion).normalize();
      this._carUp.set(0, 1, 0).applyQuaternion(pCar.quaternion).normalize();
      this._carRight.crossVectors(this._carForward, this._carUp).normalize();

      let zOffset = -2.2;
      let latX = -0.82;
      let camY = 2.34;
      let lookLat = -14;
      let lookFwd = 6;
      let lookUp = 2.26;

      switch (this.passengerSeatPreset) {
        case 'window_left':
          latX = -0.84;
          zOffset = -2.1;
          camY = 2.34;
          lookLat = -16 + yawSin * 12;
          lookFwd = 7 + yawSin * 14;
          lookUp = 2.24 + pitchSin * 6;
          break;
        case 'window_right':
          latX = 0.84;
          zOffset = -2.1;
          camY = 2.34;
          lookLat = 16 + yawSin * 12;
          lookFwd = 7 + yawSin * 14;
          lookUp = 2.24 + pitchSin * 6;
          break;
        case 'seat_aisle':
          latX = -0.78;
          zOffset = -2.55;
          camY = 2.32;
          lookLat = 8 + yawSin * 12;
          lookFwd = 10;
          lookUp = 2.32 + pitchSin * 6;
          break;
        case 'standing_center':
          latX = 0.0;
          zOffset = -2.9;
          camY = 2.66;
          lookLat = yawSin * 10;
          lookFwd = 16;
          lookUp = 2.52 + pitchSin * 6;
          break;
        case 'gangway':
          latX = 0.36;
          zOffset = 0.0;
          camY = 2.52;
          lookLat = -12 + yawSin * 10;
          lookFwd = 9 + yawSin * 10;
          lookUp = 2.36 + pitchSin * 6;
          break;
      }

      this._camDesiredPos
        .copy(pCar.position)
        .addScaledVector(this._carRight, latX)
        .addScaledVector(this._carForward, zOffset)
        .addScaledVector(this._carUp, camY);
      this._camDesiredLook
        .copy(pCar.position)
        .addScaledVector(this._carForward, zOffset)
        .addScaledVector(this._carRight, lookLat)
        .addScaledVector(this._carForward, lookFwd)
        .addScaledVector(this._carUp, lookUp);
    } else if (this.cameraMode === 'interior') {
      // Strictly car-matrix-locked interior corridor walk-through view
      this._carUp.set(0, 1, 0).applyQuaternion(lead.quaternion).normalize();
      this._carRight.crossVectors(this._camForward, this._carUp).normalize();
      this._camDesiredPos
        .copy(lead.position)
        .addScaledVector(this._camForward, -4.4)
        .addScaledVector(this._carUp, 2.52);
      this._camDesiredLook
        .copy(lead.position)
        .addScaledVector(this._camForward, 7.6)
        .addScaledVector(this._carRight, yawSin * 10)
        .addScaledVector(this._carUp, 2.28 + pitchSin * 6);
    } else if (this.cameraMode === 'third_person') {
      this._camDesiredPos
        .copy(lead.position)
        .addScaledVector(this._camForward, -this.externalCamDistance)
        .addScaledVector(this._camRight, Math.sin(this.freeOrbitYaw) * (this.externalCamDistance * 0.64))
        .addScaledVector(this._up, 8.2 + Math.sin(this.freeOrbitPitch) * 6);
      this._camDesiredLook.copy(lead.position).addScaledVector(this._camForward, 8).addScaledVector(this._up, 1.8);
    } else {
      const hDist = Math.cos(this.freeOrbitPitch) * this.freeOrbitDist;
      this._camDesiredPos.set(
        lead.position.x + Math.sin(this.freeOrbitYaw) * hDist,
        lead.position.y + 2.5 + Math.sin(this.freeOrbitPitch) * this.freeOrbitDist,
        lead.position.z + Math.cos(this.freeOrbitYaw) * hDist,
      );
      this._camDesiredLook.copy(lead.position).addScaledVector(this._up, 2.0);
    }
  }

  private snapCameraImmediate(): void {
    if (!this.train || !this.track) return;
    this.computeCameraDesiredPose();
    this.camera.up.set(0, 1, 0);
    this.camera.position.copy(this._camDesiredPos);
    this.camera.lookAt(this._camDesiredLook);
  }

  private updateCamera(dt: number, speedKmh: number): void {
    if (!this.train || !this.track) return;
    const lead = this.train.cars[0];

    // Fixed portrait-friendly FOV on steady interior/cab/front cameras (zero speed-pumping distortion or jitter!)
    const isPortrait = this.camera.aspect < 0.85;
    const isSteadyCam =
      this.cameraMode === 'driver' ||
      this.cameraMode === 'front' ||
      this.cameraMode === 'passenger' ||
      this.cameraMode === 'interior';
    const targetFov =
      this.cameraMode === 'front'
        ? (isPortrait ? 64 : 58)
        : this.cameraMode === 'driver'
          ? (isPortrait ? 72 : 62)
          : this.cameraMode === 'passenger' || this.cameraMode === 'interior'
            ? (isPortrait ? 68 : 60)
            : 60 + (speedKmh / 80) * 3.5;
    const nextFov = isSteadyCam ? targetFov : THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.computeCameraDesiredPose();
    this.camera.up.set(0, 1, 0);

    if (this.camBlendTimer > 0) {
      // Smooth camera switch cross-fade, then settle cleanly
      this.camBlendTimer = Math.max(0, this.camBlendTimer - dt);
      const t = 1 - this.camBlendTimer / Math.max(0.01, this.camBlendDuration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this._camFromPos, this._camDesiredPos, ease);
      this._lookTarget.lerpVectors(this._camFromLook, this._camDesiredLook, ease);
      this.camera.lookAt(this._lookTarget);
    } else if (isSteadyCam) {
      // Lock steady cameras directly onto rail spline frame with ZERO frame-lag spring jitter!
      this.camera.position.copy(this._camDesiredPos);
      this.camera.lookAt(this._camDesiredLook);
    } else {
      const stiffness = this.cameraMode === 'rear' ? 10 : 8;
      this.camera.position.lerp(this._camDesiredPos, 1 - Math.exp(-stiffness * dt));
      this.camera.lookAt(this._camDesiredLook);
    }

    // Zero-GC spatial 4D acoustic muffling & exterior stereo panning
    const insideCabin =
      this.cameraMode === 'driver' || this.cameraMode === 'passenger' || this.cameraMode === 'interior';
    let pan = 0;
    if (!insideCabin) {
      this._camRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
      this._toTrain.subVectors(lead.position, this.camera.position);
      if (this._toTrain.lengthSq() > 0.01) {
        pan = this._camRight.dot(this._toTrain.normalize());
      }
    }
    this.audio.setAcousticMode(insideCabin, pan);
  }

  private emitTelemetry(sigAspect?: 'green' | 'yellow' | 'red'): void {
    const route = ROUTES[this.config.routeId];
    const nextInfo = this.getNextStationInfo();
    const stIdx = this.findCurrentStationZone();
    const speedLimitKmh = this.track ? this.track.getSpeedLimitAt(this.s, Boolean(this.activeTraversal)) : 60;
    const speedKmh = this.speedMs * 3.6;
    const alignM =
      stIdx >= 0 && this.track ? this.s - this.track.stationDistances[stIdx] : 0;
    const nearestSwitch = this.track ? this.track.getNearestSwitchZone(this.s, 155) : null;
    let switchProgress = 0;
    if (this.activeTraversal && this.track) {
      const z = this.track.switchZones[this.activeTraversal.zoneIndex];
      const rawT = (this.s - z.startS) / Math.max(1, z.length);
      switchProgress = THREE.MathUtils.clamp(this.activeTraversal.crossDir === 1 ? rawT : 1 - rawT, 0, 1);
    }

    const targetDestIdx = this.getTargetDestinationIndex();
    const destName = route.stations[targetDestIdx]?.name || route.shortName;
    const totalStopsTarget = Math.max(1, Math.abs(targetDestIdx - THREE.MathUtils.clamp(this.config.startStationIndex, 0, route.stations.length - 1)));
    const scheduleView = this.missionEngine.getScheduleView(nextInfo.idx, this.tripElapsedSeconds);

    const snap: TelemetrySnapshot = {
      speedKmh,
      speedLimitKmh,
      overspeed: speedKmh > speedLimitKmh + 2.5,
      overspeedTimer: this.overspeedTimer,
      notch: this.notch,
      emergencyBrake: this.emergencyBrake,
      doorState: this.doorState,
      doorProgress: this.doorProgress,
      doorsInterlocked: this.doorState !== 'closed',
      lightsOn: this.lightsOn,
      cabLightOn: this.cabLightOn,
      wiperOn: this.wiperOn,
      drivingMode: this.drivingMode,
      signalAspect: sigAspect || 'green',
      currentStationName: stIdx >= 0 ? route.stations[stIdx].name : '',
      nextStationName: nextInfo.name,
      destinationStationName: destName,
      nextStationIsExpansion: nextInfo.isExpansion,
      atStationIndex: stIdx,
      stationAlignmentMeters: alignM,
      distanceToNextMeters: Math.round(nextInfo.distanceM),
      direction: this.direction,
      trackLine: this.trackLine,
      canSwitchTrack:
        (stIdx === 0 || stIdx === route.stations.length - 1 || Boolean(nearestSwitch)) &&
        !this.autoSwitchState &&
        !this.activeTraversal,
      canReverseDirection: this.speedMs <= 0.35 && this.doorState === 'closed' && !this.autoSwitchState,
      inSwitchZone: Boolean(this.activeTraversal || nearestSwitch?.inside),
      canToggleSwitch: Boolean(nearestSwitch) && !this.activeTraversal && !this.autoSwitchState,
      switchPosition: nearestSwitch?.zone.position || 'normal',
      switchAutoActive: Boolean(this.autoSwitchState),
      switchLimitKmh: SWITCH_SPEED_LIMIT_KMH,
      activeSwitchLabel: nearestSwitch?.zone.label || '',
      switchProgress,
      timeHour: this.timeHour,
      formattedTime: formatClock(this.timeHour),
      weather: this.weather,
      rushHour: isRushHour(this.timeHour),
      passengersOnBoard: this.passengersOnBoard,
      stopsCompleted: Math.max(0, this.visitedStationIndices.size - 1),
      totalStopsTarget,
      score: Math.round(this.score),
      comfortRating: Math.round(this.comfortRating),
      punctualitySeconds: scheduleView.deltaSec,
      scheduleTargetClock: scheduleView.targetClock,
      scheduleDeltaSec: scheduleView.deltaSec,
      onTimeStopsCount: scheduleView.onTimeStopsCount,
      cameraMode: this.cameraMode,
      cameraOffsetActive:
        Math.abs(this.camYaw) > 0.03 ||
        Math.abs(this.camPitch) > 0.03 ||
        (this.cameraMode === 'third_person' && Math.abs(this.freeOrbitYaw) > 0.05) ||
        (this.cameraMode === 'free' &&
          (Math.abs(this.freeOrbitYaw - 0.6) > 0.05 || Math.abs(this.freeOrbitDist - 28) > 1.5)),
      passengerCarIndex: this.passengerCarIndex,
      passengerCarCount: this.train?.cars.length || 4,
      passengerSeatPreset: this.passengerSeatPreset,
      gradientPercent: this.track ? this.track.getGradientAt(this.s) : 0,
      curveRadiusHint: speedLimitKmh <= 50 ? 'Tikungan Tajam' : speedLimitKmh <= 65 ? 'Tikungan Sedang' : 'Jalur Lurus',
      activeAlert: this.activeAlert,
      activeAlertLevel: this.activeAlertLevel,
      isTerminusReached: this.isTerminusReached,
      tripElapsedSeconds: this.tripElapsedSeconds,
      distanceTraveledKm: this.distanceTraveledM * 0.0032,
      maxSpeedRecordedKmh: Math.round(this.maxSpeedRecordedKmh),
      stopErrorsMeters: [...this.stopErrorsMeters],
      overspeedEvents: this.overspeedEvents,
      emergencyBrakeCount: this.emergencyBrakeCount,
      psdAligned: stIdx >= 0 && Math.abs(alignM) <= 5.5,
      aiTrainDistanceM: Math.round(this.aiDistanceToPlayer),
      aiTrainMode: this.aiDistanceToPlayer > 175 ? 'away' : 'oncoming',
      modeId: this.config.modeId,
      challengeDifficulty: this.config.modeId === 'challenge' ? this.missionEngine.difficulty : undefined,
      missionActiveTitle: this.missionEngine.getActiveTitle(),
      missionCountdownSeconds: this.missionEngine.countdownSeconds,
      missionObjectives: this.missionEngine.getObjectivesView(),
      lastPointAward: this.missionEngine.lastPointAward,
      tutorialStage: this.missionEngine.getTutorialStageView(),
      trainingState: this.missionEngine.getTrainingStateView(),
    };
    this.callbacks.onTelemetry(snap);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.activeMode !== 'playing') return;
    if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') this.stepNotch(1);
    else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') this.stepNotch(-1);
    else if (e.key === ' ') {
      e.preventDefault();
      this.toggleEmergencyBrake();
    } else if (e.key === 'o' || e.key === 'O' || e.key === 'd' || e.key === 'D') this.toggleDoors();
    else if (e.key === 'l' || e.key === 'L') this.toggleLights();
    else if (e.key === 'k' || e.key === 'K') this.playHorn();
    else if (e.key === 'c' || e.key === 'C') this.cycleCamera();
    else if (e.key === 'r' || e.key === 'R') this.resetCamera();
    else if (e.key === 'a' || e.key === 'A') this.toggleDrivingMode();
    else if (e.key === 'p' || e.key === 'P') this.triggerAnnouncement();
    else if (e.key === 't' || e.key === 'T') this.switchTrackAndReverse();
    else if (e.key === 'v' || e.key === 'V') this.reverseDirection();
    else if (e.key >= '1' && e.key <= '8') {
      const order: CameraMode[] = ['driver', 'third_person', 'front', 'rear', 'side', 'passenger', 'interior', 'free'];
      this.setCameraMode(order[Number(e.key) - 1]);
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    // Ignore secondary pointers so multi-touch never hijacks camera drag
    if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;

    // Interactive 3D cab raycasting (works even if camera drag is disabled)
    if (this.activeMode === 'playing' && this.cameraMode === 'driver' && this.train) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.train.interactiveMeshes, false);
      if (hits.length > 0) {
        const action = hits[0].object.userData.action as string | undefined;
        if (action === 'emergency_brake') this.toggleEmergencyBrake();
        else if (action === 'door_open') this.openDoors();
        else if (action === 'door_close') this.closeDoors();
        else if (action === 'horn') this.playHorn();
        else if (action === 'toggle_throttle_step') this.stepNotch(1);
        return; // Don't start camera drag when clicking a 3D cab button!
      }
    }

    if (!this.cameraDragEnabled) return;
    this.dragActive = true;
    this.activePointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.cameraDragEnabled || !this.dragActive || this.activeMode !== 'playing') return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    const dx = (e.clientX - this.lastPointerX) * 0.005 * this.cameraSensitivity * (this.invertCameraDrag ? -1 : 1);
    const dy = (e.clientY - this.lastPointerY) * 0.005 * this.cameraSensitivity * (this.invertCameraDrag ? -1 : 1);
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.cameraMode === 'free' || this.cameraMode === 'third_person') {
      this.freeOrbitYaw -= dx;
      this.freeOrbitPitch = THREE.MathUtils.clamp(this.freeOrbitPitch + dy, 0.08, 1.25);
    } else if (this.cameraMode === 'front') {
      // Gentle bounded drag on Front Camera without flipping behind the nose
      this.camYaw = THREE.MathUtils.clamp(this.camYaw - dx, -0.65, 0.65);
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy, -0.28, 0.35);
    } else {
      this.camYaw = THREE.MathUtils.clamp(this.camYaw - dx, -1.0, 1.0);
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy, -0.5, 0.5);
    }
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.keyDownHandler);
    this.renderer.domElement.removeEventListener('pointerdown', this.pointerDownHandler);
    window.removeEventListener('pointermove', this.pointerMoveHandler);
    window.removeEventListener('pointerup', this.pointerUpHandler);
    window.removeEventListener('pointercancel', this.pointerCancelHandler);
    this.renderer.domElement.removeEventListener('wheel', this.wheelHandler);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
    this.clearWorld();
    this.envRig.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
