export type TrainId = 'jabodebek_inka' | 'jakarta_hyundai';

export type RouteId = 'jabodebek_cibubur' | 'jabodebek_bekasi' | 'jakarta_kg_manggarai';

export type RouteDirection = 'forward' | 'reverse';

export type WeatherType = 'cerah' | 'berawan' | 'mendung' | 'hujan' | 'kabut';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type TextureQuality = 'low' | 'medium' | 'high';

export type LightingMode = 'hemat' | 'seimbang' | 'sinematik';

export type LanguageCode = 'id' | 'en';

export type TrafficCondition = 'auto' | 'lancar' | 'ramai' | 'macet';

export type DrivingMode = 'manual' | 'ato';

export type DoorState = 'closed' | 'opening' | 'open' | 'closing';

export type SignalAspect = 'green' | 'yellow' | 'red';

export type CameraMode =
  | 'driver'
  | 'third_person'
  | 'front'
  | 'rear'
  | 'side'
  | 'passenger'
  | 'interior'
  | 'free';

export type PassengerSeatPreset =
  | 'window_left'
  | 'window_right'
  | 'seat_aisle'
  | 'standing_center'
  | 'gangway';

export type ChallengeDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export type TrainingModuleId =
  | 'accel_brake'
  | 'speed_control'
  | 'precision_stop'
  | 'door_procedure'
  | 'curve_tsr'
  | 'signal_emergency';

export type GameModeId =
  | 'career'
  | 'free_drive'
  | 'schedule'
  | 'challenge'
  | 'passenger'
  | 'driver'
  | 'auto_goa3'
  | 'training'
  | 'night_drive'
  | 'rainy_drive';

export type StationArchetype =
  | 'cbd_glass'
  | 'transit_arch'
  | 'mall_plaza'
  | 'suburban_leafy'
  | 'depot_terminus';

export type LandmarkType =
  | 'dukuh_atas'
  | 'sudirman_hi'
  | 'kuningan'
  | 'rasuna_said'
  | 'pancoran'
  | 'cawang'
  | 'tmii'
  | 'cibubur'
  | 'kelapa_gading'
  | 'velodrome'
  | 'matraman'
  | 'proklamasi'
  | 'manggarai'
  | 'none';

export interface StationDef {
  id: string;
  name: string;
  shortName: string;
  code: string;
  /** World X coordinate (meters, calibrated simulation corridor) */
  x: number;
  /** Viaduct deck elevation Y (meters above road y=0) */
  y: number;
  /** World Z coordinate (meters, calibrated simulation corridor) */
  z: number;
  /** Suggested real-world cumulative km for display */
  realKm: number;
  /** Speed limit approaching/leaving station (km/h) */
  segmentSpeedLimit: number;
  archetype: StationArchetype;
  landmark: LandmarkType;
  districtDensity: number; // 0.3 suburban .. 1.0 CBD
  structureType?: 'layang' | 'transit_bawah_tanah';
  interchangeNote?: string;
  isExpansion?: boolean;
  note?: string;
}

export interface RouteDef {
  id: RouteId;
  name: string;
  shortName: string;
  operator: string;
  defaultTrain: TrainId;
  accentHex: string;
  structureSummary: string;
  description: string;
  disclaimer?: string;
  stations: StationDef[];
  /** Intermediate curve control points between stations for authentic bends & grades */
  curveOffsets: Array<{ afterIndex: number; t: number; dx: number; dy: number; dz: number; speedLimit?: number }>;
}

export interface TrainSpec {
  id: TrainId;
  name: string;
  manufacturer: string;
  operator: string;
  carCount: number;
  carLength: number;
  carWidth: number;
  carHeight: number;
  gap: number;
  maxSpeedKmh: number;
  maxAccelMs2: number;
  serviceBrakeMs2: number;
  emergencyBrakeMs2: number;
  liveryPrimary: string;
  liveryAccent: string;
  liveryDark: string;
  automationLabel: string;
  capacityNormal: number;
  powerSystem: string;
  summary: string;
}

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortDesc: string;
  defaultDriving: DrivingMode;
  defaultWeather?: WeatherType;
  defaultTimeHour?: number;
  defaultCamera?: CameraMode;
  isScored: boolean;
  showTrainingHints?: boolean;
  timeLimitPenalty?: boolean;
}

export interface GraphicsSettings {
  quality: GraphicsQuality;
  shadows: boolean;
  rainParticles: number;
  trafficDensity: number;
  npcDensity: number;
  drawDistance: number;
  pixelRatioCap: number;
  environmentComplexity: number;
}

export interface AudioSettings {
  master: number;
  train: number;
  brakes: number;
  doors: number;
  environment: number;
  announcements: number;
  bgm: number;
  muted: boolean;
}

export interface ControlSettings {
  touchControls: 'auto' | 'always' | 'hidden';
  cameraDragEnabled: boolean;
  invertCameraDrag: boolean;
  sensitivity: number;
  autoAnnouncement: boolean;
  trafficCondition: TrafficCondition;
  screenRecordMode: boolean;
  adaptiveFps: boolean;
  textureQuality: TextureQuality;
  shadowsEnabled: boolean;
  reflectionsEnabled: boolean;
  lightingMode: LightingMode;
  batterySaver: boolean;
  language: LanguageCode;
  externalCamDistance: number;
  defaultDrivingMode: DrivingMode;
}

export interface SaveProgress {
  completedTrips: number;
  totalKm: number;
  xp: number;
  driverLevel: number;
  bestScoreByKey: Record<string, number>;
  challengeBestByDifficulty: Record<ChallengeDifficulty, number>;
  unlockedCareerMissions: string[];
  completedTutorialStages: number;
  trainingBestByModule: Record<string, number>;
  onTimeTrips: number;
  totalStopsServed: number;
  bestComfortAvg: number;
  scheduleBestScore: number;
  careerRank: string;
  unlockedBadges: string[];
  recentTrips: Array<{
    date: string;
    routeName: string;
    trainName: string;
    modeName: string;
    score: number;
    grade: string;
    stops: number;
    punctualityPercent?: number;
  }>;
  graphicsQuality: GraphicsQuality;
  audio: AudioSettings;
  controls: ControlSettings;
}

export interface SessionConfig {
  trainId: TrainId;
  routeId: RouteId;
  startStationIndex: number;
  endStationIndex?: number;
  direction: RouteDirection;
  modeId: GameModeId;
  weather: WeatherType;
  timeHour: number; // 0..24
  drivingMode: DrivingMode;
  trackLine: 'A' | 'B';
  challengeDifficulty?: ChallengeDifficulty;
  careerMissionId?: string;
  trainingModuleId?: TrainingModuleId;
}

export interface MissionObjectiveView {
  id: string;
  label: string;
  done: boolean;
  failed?: boolean;
  points?: number;
}

export interface TutorialStageView {
  step: number;
  total: number;
  title: string;
  instruction: string;
  hint: string;
  completed: boolean;
}

export interface TrainingCheckView {
  id: string;
  label: string;
  passed: boolean;
  failed?: boolean;
}

export interface TrainingStateView {
  moduleId: TrainingModuleId;
  moduleTitle: string;
  objectiveText: string;
  checks: TrainingCheckView[];
  competencyScore: number;
  lastError: { reason: string; fix: string; seq: number } | null;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  speedLimitKmh: number;
  overspeed: boolean;
  overspeedTimer: number;
  /** -4 (Full Brake) to +4 (Full Traction), 0 = Coast */
  notch: number;
  emergencyBrake: boolean;
  doorState: DoorState;
  doorProgress: number; // 0 closed .. 1 open
  doorsInterlocked: boolean;
  lightsOn: boolean;
  cabLightOn: boolean;
  wiperOn: boolean;
  drivingMode: DrivingMode;
  signalAspect: SignalAspect;
  currentStationName: string;
  nextStationName: string;
  destinationStationName: string;
  nextStationIsExpansion: boolean;
  atStationIndex: number; // -1 if not in station zone
  stationAlignmentMeters: number; // signed offset from perfect stop marker
  distanceToNextMeters: number; // real-calibrated meters
  direction: RouteDirection;
  trackLine: 'A' | 'B';
  canSwitchTrack: boolean;
  canReverseDirection: boolean;
  inSwitchZone: boolean;
  canToggleSwitch: boolean;
  switchPosition: 'normal' | 'reversed';
  switchAutoActive: boolean;
  switchLimitKmh: number;
  activeSwitchLabel: string;
  switchProgress: number;
  timeHour: number;
  formattedTime: string;
  weather: WeatherType;
  rushHour: boolean;
  passengersOnBoard: number;
  stopsCompleted: number;
  totalStopsTarget: number;
  score: number;
  comfortRating: number;
  punctualitySeconds: number; // + late, - early
  scheduleTargetClock: string | null;
  scheduleDeltaSec: number;
  onTimeStopsCount: number;
  cameraMode: CameraMode;
  cameraOffsetActive: boolean;
  passengerCarIndex: number;
  passengerCarCount: number;
  passengerSeatPreset: PassengerSeatPreset;
  gradientPercent: number;
  curveRadiusHint: string;
  activeAlert: string | null;
  activeAlertLevel: 'info' | 'warning' | 'danger' | 'success';
  isTerminusReached: boolean;
  tripElapsedSeconds: number;
  distanceTraveledKm: number;
  maxSpeedRecordedKmh: number;
  stopErrorsMeters: number[];
  overspeedEvents: number;
  emergencyBrakeCount: number;
  psdAligned: boolean;
  aiTrainDistanceM: number;
  aiTrainMode: 'side_by_side' | 'oncoming' | 'away';
  modeId: GameModeId;
  challengeDifficulty?: ChallengeDifficulty;
  missionActiveTitle: string | null;
  missionCountdownSeconds: number | null;
  missionObjectives: MissionObjectiveView[];
  lastPointAward: { points: number; label: string; seq: number } | null;
  tutorialStage: TutorialStageView | null;
  trainingState: TrainingStateView | null;
}

export interface MissionResult {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  routeName: string;
  trainName: string;
  modeName: string;
  modeId: GameModeId;
  stopsCompleted: number;
  avgStopErrorMeters: number;
  overspeedEvents: number;
  emergencyBrakeCount: number;
  comfortRating: number;
  distanceKm: number;
  durationSeconds: number;
  punctualityPercent?: number;
  onTimeStops?: number;
  destinationName?: string;
  badgeUnlocked?: string;
  xpEarned?: number;
  difficulty?: ChallengeDifficulty;
  careerMissionTitle?: string;
  trainingReport?: {
    moduleTitle: string;
    competencyScore: number;
    passedCount: number;
    totalChecks: number;
    strengths: string[];
    improvements: string[];
    errorsEncountered: Array<{ reason: string; fix: string }>;
  };
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsSettings> = {
  low: {
    quality: 'low',
    shadows: false,
    rainParticles: 240,
    trafficDensity: 0.36,
    npcDensity: 0.38,
    drawDistance: 880,
    pixelRatioCap: 0.95,
    environmentComplexity: 0.5,
  },
  medium: {
    quality: 'medium',
    shadows: true,
    rainParticles: 480,
    trafficDensity: 0.58,
    npcDensity: 0.62,
    drawDistance: 1280,
    pixelRatioCap: 1.2,
    environmentComplexity: 0.78,
  },
  high: {
    quality: 'high',
    shadows: true,
    rainParticles: 820,
    trafficDensity: 0.8,
    npcDensity: 0.85,
    drawDistance: 1700,
    pixelRatioCap: 1.5,
    environmentComplexity: 1.0,
  },
  ultra: {
    quality: 'ultra',
    shadows: true,
    rainParticles: 1180,
    trafficDensity: 1.0,
    npcDensity: 1.05,
    drawDistance: 2150,
    pixelRatioCap: 1.75,
    environmentComplexity: 1.2,
  },
};

export const CAMERA_LABELS: Record<CameraMode, string> = {
  driver: 'Kabin Masinis',
  third_person: 'Eksterior',
  front: 'Kamera Depan',
  rear: 'Kamera Belakang',
  side: 'Kamera Samping',
  passenger: 'Penumpang',
  interior: 'Interior Gerbong',
  free: 'Kamera Bebas',
};

export const PASSENGER_PRESET_LABELS: Record<PassengerSeatPreset, string> = {
  window_left: 'Jendela Kiri',
  window_right: 'Jendela Kanan',
  seat_aisle: 'Kursi Penumpang',
  standing_center: 'Lorong Tengah',
  gangway: 'Dekat Pintu',
};

export const CHALLENGE_DIFFICULTY_LABELS: Record<ChallengeDifficulty, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
  expert: 'Expert',
};

export const WEATHER_LABELS: Record<WeatherType, string> = {
  cerah: 'Cerah',
  berawan: 'Berawan',
  mendung: 'Mendung',
  hujan: 'Hujan',
  kabut: 'Kabut',
};

export function formatClock(hourFloat: number): string {
  const norm = ((hourFloat % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function isRushHour(hourFloat: number): boolean {
  const h = ((hourFloat % 24) + 24) % 24;
  return (h >= 6.5 && h <= 9.25) || (h >= 16.25 && h <= 19.75);
}
