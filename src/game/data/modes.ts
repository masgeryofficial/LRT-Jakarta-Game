import { GameModeDef, GameModeId, SaveProgress } from '../types';

export const GAME_MODES: Record<GameModeId, GameModeDef> = {
  career: {
    id: 'career',
    name: 'Mode Karier',
    shortDesc: 'Jalani dinas masinis resmi, penuhi jadwal & ketepatan henti untuk naik pangkat.',
    defaultDriving: 'manual',
    isScored: true,
  },
  free_drive: {
    id: 'free_drive',
    name: 'Bebas Jelajah',
    shortDesc: 'Kendarai bebas tanpa batas waktu, jelajahi seluruh stasiun dan sudut Jakarta.',
    defaultDriving: 'manual',
    isScored: false,
  },
  passenger: {
    id: 'passenger',
    name: 'Mode Penumpang',
    shortDesc: 'Duduk santai di dalam gerbong sambil menikmati panorama Jakarta dari ketinggian.',
    defaultDriving: 'ato',
    defaultCamera: 'passenger',
    isScored: false,
  },
  driver: {
    id: 'driver',
    name: 'Mode Masinis',
    shortDesc: 'Kendali penuh dari kabin masinis dengan persinyalan blok dan batas kecepatan.',
    defaultDriving: 'manual',
    defaultCamera: 'driver',
    isScored: true,
  },
  auto_goa3: {
    id: 'auto_goa3',
    name: 'Mode Otomatis GoA3',
    shortDesc: 'Sistem ATO/CBTC mengemudikan kereta otomatis sementara Anda mengawasi pintu & perjalanan.',
    defaultDriving: 'ato',
    defaultCamera: 'front',
    isScored: false,
  },
  training: {
    id: 'training',
    name: 'Mode Latihan',
    shortDesc: 'Panduan langkah demi langkah mengoperasikan tuas traksi, rem, pintu, dan berhenti presisi.',
    defaultDriving: 'manual',
    defaultCamera: 'driver',
    showTrainingHints: true,
    isScored: true,
  },
  night_drive: {
    id: 'night_drive',
    name: 'Berkendara Malam',
    shortDesc: 'Rasakan gemerlap lampu gedung Sudirman–Kuningan dan sorot lampu depan kereta.',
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
  challenge: {
    id: 'challenge',
    name: 'Mode Tantangan',
    shortDesc: 'Jam sibuk Jakarta: lalu lintas padat, penumpang membeludak, dan penalti ketat!',
    defaultDriving: 'manual',
    defaultTimeHour: 7.75,
    defaultWeather: 'berawan',
    defaultCamera: 'driver',
    isScored: true,
    timeLimitPenalty: true,
  },
};

export const GAME_MODE_LIST: GameModeDef[] = Object.values(GAME_MODES);

const SAVE_KEY = 'lrt_jakarta_jabodebek_sim4d_save_v1';

export const DEFAULT_SAVE: SaveProgress = {
  completedTrips: 0,
  totalKm: 0,
  bestScoreByKey: {},
  careerRank: 'Masinis Magang',
  unlockedBadges: [],
  recentTrips: [],
  graphicsQuality: 'medium',
  audio: {
    master: 0.78,
    train: 0.85,
    environment: 0.55,
    announcements: 0.9,
    muted: false,
  },
  controls: {
    touchControls: 'auto',
    cameraDragEnabled: true,
    invertCameraDrag: false,
    sensitivity: 1.0,
    autoAnnouncement: true,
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
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function computeCareerRank(completedTrips: number, totalKm: number): string {
  if (completedTrips >= 20 || totalKm >= 180) return 'Instruktur LRT Senior';
  if (completedTrips >= 12 || totalKm >= 110) return 'Masinis Utama';
  if (completedTrips >= 6 || totalKm >= 55) return 'Masinis Madya';
  if (completedTrips >= 2 || totalKm >= 18) return 'Masinis Muda';
  return 'Masinis Magang';
}
