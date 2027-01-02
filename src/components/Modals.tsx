import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  HardDrive,
  Home,
  Info,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AudioSettings,
  CHALLENGE_DIFFICULTY_LABELS,
  ControlSettings,
  GraphicsQuality,
  LanguageCode,
  LightingMode,
  MissionResult,
  RouteDef,
  RouteDirection,
  TextureQuality,
  TrafficCondition,
  WEATHER_LABELS,
  WeatherType,
  formatClock,
} from '../game/types';
import { UI_COPY } from '../game/data/i18n';
import { VISUAL_ASSETS } from '../game/data/visuals';
import { useOnlineStatus } from '../pwa/usePwaInstall';
import {
  APP_RELEASE_CHANNEL,
  APP_VERSION,
  FACEBOOK_MAS_GERY_NAME,
  FACEBOOK_MAS_GERY_URL,
} from '../version';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onOpenInfo?: () => void;
  onFinishEarly: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onSettings,
  onOpenInfo,
  onFinishEarly,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#030712]/76 backdrop-blur-sm p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-sm bg-[#0b1730] border border-[#38bdf8]/25 rounded-2xl p-4 sm:p-6 space-y-4 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto scroll-touch view-enter">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Simulasi Dijeda</h2>
          <p className="text-xs text-slate-300 mt-1">
            Pilih tindakan untuk melanjutkan perjalanan.
          </p>
        </div>
        <div className="space-y-2">
          <button
            onClick={onResume}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 py-3 text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Lanjutkan</span>
          </button>
          <button
            onClick={onSettings}
            className="w-full min-h-[44px] py-2.5 px-3 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 border border-white/12 rounded-xl cursor-pointer"
          >
            Pengaturan Grafik, Audio, Kontrol &amp; Sistem
          </button>
          {onOpenInfo && (
            <button
              onClick={onOpenInfo}
              className="w-full min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-[#38bdf8] bg-[#060d1c] hover:bg-[#0f2144] border border-[#38bdf8]/35 rounded-xl cursor-pointer"
            >
              <Info className="w-4 h-4 shrink-0" />
              <span>Aplikasi · Info &amp; Versi v{APP_VERSION}</span>
            </button>
          )}
          <button
            onClick={onFinishEarly}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/50 border border-emerald-500/30 rounded-xl cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Akhiri &amp; Lihat Hasil</span>
          </button>
          <button
            onClick={onRestart}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold text-slate-200 bg-white/6 hover:bg-white/12 border border-white/10 rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Ulangi Perjalanan</span>
          </button>
          <button
            onClick={onMainMenu}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold text-slate-400 hover:text-white rounded-xl cursor-pointer"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Kembali ke Menu Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
}

type SettingsTab = 'graphics' | 'audio' | 'controls' | 'system';

interface SettingsModalProps {
  graphicsQuality: GraphicsQuality;
  audio: AudioSettings;
  controls: ControlSettings;
  inGame?: boolean;
  weather?: WeatherType;
  timeHour?: number;
  direction?: RouteDirection;
  trackLine?: 'A' | 'B';
  canReverseDirection?: boolean;
  cameraOffsetActive?: boolean;
  onChangeGraphics: (q: GraphicsQuality) => void;
  onChangeAudio: (a: AudioSettings) => void;
  onChangeControls: (c: ControlSettings) => void;
  onChangeWeather?: (w: WeatherType) => void;
  onChangeTime?: (h: number) => void;
  onReverseDirection?: () => void;
  onResetCamera?: () => void;
  onResetSettings: () => void;
  onResetCareer: () => void;
  onOpenWhatsNew?: () => void;
  onOpenInfo?: () => void;
  onClose: () => void;
}

export function SettingsModal({
  graphicsQuality,
  audio,
  controls,
  inGame,
  weather,
  timeHour,
  direction = 'forward',
  trackLine = 'A',
  canReverseDirection = true,
  cameraOffsetActive = false,
  onChangeGraphics,
  onChangeAudio,
  onChangeControls,
  onChangeWeather,
  onChangeTime,
  onReverseDirection,
  onResetCamera,
  onResetSettings,
  onResetCareer,
  onOpenWhatsNew,
  onOpenInfo,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('graphics');
  const [cacheCount, setCacheCount] = useState<number>(0);
  const [cacheStatus, setCacheStatus] = useState<string>('');
  const [downloadingCache, setDownloadingCache] = useState(false);
  const [confirmResetCareer, setConfirmResetCareer] = useState(false);

  const isOnline = useOnlineStatus();
  const copy = UI_COPY[controls.language || 'id'];
  const cameraDragEnabled = controls.cameraDragEnabled ?? true;
  const directionLabel = direction === 'forward' ? 'Maju (Koridor Utama)' : 'Mundur (Arah Balik)';

  const inspectCaches = async () => {
    if (!('caches' in window)) {
      setCacheStatus('Cache API tidak tersedia di peramban ini.');
      return;
    }
    try {
      const names = await caches.keys();
      let total = 0;
      for (const name of names) {
        const c = await caches.open(name);
        const keys = await c.keys();
        total += keys.length;
      }
      setCacheCount(total);
    } catch {
      setCacheStatus('Gagal membaca cache lokal.');
    }
  };

  useEffect(() => {
    void inspectCaches();
  }, []);

  const handleDownloadOfflineAssets = async () => {
    if (!('caches' in window)) {
      setCacheStatus('Peramban tidak mendukung penyimpanan cache offline.');
      return;
    }
    setDownloadingCache(true);
    setCacheStatus('Mengunduh aset & visual untuk mode offline...');
    try {
      const cache = await caches.open('lrt-offline-manual-v114');
      const urls = [
        '/',
        '/manifest.webmanifest',
        '/favicon-192x192.png',
        VISUAL_ASSETS.heroSkyline,
        VISUAL_ASSETS.cabDriver,
        VISUAL_ASSETS.trains.jabodebek_inka,
        VISUAL_ASSETS.trains.jakarta_hyundai,
        VISUAL_ASSETS.stations.elevated,
        VISUAL_ASSETS.stations.cbd,
      ];
      let saved = 0;
      for (const url of urls) {
        try {
          const resp = await fetch(url);
          if (resp.ok) {
            await cache.put(url, resp);
            saved += 1;
          }
        } catch {
          // Ignore individual fetch failure when offline
        }
      }
      await inspectCaches();
      setCacheStatus(`Selesai: ${saved} aset berhasil disegarkan untuk mode offline.`);
    } catch {
      setCacheStatus('Gagal mengunduh aset offline.');
    } finally {
      setDownloadingCache(false);
    }
  };

  const handleClearCaches = async () => {
    if (!('caches' in window)) return;
    try {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
      setCacheCount(0);
      setCacheStatus('Cache aset dibersihkan. Progres karier & pengaturan tetap aman.');
    } catch {
      setCacheStatus('Gagal menghapus cache.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#030712]/80 backdrop-blur-sm p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-xl bg-[#0b1730] border border-[#38bdf8]/25 rounded-2xl overflow-hidden shadow-2xl max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col view-enter">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#060d1c]/80 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              {copy.settings.title}
            </h2>
            <p className="text-[11px] text-[#38bdf8] font-mono">
              v{APP_VERSION} · {APP_RELEASE_CHANNEL}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-white rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Settings Category Tabs */}
        <div className="grid grid-cols-4 border-b border-white/10 bg-[#060d1c]/50 shrink-0">
          {(
            [
              ['graphics', copy.settings.tabs.graphics, Cpu],
              ['audio', copy.settings.tabs.audio, Volume2],
              ['controls', copy.settings.tabs.controls, Sliders],
              ['system', copy.settings.tabs.system, HardDrive],
            ] as Array<[SettingsTab, string, typeof Cpu]>
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`min-h-[46px] flex items-center justify-center gap-1.5 text-xs font-bold border-b-2 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#38bdf8] border-[#38bdf8] bg-[#0f2144]/70'
                    : 'text-slate-400 border-transparent hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto scroll-touch flex-1 min-h-0">
          {/* ============== GRAFIK ============== */}
          {activeTab === 'graphics' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-200">Kualitas Grafis Utama</div>
                <div className="grid grid-cols-2 min-[360px]:grid-cols-4 gap-1.5">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => onChangeGraphics(q)}
                      className={`min-h-[42px] py-2 text-xs font-bold uppercase rounded-xl border cursor-pointer ${
                        graphicsQuality === q
                          ? 'bg-[#2563eb] text-white border-[#38bdf8]'
                          : 'bg-white/6 text-slate-300 border-white/12 hover:bg-white/12'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 min-h-[42px] text-xs text-slate-200 cursor-pointer">
                <div>
                  <div className="font-semibold">Adaptive Graphics (Optimasi FPS Otomatis)</div>
                  <div className="text-[10px] text-slate-400">
                    Menyesuaikan resolusi piksel secara halus agar frame rate stabil tanpa patah-patah.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={controls.adaptiveFps ?? true}
                  onChange={(e) =>
                    onChangeControls({ ...controls, adaptiveFps: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#2563eb] shrink-0"
                />
              </label>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-200">Kualitas Tekstur</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['low', 'medium', 'high'] as TextureQuality[]).map((tq) => (
                    <button
                      key={tq}
                      onClick={() => onChangeControls({ ...controls, textureQuality: tq })}
                      className={`min-h-[38px] py-1.5 text-xs font-semibold uppercase rounded-lg border cursor-pointer ${
                        (controls.textureQuality ?? 'high') === tq
                          ? 'bg-[#2563eb] text-white border-[#38bdf8]'
                          : 'bg-white/6 text-slate-300 border-white/12'
                      }`}
                    >
                      {tq}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-200">Mode Pencahayaan</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['hemat', 'Hemat'],
                      ['seimbang', 'Seimbang'],
                      ['sinematik', 'Sinematik'],
                    ] as Array<[LightingMode, string]>
                  ).map(([lm, lbl]) => (
                    <button
                      key={lm}
                      onClick={() => onChangeControls({ ...controls, lightingMode: lm })}
                      className={`min-h-[38px] py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        (controls.lightingMode ?? 'seimbang') === lm
                          ? 'bg-[#2563eb] text-white border-[#38bdf8]'
                          : 'bg-white/6 text-slate-300 border-white/12'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-200 cursor-pointer">
                  <span>Bayangan Dinamis Matahari</span>
                  <input
                    type="checkbox"
                    checked={controls.shadowsEnabled ?? true}
                    onChange={(e) =>
                      onChangeControls({ ...controls, shadowsEnabled: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#2563eb] shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-200 cursor-pointer">
                  <span>Refleksi Kaca Stasiun &amp; Bodi Kereta</span>
                  <input
                    type="checkbox"
                    checked={controls.reflectionsEnabled ?? true}
                    onChange={(e) =>
                      onChangeControls({ ...controls, reflectionsEnabled: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#2563eb] shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-200 cursor-pointer">
                  <div>
                    <div className="font-semibold">Mode Screen Record &amp; Sinkronisasi Audio</div>
                    <div className="text-[10px] text-slate-400">
                      Menjaga frame rate &amp; waktu audio tetap sinkron saat merekam layar.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(controls.screenRecordMode)}
                    onChange={(e) =>
                      onChangeControls({ ...controls, screenRecordMode: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#2563eb] shrink-0"
                  />
                </label>
              </div>

              {inGame && weather && typeof timeHour === 'number' && onChangeWeather && onChangeTime && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/10">
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-300">Cuaca Saat Ini</div>
                    <select
                      value={weather}
                      onChange={(e) => onChangeWeather(e.target.value as WeatherType)}
                      className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold bg-[#060d1c] border border-white/14 rounded-lg text-white"
                    >
                      {(Object.keys(WEATHER_LABELS) as WeatherType[]).map((w) => (
                        <option key={w} value={w}>
                          {WEATHER_LABELS[w]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-300 flex justify-between">
                      <span>Jam Simulasi</span>
                      <span className="font-mono text-[#38bdf8] tabular-nums">
                        {formatClock(timeHour)}
                      </span>
                    </div>
                    <div className="min-h-[42px] flex items-center">
                      <input
                        type="range"
                        min={0}
                        max={23.75}
                        step={0.25}
                        value={timeHour}
                        onChange={(e) => onChangeTime(Number(e.target.value))}
                        aria-label="Jam simulasi"
                        className="sim-slider w-full"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============== AUDIO ============== */}
          {activeTab === 'audio' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">Kontrol Saluran Audio</span>
                <button
                  onClick={() => onChangeAudio({ ...audio, muted: !audio.muted })}
                  className={`min-h-[38px] px-3 py-1.5 text-[11px] font-bold rounded-lg border cursor-pointer shrink-0 ${
                    audio.muted
                      ? 'bg-red-950 border-red-500 text-red-200'
                      : 'bg-[#2563eb]/20 border-[#38bdf8]/40 text-[#38bdf8]'
                  }`}
                >
                  {audio.muted ? 'Audio Dibisukan' : 'Audio Aktif'}
                </button>
              </div>
              {(
                [
                  ['master', 'Volume Keseluruhan'],
                  ['train', 'Suara Mesin & Rel'],
                  ['brakes', 'Suara Rem & Pengereman'],
                  ['doors', 'Suara Pintu Peron & Gerbong'],
                  ['announcements', 'Pengumuman Stasiun'],
                  ['bgm', 'Musik Latar Ambient (Offline)'],
                  ['environment', 'Lingkungan & Lalu Lintas'],
                ] as Array<[keyof AudioSettings, string]>
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs text-slate-300">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums text-[#38bdf8] shrink-0">
                      {Math.round(((audio[key] as number) ?? 0) * 100)}%
                    </span>
                  </div>
                  <div className="py-1 flex items-center">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={(audio[key] as number) ?? 0}
                      onChange={(e) => onChangeAudio({ ...audio, [key]: Number(e.target.value) })}
                      aria-label={label}
                      className="sim-slider w-full"
                    />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-slate-400 leading-snug pt-1 border-t border-white/10">
                Redaman akustik kabin otomatis aktif saat kamera berada di dalam kabin atau gerbong penumpang.
              </p>
            </div>
          )}

          {/* ============== KONTROL ============== */}
          {activeTab === 'controls' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-200">Tata Letak Tombol Sentuh</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['auto', 'Otomatis'],
                      ['always', 'Selalu Tampil'],
                      ['hidden', 'Sembunyikan'],
                    ] as Array<[ControlSettings['touchControls'], string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      onClick={() => onChangeControls({ ...controls, touchControls: val })}
                      className={`min-h-[40px] py-2 px-2 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                        controls.touchControls === val
                          ? 'bg-[#2563eb] text-white border-[#38bdf8]'
                          : 'bg-white/6 text-slate-300 border-white/12'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-200">Kontrol Masinis Bawaan</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['manual', 'Manual Penuh (Masinis)'],
                      ['ato', 'Otomatis GoA3 (ATO)'],
                    ] as Array<[ControlSettings['defaultDrivingMode'], string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      onClick={() => onChangeControls({ ...controls, defaultDrivingMode: val })}
                      className={`min-h-[40px] py-2 px-2 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                        (controls.defaultDrivingMode ?? 'manual') === val
                          ? 'bg-[#2563eb] text-white border-[#38bdf8]'
                          : 'bg-white/6 text-slate-300 border-white/12'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between gap-2 text-xs text-slate-200">
                  <span className="font-semibold">Sensitivitas Kamera Kabin &amp; Bebas</span>
                  <span className="font-mono tabular-nums text-[#38bdf8]">
                    {controls.sensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  disabled={!cameraDragEnabled}
                  value={controls.sensitivity}
                  onChange={(e) =>
                    onChangeControls({ ...controls, sensitivity: Number(e.target.value) })
                  }
                  aria-label="Sensitivitas kamera"
                  className="sim-slider w-full disabled:opacity-45"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between gap-2 text-xs text-slate-200">
                  <span className="font-semibold">Jarak Kamera Eksternal</span>
                  <span className="font-mono tabular-nums text-[#38bdf8]">
                    {controls.externalCamDistance ?? 22} m
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={42}
                  step={2}
                  value={controls.externalCamDistance ?? 22}
                  onChange={(e) =>
                    onChangeControls({
                      ...controls,
                      externalCamDistance: Number(e.target.value),
                    })
                  }
                  aria-label="Jarak kamera eksternal"
                  className="sim-slider w-full"
                />
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-200 cursor-pointer">
                  <span>Aktifkan seret kamera (sentuh / mouse)</span>
                  <input
                    type="checkbox"
                    checked={cameraDragEnabled}
                    onChange={(e) =>
                      onChangeControls({ ...controls, cameraDragEnabled: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#2563eb] shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-200 cursor-pointer">
                  <span>Balik arah seret kamera</span>
                  <input
                    type="checkbox"
                    checked={controls.invertCameraDrag}
                    disabled={!cameraDragEnabled}
                    onChange={(e) =>
                      onChangeControls({ ...controls, invertCameraDrag: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#2563eb] shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-200 cursor-pointer">
                  <span>Pengumuman stasiun otomatis</span>
                  <input
                    type="checkbox"
                    checked={controls.autoAnnouncement}
                    onChange={(e) =>
                      onChangeControls({ ...controls, autoAnnouncement: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#2563eb] shrink-0"
                  />
                </label>
              </div>

              <div className="space-y-1.5 border-t border-white/10 pt-3">
                <div className="text-xs font-bold text-slate-200">Kondisi Lalu Lintas Jalan Raya</div>
                <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5">
                  {(
                    [
                      ['auto', 'Otomatis'],
                      ['lancar', 'Lancar'],
                      ['ramai', 'Ramai'],
                      ['macet', 'Macet'],
                    ] as Array<[TrafficCondition, string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeControls({ ...controls, trafficCondition: val })}
                      className={`min-h-[38px] py-1.5 px-2 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                        (controls.trafficCondition ?? 'auto') === val
                          ? 'bg-[#2563eb] text-white border-[#38bdf8]'
                          : 'bg-white/6 text-slate-300 border-white/12'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
                {onResetCamera && (
                  <button
                    type="button"
                    onClick={onResetCamera}
                    disabled={!inGame}
                    className={`min-h-[42px] px-3 py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 ${
                      !inGame
                        ? 'bg-white/4 text-slate-500 border-white/8 cursor-not-allowed'
                        : cameraOffsetActive
                          ? 'bg-[#2563eb] text-white border-[#38bdf8] cursor-pointer'
                          : 'bg-white/8 hover:bg-white/14 text-slate-200 border-white/12 cursor-pointer'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>{inGame ? 'Reset Kamera' : 'Reset Kamera (Di Game)'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReverseDirection?.()}
                  disabled={Boolean(inGame && !canReverseDirection)}
                  className={`min-h-[42px] px-3 py-2 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 ${
                    inGame && !canReverseDirection
                      ? 'bg-white/4 text-slate-500 border-white/8 cursor-not-allowed'
                      : 'bg-white/8 hover:bg-white/14 text-white border-white/14 cursor-pointer'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Jalur {trackLine} · {directionLabel}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ============== SISTEM ============== */}
          {activeTab === 'system' && (
            <div className="space-y-4">
              {/* Offline & Cache Management */}
              <div className="bg-[#060d1c] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    {isOnline ? (
                      <Wifi className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <WifiOff className="w-4 h-4 text-amber-400" />
                    )}
                    <span>
                      {isOnline
                        ? 'Online · Siap Sinkron Cache Offline'
                        : 'Mode Offline Aktif (Tanpa WiFi / Kuota)'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#38bdf8] shrink-0">
                    {cacheCount} aset tersimpan
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={downloadingCache}
                    onClick={handleDownloadOfflineAssets}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>
                      {downloadingCache ? 'Mengunduh Aset...' : 'Unduh / Segarkan Aset Offline'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCaches}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0 text-amber-300" />
                    <span>Hapus Cache Aset</span>
                  </button>
                </div>
                {cacheStatus && (
                  <p className="text-[11px] text-emerald-300 leading-snug">{cacheStatus}</p>
                )}
              </div>

              {/* Language & Battery Saver */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-200">Bahasa Antarmuka (Language)</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['id', 'Bahasa Indonesia'],
                        ['en', 'English'],
                      ] as Array<[LanguageCode, string]>
                    ).map(([code, lbl]) => (
                      <button
                        key={code}
                        onClick={() => onChangeControls({ ...controls, language: code })}
                        className={`min-h-[40px] py-2 px-3 text-xs font-bold rounded-xl border cursor-pointer ${
                          (controls.language ?? 'id') === code
                            ? 'bg-[#2563eb] text-white border-[#38bdf8]'
                            : 'bg-white/6 text-slate-300 border-white/12'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 min-h-[42px] text-xs text-slate-200 cursor-pointer">
                  <div>
                    <div className="font-semibold">Optimasi Baterai (Battery Saver)</div>
                    <div className="text-[10px] text-slate-400">
                      Menurunkan batas pixel ratio maksimum 1.0x untuk menghemat baterai ponsel.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(controls.batterySaver)}
                    onChange={(e) =>
                      onChangeControls({ ...controls, batterySaver: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#2563eb] shrink-0"
                  />
                </label>
              </div>

              {/* Reset Options */}
              <div className="bg-[#060d1c] border border-white/10 rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-slate-200">Pemulihan &amp; Reset Data</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onResetSettings}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Reset Pengaturan Bawaan
                  </button>
                  {!confirmResetCareer ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetCareer(true)}
                      className="min-h-[40px] px-3 py-2 rounded-lg bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-xs font-semibold text-red-200 cursor-pointer"
                    >
                      Reset Progres Karier
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onResetCareer();
                          setConfirmResetCareer(false);
                        }}
                        className="flex-1 min-h-[40px] px-2 py-2 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Ya, Hapus Karier
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetCareer(false)}
                        className="min-h-[40px] px-3 py-2 rounded-lg bg-white/10 text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Version, WhatsNew & AppInfo Links */}
              <div className="bg-[#060d1c] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">Versi Aplikasi</div>
                    <div className="text-[10px] text-slate-400">
                      Platform Android &amp; Desktop PWA
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-extrabold text-[#38bdf8]">
                      v{APP_VERSION}
                    </div>
                    <div className="text-[10px] text-slate-400">{APP_RELEASE_CHANNEL}</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {onOpenWhatsNew && (
                    <button
                      type="button"
                      onClick={onOpenWhatsNew}
                      className="min-h-[40px] px-3 py-2 rounded-lg bg-[#2563eb]/20 hover:bg-[#2563eb]/35 border border-[#38bdf8]/35 text-xs font-semibold text-[#38bdf8] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{copy.settings.whatsNewBtn}</span>
                    </button>
                  )}
                  {onOpenInfo && (
                    <button
                      type="button"
                      onClick={onOpenInfo}
                      className="min-h-[40px] px-3 py-2 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>{copy.settings.appInfoBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Developer link */}
              <a
                href={FACEBOOK_MAS_GERY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#1877F2]/45 bg-[#1877F2]/14 hover:bg-[#1877F2]/24 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    Komunitas Pengembang: {FACEBOOK_MAS_GERY_NAME}
                  </div>
                  <div className="text-[10px] text-sky-200/80 truncate">
                    facebook.com/masgeryofficial
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-sky-200 shrink-0" />
              </a>
            </div>
          )}
        </div>

        {/* Footer Save */}
        <div className="p-4 border-t border-white/10 bg-[#060d1c]/80 shrink-0">
          <button
            onClick={onClose}
            className="w-full min-h-[46px] py-2.5 text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl cursor-pointer"
          >
            {copy.settings.saveClose}
          </button>
        </div>
      </div>
    </div>
  );
}

interface MissionResultModalProps {
  result: MissionResult;
  onReplay: () => void;
  onMainMenu: () => void;
}

export function MissionResultModal({ result, onReplay, onMainMenu }: MissionResultModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#030712]/80 backdrop-blur-sm p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-md bg-[#0b1730] border border-[#38bdf8]/25 rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto scroll-touch view-enter">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#38bdf8]">Hasil Perjalanan</div>
            <h2 className="text-lg sm:text-xl font-bold text-white leading-tight break-words">
              {result.routeName}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {result.trainName} · {result.modeName}
              {result.difficulty ? ` (${CHALLENGE_DIFFICULTY_LABELS[result.difficulty]})` : ''}
            </p>
            {result.destinationName && (
              <div className="text-[11px] text-slate-300 mt-0.5">
                Tujuan: <strong className="text-white">{result.destinationName}</strong>
              </div>
            )}
            {result.careerMissionTitle && (
              <div className="text-[11px] font-semibold text-emerald-300 mt-1">
                {result.careerMissionTitle}
              </div>
            )}
          </div>
          <div className="text-center shrink-0 pl-2">
            <div className="font-mono text-3xl sm:text-4xl font-extrabold text-[#38bdf8] leading-none">
              {result.grade}
            </div>
            <div className="text-[11px] font-mono text-slate-300 tabular-nums mt-1">
              {result.score} poin
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
          <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
            <div className="text-[11px] text-slate-400">Stasiun Dilayani</div>
            <div className="font-mono text-base sm:text-lg font-bold text-white">
              {result.stopsCompleted}
            </div>
          </div>
          <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
            <div className="text-[11px] text-slate-400">Rata-rata Deviasi</div>
            <div className="font-mono text-base sm:text-lg font-bold text-white">
              {result.avgStopErrorMeters} m
            </div>
          </div>
          <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
            <div className="text-[11px] text-slate-400">Kenyamanan</div>
            <div className="font-mono text-base sm:text-lg font-bold text-emerald-400">
              {result.comfortRating}%
            </div>
          </div>
          <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
            <div className="text-[11px] text-slate-400">
              {typeof result.punctualityPercent === 'number'
                ? 'Ketepatan Jadwal'
                : 'Pelanggaran Kec.'}
            </div>
            <div className="font-mono text-base sm:text-lg font-bold text-[#38bdf8]">
              {typeof result.punctualityPercent === 'number'
                ? `${result.punctualityPercent}%`
                : `${result.overspeedEvents}x`}
            </div>
          </div>
        </div>

        {typeof result.xpEarned === 'number' && result.xpEarned > 0 && (
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#2563eb]/20 border border-[#38bdf8]/35 rounded-xl text-xs text-sky-100">
            <span className="flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-4 h-4 shrink-0 text-[#38bdf8]" />
              Pengalaman Karier Bertambah
            </span>
            <span className="font-mono font-extrabold text-white">+{result.xpEarned} XP</span>
          </div>
        )}

        {result.trainingReport && (
          <div className="bg-[#060d1c] border border-white/12 rounded-xl p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <div>
                <div className="text-[10px] font-semibold text-[#38bdf8] uppercase">
                  Rapor Evaluasi Pelatihan
                </div>
                <div className="font-bold text-white">{result.trainingReport.moduleTitle}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                  {result.trainingReport.competencyScore}%
                </div>
                <div className="text-[10px] text-slate-400">
                  {result.trainingReport.passedCount}/{result.trainingReport.totalChecks} lulus
                </div>
              </div>
            </div>

            {result.trainingReport.strengths.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-emerald-300">Aspek Baik:</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-300">
                  {result.trainingReport.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.trainingReport.improvements.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-amber-300">Perlu Ditingkatkan:</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-300">
                  {result.trainingReport.improvements.map((imp, idx) => (
                    <li key={idx}>{imp}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.trainingReport.errorsEncountered.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1 text-[10px] font-bold text-red-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Catatan Kesalahan &amp; Solusi:</span>
                </div>
                <div className="space-y-1.5">
                  {result.trainingReport.errorsEncountered.slice(0, 3).map((err, idx) => (
                    <div
                      key={idx}
                      className="bg-amber-950/55 border border-amber-500/30 rounded-lg p-2 text-[10px] space-y-0.5"
                    >
                      <div className="font-bold text-amber-200">{err.reason}</div>
                      <div className="text-slate-200">Solusi: {err.fix}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {result.badgeUnlocked && (
          <div className="flex items-center gap-2.5 px-3 py-2.5 bg-amber-500/12 border border-amber-500/35 rounded-xl text-xs text-amber-200">
            <Award className="w-4 h-4 shrink-0" />
            <span>
              Lencana baru diraih: <strong>{result.badgeUnlocked}</strong>
            </span>
          </div>
        )}

        <div className="flex flex-col min-[360px]:flex-row items-stretch min-[360px]:items-center gap-2.5">
          <button
            onClick={onReplay}
            className="flex-1 min-h-[46px] py-3 text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl cursor-pointer"
          >
            Main Lagi
          </button>
          <button
            onClick={onMainMenu}
            className="flex-1 min-h-[46px] py-3 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 border border-white/12 rounded-xl cursor-pointer"
          >
            Menu Utama
          </button>
        </div>
      </div>
    </div>
  );
}

interface RouteMapModalProps {
  route: RouteDef;
  currentStationName: string;
  nextStationName: string;
  onClose: () => void;
}

export function RouteMapModal({
  route,
  currentStationName,
  nextStationName,
  onClose,
}: RouteMapModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#030712]/78 backdrop-blur-sm p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-md bg-[#0b1730] border border-[#38bdf8]/25 rounded-2xl p-4 sm:p-5 space-y-3 sm:space-y-4 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col view-enter">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: route.accentHex }}
              />
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Peta Jalur: {route.shortName}
              </h2>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">{route.structureSummary}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup peta jalur"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5 overflow-y-auto scroll-touch pr-0.5 flex-1 min-h-0">
          {route.stations.map((st, idx) => {
            const isHere = st.name === currentStationName;
            const isNext = st.name === nextStationName && !isHere;
            return (
              <div
                key={st.id}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs ${
                  isHere
                    ? 'bg-[#2563eb]/25 border-[#38bdf8] text-white'
                    : isNext
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-100'
                      : 'bg-white/4 border-white/8 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-[11px] text-slate-400 w-5 shrink-0">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {st.name}
                      {isHere && ' (Posisi Anda)'}
                      {isNext && ' (Berikutnya)'}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {st.realKm.toFixed(1)} km · Batas {st.segmentSpeedLimit} km/j ·{' '}
                      {st.structureType === 'transit_bawah_tanah'
                        ? 'Transit Bawah Tanah'
                        : 'Jalur Layang'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#38bdf8] shrink-0">{st.code}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
