export type TrainId = 'jabodebek_inka' | 'jakarta_hyundai';

export type RouteId = 'jabodebek_cibubur' | 'jakarta_kg_manggarai';

export type RouteDirection = 'forward' | 'reverse';

export type WeatherType = 'cerah' | 'berawan' | 'mendung' | 'hujan' | 'kabut';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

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

export type GameModeId =
  | 'career'
  | 'free_drive'
  | 'passenger'
  | 'driver'
  | 'auto_goa3'
  | 'training'
  | 'night_drive'
  | 'rainy_drive'
  | 'challenge';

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
  | 'manggarai'
  | 'none';

export interface StationDef {
  id: string;
  name: string;
  shortName: string;
  code: string;
  /** World X coordinate (meters, compressed scale) */
  x: number;
  /** Viaduct deck elevation Y (meters above road y=0) */
  y: number;
  /** World Z coordinate (meters, compressed scale) */
  z: number;
  /** Suggested real-world cumulative km for display */
  realKm: number;
  /** Speed limit approaching/leaving station (km/h) */
  segmentSpeedLimit: number;
  archetype: StationArchetype;
  landmark: LandmarkType;
  districtDensity: number; // 0.3 suburban .. 1.0 CBD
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
}

export interface AudioSettings {
  master: number;
  train: number;
  environment: number;
  announcements: number;
  muted: boolean;
}

export interface ControlSettings {
  touchControls: 'auto' | 'always' | 'hidden';
  cameraDragEnabled: boolean;
  invertCameraDrag: boolean;
  sensitivity: number;
  autoAnnouncement: boolean;
}

export interface SaveProgress {
  completedTrips: number;
  totalKm: number;
  bestScoreByKey: Record<string, number>;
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
  }>;
  graphicsQuality: GraphicsQuality;
  audio: AudioSettings;
  controls: ControlSettings;
}

export interface SessionConfig {
  trainId: TrainId;
  routeId: RouteId;
  startStationIndex: number;
  direction: RouteDirection;
  modeId: GameModeId;
  weather: WeatherType;
  timeHour: number; // 0..24
  drivingMode: DrivingMode;
  trackLine: 'A' | 'B';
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
  cameraMode: CameraMode;
  cameraOffsetActive: boolean;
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
}

export interface MissionResult {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  routeName: string;
  trainName: string;
  modeName: string;
  stopsCompleted: number;
  avgStopErrorMeters: number;
  overspeedEvents: number;
  emergencyBrakeCount: number;
  comfortRating: number;
  distanceKm: number;
  durationSeconds: number;
  badgeUnlocked?: string;
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsSettings> = {
  low: {
    quality: 'low',
    shadows: false,
    rainParticles: 350,
    trafficDensity: 0.45,
    npcDensity: 0.45,
    drawDistance: 900,
    pixelRatioCap: 1.0,
  },
  medium: {
    quality: 'medium',
    shadows: true,
    rainParticles: 700,
    trafficDensity: 0.72,
    npcDensity: 0.7,
    drawDistance: 1300,
    pixelRatioCap: 1.35,
  },
  high: {
    quality: 'high',
    shadows: true,
    rainParticles: 1100,
    trafficDensity: 1.0,
    npcDensity: 1.0,
    drawDistance: 1750,
    pixelRatioCap: 1.75,
  },
  ultra: {
    quality: 'ultra',
    shadows: true,
    rainParticles: 1650,
    trafficDensity: 1.25,
    npcDensity: 1.25,
    drawDistance: 2300,
    pixelRatioCap: 2.0,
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
