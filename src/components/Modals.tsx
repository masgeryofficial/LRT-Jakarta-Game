import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Home,
  Info,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AudioSettings,
  CHALLENGE_DIFFICULTY_LABELS,
  ControlSettings,
  GraphicsQuality,
  MissionResult,
  RouteDef,
  RouteDirection,
  TrafficCondition,
  WEATHER_LABELS,
  WeatherType,
  formatClock,
} from '../game/types';
import {
  APP_RELEASE_CHANNEL,
  APP_VERSION,
  CHANGELOG,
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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/68 p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-sm bg-[#0d1320] border border-white/14 rounded-lg p-4 sm:p-6 space-y-4 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto scroll-touch">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Simulasi Dijeda</h2>
          <p className="text-xs text-slate-400 mt-1">
            Pilih tindakan untuk melanjutkan perjalanan.
          </p>
        </div>
        <div className="space-y-2">
          <button
            onClick={onResume}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-500 active:bg-red-700 rounded-md cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Lanjutkan</span>
          </button>
          <button
            onClick={onSettings}
            className="w-full min-h-[44px] py-2.5 px-3 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 border border-white/12 rounded-md cursor-pointer"
          >
            Pengaturan Grafis, Audio &amp; Cuaca
          </button>
          {onOpenInfo && (
            <button
              onClick={onOpenInfo}
              className="w-full min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-sky-200 bg-sky-950/50 hover:bg-sky-900/50 border border-sky-500/35 rounded-md cursor-pointer"
            >
              <Info className="w-4 h-4 shrink-0" />
              <span>Aplikasi · Info &amp; Versi v{APP_VERSION}</span>
            </button>
          )}
          <button
            onClick={onFinishEarly}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/50 border border-emerald-500/30 rounded-md cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Akhiri &amp; Lihat Hasil</span>
          </button>
          <button
            onClick={onRestart}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold text-slate-200 bg-white/6 hover:bg-white/12 border border-white/10 rounded-md cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Ulangi Perjalanan</span>
          </button>
          <button
            onClick={onMainMenu}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold text-slate-400 hover:text-white rounded-md cursor-pointer"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Kembali ke Menu Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
}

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
  onOpenInfo,
  onClose,
}: SettingsModalProps) {
  const [changelogOpen, setChangelogOpen] = useState(false);
  const cameraDragEnabled = controls.cameraDragEnabled ?? true;
  const directionLabel = direction === 'forward' ? 'Maju (Koridor Utama)' : 'Mundur (Arah Balik)';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-lg bg-[#0d1320] border border-white/14 rounded-lg p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto scroll-touch">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <h2 className="text-base sm:text-lg font-bold text-white truncate">
            Pengaturan Simulator
          </h2>
          <button
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-white rounded cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Graphics Quality */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-300">Kualitas Grafis 4D</div>
          <div className="grid grid-cols-2 min-[360px]:grid-cols-4 gap-1.5">
            {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                onClick={() => onChangeGraphics(q)}
                className={`min-h-[44px] sm:min-h-[38px] py-2 text-xs font-bold uppercase rounded border cursor-pointer ${
                  graphicsQuality === q
                    ? 'bg-red-600 text-white border-red-400'
                    : 'bg-white/6 text-slate-300 border-white/12 hover:bg-white/14'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Menyesuaikan jarak pandang, bayangan dinamis, kepadatan lalu lintas, penumpang, dan hujan.
          </p>
          <div className="space-y-1.5 pt-1.5">
            <div className="text-xs font-bold text-slate-300">Kondisi Lalu Lintas Jalan Raya</div>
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
                  className={`min-h-[40px] sm:min-h-[36px] py-1.5 px-2 text-[11px] font-semibold rounded border cursor-pointer ${
                    (controls.trafficCondition ?? 'auto') === val
                      ? 'bg-red-600/85 text-white border-red-400'
                      : 'bg-white/6 text-slate-300 border-white/12 hover:bg-white/14'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Mode Otomatis mengikuti jam sibuk ibu kota, atau atur manual Lancar, Ramai, hingga Macet.
            </p>
          </div>
          <label className="flex items-center justify-between gap-3 min-h-[42px] pt-1 text-xs text-slate-300 cursor-pointer">
            <div>
              <div className="font-semibold">Mode Screen Record &amp; Auto FPS</div>
              <div className="text-[10px] text-slate-400 leading-snug">
                Menjaga frame rate tetap mulus dan audio sinkron saat merekam layar di HP maupun PC.
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(controls.screenRecordMode)}
              onChange={(e) =>
                onChangeControls({ ...controls, screenRecordMode: e.target.checked })
              }
              className="w-5 h-5 accent-red-600 shrink-0"
            />
          </label>
        </div>

        {/* Live Weather & Time in-game */}
        {inGame && weather && typeof timeHour === 'number' && onChangeWeather && onChangeTime && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-300">Cuaca Saat Ini</div>
              <select
                value={weather}
                onChange={(e) => onChangeWeather(e.target.value as WeatherType)}
                className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-xs font-semibold bg-[#131b2c] border border-white/14 rounded text-white"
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
                <span className="font-mono text-amber-300 tabular-nums">
                  {formatClock(timeHour)}
                </span>
              </div>
              <div className="min-h-[44px] sm:min-h-[38px] flex items-center">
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

        {/* Audio Settings */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-300">Suara &amp; Audio</span>
            <button
              onClick={() => onChangeAudio({ ...audio, muted: !audio.muted })}
              className={`min-h-[38px] px-3 py-1.5 text-[11px] font-bold rounded border cursor-pointer whitespace-nowrap shrink-0 ${
                audio.muted
                  ? 'bg-red-950 border-red-500 text-red-200'
                  : 'bg-white/8 border-white/14 text-slate-200'
              }`}
            >
              {audio.muted ? 'Suara Dibisukan' : 'Suara Aktif'}
            </button>
          </div>
          {(
            [
              ['master', 'Volume Utama'],
              ['train', 'Motor, Rel & Klakson'],
              ['environment', 'Hujan & Lalu Lintas'],
              ['announcements', 'Pengumuman Stasiun'],
            ] as Array<[keyof AudioSettings, string]>
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between gap-2 text-[11px] text-slate-300">
                <span>{label}</span>
                <span className="font-mono tabular-nums shrink-0">
                  {Math.round((audio[key] as number) * 100)}%
                </span>
              </div>
              <div className="py-1.5 flex items-center">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio[key] as number}
                  onChange={(e) => onChangeAudio({ ...audio, [key]: Number(e.target.value) })}
                  aria-label={label}
                  className="sim-slider w-full"
                />
              </div>
            </div>
          ))}
          <p className="text-[11px] text-slate-400 leading-snug">
            Redaman akustik kabin otomatis aktif saat berada di dalam kereta (Kabin/Penumpang/Interior).
          </p>
        </div>

        {/* Control Settings */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="text-xs font-bold text-slate-300">Kontrol PC &amp; Android</div>
          <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-1.5">
            {(
              [
                ['auto', 'Sentuh Otomatis'],
                ['always', 'Selalu Tampil'],
                ['hidden', 'Sembunyikan'],
              ] as Array<[ControlSettings['touchControls'], string]>
            ).map(([val, lbl]) => (
              <button
                key={val}
                onClick={() => onChangeControls({ ...controls, touchControls: val })}
                className={`min-h-[42px] sm:min-h-[38px] py-2 px-2 text-[11px] font-semibold rounded border cursor-pointer ${
                  controls.touchControls === val
                    ? 'bg-red-600/80 text-white border-red-400'
                    : 'bg-white/6 text-slate-300 border-white/12'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-300 cursor-pointer">
            <span>Pengumuman stasiun otomatis</span>
            <input
              type="checkbox"
              checked={controls.autoAnnouncement}
              onChange={(e) =>
                onChangeControls({ ...controls, autoAnnouncement: e.target.checked })
              }
              className="w-5 h-5 accent-red-600 shrink-0"
            />
          </label>
          <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-300 cursor-pointer">
            <span>Aktifkan seret kamera (sentuh / mouse)</span>
            <input
              type="checkbox"
              checked={cameraDragEnabled}
              onChange={(e) =>
                onChangeControls({ ...controls, cameraDragEnabled: e.target.checked })
              }
              className="w-5 h-5 accent-red-600 shrink-0"
            />
          </label>
          <div className="space-y-1">
            <div className="flex justify-between gap-2 text-[11px] text-slate-300">
              <span>Sensitivitas seret kamera</span>
              <span className="font-mono tabular-nums text-amber-300 shrink-0">
                {controls.sensitivity.toFixed(1)}x
              </span>
            </div>
            <div className="py-1 flex items-center">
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
                aria-label="Sensitivitas seret kamera"
                className="sim-slider w-full disabled:opacity-45"
              />
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 min-h-[40px] text-xs text-slate-300 cursor-pointer">
            <span>Balik arah seret kamera</span>
            <input
              type="checkbox"
              checked={controls.invertCameraDrag}
              disabled={!cameraDragEnabled}
              onChange={(e) =>
                onChangeControls({ ...controls, invertCameraDrag: e.target.checked })
              }
              className="w-5 h-5 accent-red-600 shrink-0 disabled:opacity-45"
            />
          </label>
          {onResetCamera && (
            <button
              type="button"
              onClick={onResetCamera}
              disabled={!inGame}
              className={`w-full min-h-[42px] px-3 py-2 text-xs font-semibold rounded border flex items-center justify-center gap-2 transition-colors ${
                !inGame
                  ? 'bg-white/4 text-slate-500 border-white/8 cursor-not-allowed'
                  : cameraOffsetActive
                    ? 'bg-sky-700/80 hover:bg-sky-600 text-white border-sky-400 cursor-pointer'
                    : 'bg-white/8 hover:bg-white/14 text-slate-200 border-white/12 cursor-pointer'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {inGame
                  ? cameraOffsetActive
                    ? 'Reset Posisi Kamera (Telah Digeser)'
                    : 'Reset Posisi Kamera'
                  : 'Reset Kamera (Aktif Saat Bermain)'}
              </span>
            </button>
          )}
        </div>

        {/* A. Balik Arah (Tanpa Pindah Jalur) */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-300">Balik Arah Perjalanan</span>
            <span className="text-[11px] font-mono text-amber-300 tabular-nums shrink-0">
              Jalur {trackLine} · {direction === 'forward' ? 'Maju' : 'Mundur'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Membalik arah hadap kereta, papan tujuan LED, sisi pintu peron, dan kamera tetap di{' '}
            <strong className="text-slate-200">Jalur {trackLine}</strong> tanpa pindah jalur.
          </p>
          <button
            type="button"
            onClick={() => {
              onReverseDirection?.();
            }}
            disabled={Boolean(inGame && !canReverseDirection)}
            className={`w-full min-h-[44px] px-3 py-2 text-xs font-bold rounded border flex items-center justify-center gap-2 transition-colors ${
              inGame && !canReverseDirection
                ? 'bg-white/4 text-slate-500 border-white/8 cursor-not-allowed'
                : 'bg-red-600/85 hover:bg-red-500 active:bg-red-700 text-white border-red-400 cursor-pointer'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0" />
            <span>
              {inGame && !canReverseDirection
                ? 'Hentikan Kereta & Tutup Pintu untuk Balik Arah'
                : `Balik Arah (${directionLabel})`}
            </span>
          </button>
        </div>

        {/* C. Facebook Mas Gery */}
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="text-xs font-bold text-slate-300">Komunitas &amp; Pengembang</div>
          <a
            href={FACEBOOK_MAS_GERY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[46px] px-3.5 py-2.5 rounded-md border border-[#1877F2]/45 bg-[#1877F2]/14 hover:bg-[#1877F2]/24 active:bg-[#1877F2]/30 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#1877F2] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-4 h-4 text-white"
                  aria-hidden="true"
                >
                  <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.87.24-1.46 1.5-1.46h1.6V3.95A21.4 21.4 0 0 0 14.27 3.8c-2.3 0-3.88 1.4-3.88 3.98V10H7.7v3h2.69v8h3.11Z" />
                </svg>
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {FACEBOOK_MAS_GERY_NAME}
                </div>
                <div className="text-[10px] text-sky-200/80 truncate">
                  facebook.com/masgeryofficial
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-sky-200 shrink-0" />
          </a>
        </div>

        {/* D. Versi Aplikasi & Riwayat Pembaruan (Changelog) */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-300">Versi Aplikasi</div>
              <div className="text-[10px] text-slate-400">
                Skema Semantic Versioning (MAJOR.MINOR.PATCH)
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                v{APP_VERSION}
              </div>
              <div className="text-[10px] text-slate-400">{APP_RELEASE_CHANNEL}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setChangelogOpen((prev) => !prev)}
            aria-expanded={changelogOpen}
            className="w-full min-h-[40px] px-3 py-2 text-[11px] font-semibold text-slate-200 bg-white/6 hover:bg-white/12 border border-white/10 rounded flex items-center justify-between gap-2 cursor-pointer"
          >
            <span>Riwayat Pembaruan (Changelog)</span>
            {changelogOpen ? (
              <ChevronUp className="w-4 h-4 shrink-0 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
            )}
          </button>
          {changelogOpen && (
            <div className="space-y-2.5 bg-[#090d16] border border-white/10 rounded-md p-3 max-h-56 overflow-y-auto scroll-touch">
              {CHANGELOG.map((entry) => (
                <div
                  key={entry.version}
                  className="space-y-1 pb-2.5 last:pb-0 border-b last:border-b-0 border-white/8"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      v{entry.version} · {entry.type}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">
                      {entry.date}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-white leading-snug">
                    {entry.title}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[10px] text-slate-300 leading-relaxed">
                    {entry.changes.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {onOpenInfo && (
            <button
              type="button"
              onClick={onOpenInfo}
              className="w-full min-h-[40px] px-3 py-2 text-[11px] font-semibold text-sky-200 bg-sky-950/50 hover:bg-sky-900/50 border border-sky-500/35 rounded flex items-center justify-center gap-2 cursor-pointer"
            >
              <Info className="w-4 h-4 shrink-0" />
              <span>Buka Halaman Aplikasi · Info Lengkap</span>
            </button>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-full min-h-[46px] py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-500 active:bg-red-700 rounded-md cursor-pointer"
        >
          Simpan &amp; Tutup
        </button>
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-md bg-[#0d1320] border border-white/14 rounded-lg p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto scroll-touch">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-amber-400">Hasil Perjalanan</div>
            <h2 className="text-lg sm:text-xl font-bold text-white leading-tight break-words">
              {result.routeName}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {result.trainName} · {result.modeName}
              {result.difficulty ? ` (${CHALLENGE_DIFFICULTY_LABELS[result.difficulty]})` : ''}
            </p>
            {result.careerMissionTitle && (
              <div className="text-[11px] font-semibold text-sky-300 mt-1">
                {result.careerMissionTitle}
              </div>
            )}
          </div>
          <div className="text-center shrink-0 pl-2">
            <div className="font-mono text-3xl sm:text-4xl font-extrabold text-amber-400 leading-none">
              {result.grade}
            </div>
            <div className="text-[11px] font-mono text-slate-300 tabular-nums mt-1">
              {result.score} poin
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 text-xs tabular-nums">
          <div className="bg-white/4 border border-white/8 rounded p-2.5 sm:p-3">
            <div className="text-[11px] text-slate-400">Stasiun Dilayani</div>
            <div className="font-mono text-base sm:text-lg font-bold text-white">
              {result.stopsCompleted}
            </div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded p-2.5 sm:p-3">
            <div className="text-[11px] text-slate-400">Rata-rata Deviasi</div>
            <div className="font-mono text-base sm:text-lg font-bold text-white">
              {result.avgStopErrorMeters} m
            </div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded p-2.5 sm:p-3">
            <div className="text-[11px] text-slate-400">Kenyamanan</div>
            <div className="font-mono text-base sm:text-lg font-bold text-emerald-400">
              {result.comfortRating}%
            </div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded p-2.5 sm:p-3">
            <div className="text-[11px] text-slate-400">Pelanggaran Kec.</div>
            <div className="font-mono text-base sm:text-lg font-bold text-amber-300">
              {result.overspeedEvents}x
            </div>
          </div>
        </div>

        {typeof result.xpEarned === 'number' && result.xpEarned > 0 && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-sky-500/12 border border-sky-500/35 rounded-md text-xs text-sky-200">
            <span className="flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-4 h-4 shrink-0" />
              Pengalaman Karier Bertambah
            </span>
            <span className="font-mono font-extrabold text-white">+{result.xpEarned} XP</span>
          </div>
        )}

        {result.trainingReport && (
          <div className="bg-[#090d16] border border-white/12 rounded-md p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <div>
                <div className="text-[10px] font-semibold text-sky-300 uppercase">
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
                      className="bg-amber-950/55 border border-amber-500/30 rounded p-2 text-[10px] space-y-0.5"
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
          <div className="flex items-center gap-2.5 px-3 py-2.5 bg-amber-500/12 border border-amber-500/35 rounded-md text-xs text-amber-200">
            <Award className="w-4 h-4 shrink-0" />
            <span>
              Lencana baru diraih: <strong>{result.badgeUnlocked}</strong>
            </span>
          </div>
        )}

        <div className="flex flex-col min-[360px]:flex-row items-stretch min-[360px]:items-center gap-2.5">
          <button
            onClick={onReplay}
            className="flex-1 min-h-[46px] py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-500 active:bg-red-700 rounded-md cursor-pointer"
          >
            Main Lagi
          </button>
          <button
            onClick={onMainMenu}
            className="flex-1 min-h-[46px] py-3 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 border border-white/12 rounded-md cursor-pointer"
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-md bg-[#0d1320] border border-white/14 rounded-lg p-4 sm:p-5 space-y-3 sm:space-y-4 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              Peta Jalur: {route.shortName}
            </h2>
            <p className="text-[11px] text-slate-400">
              {route.stations.length} stasiun terhubung dua arah
            </p>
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
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded border text-xs ${
                  isHere
                    ? 'bg-red-600/25 border-red-500 text-white'
                    : isNext
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-100'
                      : 'bg-white/3 border-white/8 text-slate-300'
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
                      {st.isExpansion
                        ? 'Skenario Ekspansi Masa Depan'
                        : `${st.realKm.toFixed(1)} km · Batas ${st.segmentSpeedLimit} km/j`}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">{st.code}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
