import {
  ChallengeDifficulty,
  GameModeDef,
  GameModeId,
  SaveProgress,
  TrainingModuleId,
} from '../types';

export interface ChallengeRuleSpec {
  id: ChallengeDifficulty;
  label: string;
  desc: string;
  stopToleranceM: number;
  speedToleranceKmh: number;
  minPointPerTask: number;
  maxPointPerTask: number;
  overspeedPenalty: number;
  overrunPenalty: number;
  movingDoorPenalty: number;
  dwellSeconds: number;
  rushCrowdMultiplier: number;
  countdownPerStopSec: number;
}

export const CHALLENGE_DIFFICULTIES: Record<ChallengeDifficulty, ChallengeRuleSpec> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    desc: 'Batas henti longgar (±4.5 m), jadwal santai, kepadatan moderat, poin tugas 10–18.',
    stopToleranceM: 4.5,
    speedToleranceKmh: 7,
    minPointPerTask: 10,
    maxPointPerTask: 18,
    overspeedPenalty: 8,
    overrunPenalty: 10,
    movingDoorPenalty: 15,
    dwellSeconds: 7,
    rushCrowdMultiplier: 0.9,
    countdownPerStopSec: 120,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    desc: 'Standar operasional masinis (±3.0 m), jam sibuk perkotaan, poin tugas 15–28.',
    stopToleranceM: 3.0,
    speedToleranceKmh: 4,
    minPointPerTask: 15,
    maxPointPerTask: 28,
    overspeedPenalty: 14,
    overrunPenalty: 18,
    movingDoorPenalty: 25,
    dwellSeconds: 9,
    rushCrowdMultiplier: 1.1,
    countdownPerStopSec: 95,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    desc: 'Presisi tinggi (±2.0 m), peron sangat padat, waktu tunggu ketat, poin tugas 22–40.',
    stopToleranceM: 2.0,
    speedToleranceKmh: 2,
    minPointPerTask: 22,
    maxPointPerTask: 40,
    overspeedPenalty: 22,
    overrunPenalty: 28,
    movingDoorPenalty: 35,
    dwellSeconds: 10,
    rushCrowdMultiplier: 1.25,
    countdownPerStopSec: 78,
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    desc: 'Presisi ekstrem (±1.2 m), toleransi pelanggaran nol, jadwal ekspres, poin tugas 30–55.',
    stopToleranceM: 1.2,
    speedToleranceKmh: 1,
    minPointPerTask: 30,
    maxPointPerTask: 55,
    overspeedPenalty: 32,
    overrunPenalty: 40,
    movingDoorPenalty: 50,
    dwellSeconds: 11,
    rushCrowdMultiplier: 1.38,
    countdownPerStopSec: 65,
  },
};

export const CHALLENGE_DIFFICULTY_LIST: ChallengeRuleSpec[] = [
  CHALLENGE_DIFFICULTIES.easy,
  CHALLENGE_DIFFICULTIES.normal,
  CHALLENGE_DIFFICULTIES.hard,
  CHALLENGE_DIFFICULTIES.expert,
];

export interface CareerMissionDef {
  id: string;
  title: string;
  subtitle: string;
  isTutorial?: boolean;
  requiredLevel: number;
  targetStops: number;
  maxSpeedBonusCapKmh: number;
  timeLimitSeconds: number;
  xpReward: number;
  badgeReward: string;
}

export const CAREER_MISSIONS: CareerMissionDef[] = [
  {
    id: 'tutorial_6_tahap',
    title: 'Tutorial Masinis (6 Tahap Interaktif)',
    subtitle: 'Wajib aksi: kabin, persiapan, jalan, masuk stasiun, layanan penumpang & selesai tugas.',
    isTutorial: true,
    requiredLevel: 1,
    targetStops: 2,
    maxSpeedBonusCapKmh: 65,
    timeLimitSeconds: 480,
    xpReward: 180,
    badgeReward: 'Lulusan Akademi Masinis',
  },
  {
    id: 'dinas_pagi_perintis',
    title: 'Dinas Komuter Pagi',
    subtitle: 'Layani minimal 4 stasiun tepat waktu dengan deviasi marka henti maksimal 3 meter.',
    requiredLevel: 1,
    targetStops: 4,
    maxSpeedBonusCapKmh: 75,
    timeLimitSeconds: 420,
    xpReward: 260,
    badgeReward: 'Masinis Andal Pagi',
  },
  {
    id: 'ekspres_sibuk_kota',
    title: 'Operasional Jam Sibuk Perkotaan',
    subtitle: 'Jaga kenyamanan di atas 88% selama 6 stasiun beruntun tanpa pelanggaran kecepatan.',
    requiredLevel: 1,
    targetStops: 6,
    maxSpeedBonusCapKmh: 80,
    timeLimitSeconds: 560,
    xpReward: 380,
    badgeReward: 'Pengendali Jam Sibuk',
  },
  {
    id: 'ekspres_lin_bekasi',
    title: 'Ekspres Komuter Lin Bekasi',
    subtitle: 'Pimpin dinas dari Jatimulya melewati Hub Halim menuju Cawang dengan pengereman mulus.',
    requiredLevel: 1,
    targetStops: 6,
    maxSpeedBonusCapKmh: 80,
    timeLimitSeconds: 640,
    xpReward: 420,
    badgeReward: 'Kapt. Koridor Bekasi',
  },
  {
    id: 'shift_malam_sudirman',
    title: 'Shift Malam Koridor CBD',
    subtitle: 'Operasikan perjalanan malam melintasi Rasuna Said hingga Dukuh Atas dengan presisi marka.',
    requiredLevel: 1,
    targetStops: 5,
    maxSpeedBonusCapKmh: 78,
    timeLimitSeconds: 540,
    xpReward: 440,
    badgeReward: 'Penjaga Malam Ibu Kota',
  },
  {
    id: 'master_koridor_utama',
    title: 'Dinas Master Ujung ke Ujung',
    subtitle: 'Tuntaskan seluruh lintas hingga stasiun akhir dengan efisiensi rem dan wesel sempurna.',
    requiredLevel: 1,
    targetStops: 10,
    maxSpeedBonusCapKmh: 80,
    timeLimitSeconds: 920,
    xpReward: 550,
    badgeReward: 'Instruktur Master LRT',
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  category: 'Karier' | 'Presisi' | 'Cuaca & Waktu' | 'Jadwal';
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'Lulusan Akademi Masinis', title: 'Lulusan Akademi Masinis', desc: 'Menyelesaikan Tutorial 6 Tahap Interaktif.', category: 'Karier' },
  { id: 'Masinis Andal Pagi', title: 'Masinis Andal Pagi', desc: 'Menuntaskan Dinas Komuter Pagi minimal 4 stasiun.', category: 'Karier' },
  { id: 'Pengendali Jam Sibuk', title: 'Pengendali Jam Sibuk', desc: 'Menjaga kenyamanan di atas 88% saat jam sibuk.', category: 'Karier' },
  { id: 'Kapt. Koridor Bekasi', title: 'Kapt. Koridor Bekasi', desc: 'Menyelesaikan misi lintas Timur Jatimulya – Halim.', category: 'Karier' },
  { id: 'Penjaga Malam Ibu Kota', title: 'Penjaga Malam Ibu Kota', desc: 'Berhasil menyelesaikan Shift Malam Koridor CBD.', category: 'Cuaca & Waktu' },
  { id: 'Instruktur Master LRT', title: 'Instruktur Master LRT', desc: 'Menuntaskan misi Dinas Master Ujung ke Ujung.', category: 'Karier' },
  { id: 'Disiplin Kecepatan', title: 'Disiplin Kecepatan', desc: 'Menyelesaikan perjalanan tanpa pelanggaran overspeed.', category: 'Presisi' },
  { id: 'Tepat Jadwal 100%', title: 'Tepat Jadwal 100%', desc: 'Semua pemberhentian Mode Jadwal tepat waktu.', category: 'Jadwal' },
  { id: 'Navigator Hujan Jakarta', title: 'Navigator Hujan Jakarta', desc: 'Menaklukkan kondisi rel basah saat cuaca hujan.', category: 'Cuaca & Waktu' },
  { id: 'Pengemudi Malam Ibu Kota', title: 'Pengemudi Malam Ibu Kota', desc: 'Menuntaskan dinas perjalanan malam hari.', category: 'Cuaca & Waktu' },
];

export interface TrainingModuleDef {
  id: TrainingModuleId;
  title: string;
  shortDesc: string;
  objectiveText: string;
}

export const TRAINING_MODULES: TrainingModuleDef[] = [
  {
    id: 'accel_brake',
    title: 'Akselerasi & Pengereman Halus',
    shortDesc: 'Latih tarikan bertahap P1–P4 dan perlambatan B1–B4 tanpa hentakan rem darurat.',
    objectiveText: 'Capai 40+ km/j dengan traksi bertahap lalu perlambat halus hingga berhenti tanpa EB.',
  },
  {
    id: 'speed_control',
    title: 'Kontrol & Batas Kecepatan',
    shortDesc: 'Pertahankan kecepatan jelajah stabil mendekati batas jalur tanpa melewati batas izin.',
    objectiveText: 'Jaga kecepatan antara 45–65 km/j minimal 8 detik tanpa overspeed.',
  },
  {
    id: 'precision_stop',
    title: 'Berhenti Presisi di Marka PSD',
    shortDesc: 'Membaca jarak stasiun dan berhenti tepat sejajar pintu peron (±2.5 meter).',
    objectiveText: 'Berhenti penuh di stasiun berikutnya dengan deviasi posisi <= 2.5 meter.',
  },
  {
    id: 'door_procedure',
    title: 'Prosedur Pintu & Keberangkatan',
    shortDesc: 'Membuka pintu setelah berhenti penuh, suara pengumuman, menutup pintu aman, lalu berangkat.',
    objectiveText: 'Lakukan siklus lengkap berhenti -> buka pintu -> pengumuman -> tutup pintu -> berangkat.',
  },
  {
    id: 'curve_tsr',
    title: 'Tikungan & Pembatasan Kecepatan',
    shortDesc: 'Mengantisipasi rambu tikungan/TSR dan mengendalikan kecepatan aman sebelum zona lengkung.',
    objectiveText: 'Lewati segmen lintas dengan kepatuhan batas segmen serta transisi tenaga stabil.',
  },
  {
    id: 'signal_emergency',
    title: 'Sinyal Blok & Tanggap Darurat',
    shortDesc: 'Membaca aspek sinyal Hijau/Kuning/Merah serta menguji prosedur E-Brake dan pelepasan aman.',
    objectiveText: 'Uji aktivasi Rem Darurat di posisi aman, lepaskan rem, dan lanjutkan di aspek sinyal hijau.',
  },
];

export const GAME_MODES: Record<GameModeId, GameModeDef> = {
  career: {
    id: 'career',
    name: 'Mode Karier',
    shortDesc: '6 misi dinas lengkap (semua terbuka!), sistem XP, pangkat masinis & lencana prestasi.',
    defaultDriving: 'manual',
    defaultCamera: 'driver',
    isScored: true,
  },
  schedule: {
    id: 'schedule',
    name: 'Mode Jadwal Perjalanan',
    shortDesc: 'Patuhi jadwal keberangkatan & tiba di tiap stasiun dengan target margin ±45 detik.',
    defaultDriving: 'manual',
    defaultCamera: 'driver',
    isScored: true,
  },
  free_drive: {
    id: 'free_drive',
    name: 'Mode Bebas (Free Roam)',
    shortDesc: 'Kendarai bebas tanpa batas waktu, jelajahi seluruh koridor dan sudut Jakarta.',
    defaultDriving: 'manual',
    isScored: false,
  },
  challenge: {
    id: 'challenge',
    name: 'Mode Tantangan',
    shortDesc: 'Easy hingga Expert: keramaian jam sibuk, misi dinamis antarstasiun & skor poin.',
    defaultDriving: 'manual',
    defaultTimeHour: 7.75,
    defaultWeather: 'berawan',
    defaultCamera: 'driver',
    isScored: true,
    timeLimitPenalty: true,
  },
  passenger: {
    id: 'passenger',
    name: 'Mode Penumpang',
    shortDesc: 'Duduk atau berdiri di gerbong (ATO otomatis) menikmati pemandangan jalur layang.',
    defaultDriving: 'ato',
    defaultCamera: 'passenger',
    isScored: false,
  },
  driver: {
    id: 'driver',
    name: 'Mode Masinis',
    shortDesc: 'Kendali penuh dari kabin masinis dengan persinyalan blok, wesel, dan batas kecepatan.',
    defaultDriving: 'manual',
    defaultCamera: 'driver',
    isScored: true,
  },
  auto_goa3: {
    id: 'auto_goa3',
    name: 'Mode Otomatis GoA3',
    shortDesc: 'Sistem ATO/CBTC mengemudikan kereta otomatis sementara Anda mengawasi perjalanan.',
    defaultDriving: 'ato',
    defaultCamera: 'front',
    isScored: false,
  },
  training: {
    id: 'training',
    name: 'Mode Pelatihan',
    shortDesc: '6 modul praktis terpandu dengan indikator lulus, koreksi kesalahan & laporan evaluasi.',
    defaultDriving: 'manual',
    defaultCamera: 'driver',
    showTrainingHints: true,
    isScored: true,
  },
  night_drive: {
    id: 'night_drive',
    name: 'Berkendara Malam',
    shortDesc: 'Gemerlap kota malam Sudirman–Kuningan dengan lampu kabin, peron & sorot depan seimbang.',
    defaultDriving: 'manual',
    defaultTimeHour: 20.5,
    defaultWeather: 'cerah',
    defaultCamera: 'driver',
    isScored: true,
  },
  rainy_drive: {
    id: 'rainy_drive',
    name: 'Berkendara Hujan',
    shortDesc: 'Tantangan rel basah, jarak pengereman lebih panjang, kabut tipis, dan wiper aktif.',
    defaultDriving: 'manual',
    defaultWeather: 'hujan',
    defaultTimeHour: 16.5,
    defaultCamera: 'driver',
    isScored: true,
  },
};

export const GAME_MODE_LIST: GameModeDef[] = Object.values(GAME_MODES);

export const SAVE_KEY = 'lrt_jakarta_jabodebek_sim4d_save_v1';

export const ALL_CAREER_MISSION_IDS = CAREER_MISSIONS.map((m) => m.id);

export const DEFAULT_SAVE: SaveProgress = {
  completedTrips: 0,
  totalKm: 0,
  xp: 0,
  driverLevel: 1,
  bestScoreByKey: {},
  challengeBestByDifficulty: {
    easy: 0,
    normal: 0,
    hard: 0,
    expert: 0,
  },
  unlockedCareerMissions: [...ALL_CAREER_MISSION_IDS],
  completedTutorialStages: 0,
  trainingBestByModule: {},
  onTimeTrips: 0,
  totalStopsServed: 0,
  bestComfortAvg: 100,
  scheduleBestScore: 0,
  careerRank: 'Masinis Magang',
  unlockedBadges: [],
  recentTrips: [],
  graphicsQuality: 'medium',
  audio: {
    master: 0.78,
    train: 0.85,
    brakes: 0.82,
    doors: 0.88,
    environment: 0.55,
    announcements: 0.9,
    bgm: 0.35,
    muted: false,
  },
  controls: {
    touchControls: 'auto',
    cameraDragEnabled: true,
    invertCameraDrag: false,
    sensitivity: 1.0,
    autoAnnouncement: true,
    trafficCondition: 'auto',
    screenRecordMode: false,
    adaptiveFps: true,
    textureQuality: 'high',
    shadowsEnabled: true,
    reflectionsEnabled: true,
    lightingMode: 'seimbang',
    batterySaver: false,
    language: 'id',
    externalCamDistance: 22,
    defaultDrivingMode: 'manual',
  },
};

export function loadProgress(): SaveProgress {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      audio: { ...DEFAULT_SAVE.audio, ...(parsed.audio || {}) },
      controls: { ...DEFAULT_SAVE.controls, ...(parsed.controls || {}) },
      challengeBestByDifficulty: {
        ...DEFAULT_SAVE.challengeBestByDifficulty,
        ...(parsed.challengeBestByDifficulty || {}),
      },
      trainingBestByModule: parsed.trainingBestByModule || {},
      unlockedCareerMissions: Array.from(
        new Set([...(parsed.unlockedCareerMissions || []), ...ALL_CAREER_MISSION_IDS]),
      ),
      bestScoreByKey: parsed.bestScoreByKey || {},
      unlockedBadges: parsed.unlockedBadges || [],
      recentTrips: parsed.recentTrips || [],
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveProgress(progress: SaveProgress): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeDriverLevel(xp: number): number {
  return Math.max(1, 1 + Math.floor(xp / 250));
}

export function computeCareerRank(completedTrips: number, totalKm: number, driverLevel = 1): string {
  if (driverLevel >= 6 || completedTrips >= 20 || totalKm >= 180) return 'Instruktur LRT Senior';
  if (driverLevel >= 4 || completedTrips >= 12 || totalKm >= 110) return 'Masinis Utama';
  if (driverLevel >= 3 || completedTrips >= 6 || totalKm >= 55) return 'Masinis Madya';
  if (driverLevel >= 2 || completedTrips >= 2 || totalKm >= 18) return 'Masinis Muda';
  return 'Masinis Magang';
}
