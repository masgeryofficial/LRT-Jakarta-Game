import { Award, Play, RotateCcw, Home, X, CheckCircle2 } from 'lucide-react';
import {
  AudioSettings,
  ControlSettings,
  GraphicsQuality,
  MissionResult,
  RouteDef,
  WEATHER_LABELS,
  WeatherType,
  formatClock,
} from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onFinishEarly: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onSettings,
  onFinishEarly,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/68 p-4">
      <div className="w-full max-w-sm bg-[#0d1320] border border-white/14 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-white">Simulasi Dijeda</h2>
          <p className="text-xs text-slate-400 mt-1">Pilih tindakan untuk melanjutkan perjalanan.</p>
        </div>
        <div className="space-y-2">
          <button
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Lanjutkan</span>
          </button>
          <button
            onClick={onSettings}
            className="w-full py-2.5 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 border border-white/12 rounded-md cursor-pointer"
          >
            Pengaturan Grafis, Audio &amp; Cuaca
          </button>
          <button
            onClick={onFinishEarly}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/50 border border-emerald-500/30 rounded-md cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Akhiri &amp; Lihat Hasil</span>
          </button>
          <button
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-slate-200 bg-white/6 hover:bg-white/12 border border-white/10 rounded-md cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Ulangi Perjalanan</span>
          </button>
          <button
            onClick={onMainMenu}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-slate-400 hover:text-white rounded-md cursor-pointer"
          >
            <Home className="w-4 h-4" />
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
  onChangeGraphics: (q: GraphicsQuality) => void;
  onChangeAudio: (a: AudioSettings) => void;
  onChangeControls: (c: ControlSettings) => void;
  onChangeWeather?: (w: WeatherType) => void;
  onChangeTime?: (h: number) => void;
  onClose: () => void;
}

export function SettingsModal({
  graphicsQuality,
  audio,
  controls,
  inGame,
  weather,
  timeHour,
  onChangeGraphics,
  onChangeAudio,
  onChangeControls,
  onChangeWeather,
  onChangeTime,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="w-full max-w-lg bg-[#0d1320] border border-white/14 rounded-lg p-6 space-y-5 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-lg font-bold text-white">Pengaturan Simulator</h2>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Graphics Quality */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-300">Kualitas Grafis 4D</div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                onClick={() => onChangeGraphics(q)}
                className={`py-2 text-xs font-bold uppercase rounded border cursor-pointer ${
                  graphicsQuality === q
                    ? 'bg-red-600 text-white border-red-400'
                    : 'bg-white/6 text-slate-300 border-white/12 hover:bg-white/14'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400">
            Menyesuaikan jarak pandang, bayangan dinamis, kepadatan lalu lintas, penumpang, dan hujan.
          </p>
        </div>

        {/* Live Weather & Time in-game */}
        {inGame && weather && typeof timeHour === 'number' && onChangeWeather && onChangeTime && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-300">Cuaca Saat Ini</div>
              <select
                value={weather}
                onChange={(e) => onChangeWeather(e.target.value as WeatherType)}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#131b2c] border border-white/14 rounded text-white"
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
                <span className="font-mono text-amber-300">{formatClock(timeHour)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={23.75}
                step={0.25}
                value={timeHour}
                onChange={(e) => onChangeTime(Number(e.target.value))}
                className="sim-slider w-full mt-2"
              />
            </div>
          </div>
        )}

        {/* Audio Settings */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Suara &amp; Audio</span>
            <button
              onClick={() => onChangeAudio({ ...audio, muted: !audio.muted })}
              className={`px-3 py-1 text-[11px] font-bold rounded border cursor-pointer ${
                audio.muted ? 'bg-red-950 border-red-500 text-red-200' : 'bg-white/8 border-white/14 text-slate-200'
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
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>{label}</span>
                <span className="font-mono tabular-nums">{Math.round((audio[key] as number) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audio[key] as number}
                onChange={(e) => onChangeAudio({ ...audio, [key]: Number(e.target.value) })}
                className="sim-slider w-full"
              />
            </div>
          ))}
          <p className="text-[11px] text-slate-400">
            Redaman akustik kabin otomatis aktif saat berada di dalam kereta (Kabin/Penumpang/Interior).
          </p>
        </div>

        {/* Control Settings */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="text-xs font-bold text-slate-300">Kontrol PC &amp; Android</div>
          <div className="grid grid-cols-3 gap-1.5">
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
                className={`py-2 text-[11px] font-semibold rounded border cursor-pointer ${
                  controls.touchControls === val
                    ? 'bg-red-600/80 text-white border-red-400'
                    : 'bg-white/6 text-slate-300 border-white/12'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
            <span>Pengumuman stasiun otomatis</span>
            <input
              type="checkbox"
              checked={controls.autoAnnouncement}
              onChange={(e) => onChangeControls({ ...controls, autoAnnouncement: e.target.checked })}
              className="w-4 h-4 accent-red-600"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
            <span>Balik arah seret kamera</span>
            <input
              type="checkbox"
              checked={controls.invertCameraDrag}
              onChange={(e) => onChangeControls({ ...controls, invertCameraDrag: e.target.checked })}
              className="w-4 h-4 accent-red-600"
            />
          </label>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#0d1320] border border-white/14 rounded-lg p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <div className="text-xs font-semibold text-amber-400">Hasil Perjalanan</div>
            <h2 className="text-xl font-bold text-white">{result.routeName}</h2>
            <p className="text-xs text-slate-400">
              {result.trainName} · {result.modeName}
            </p>
          </div>
          <div className="text-center pl-4">
            <div className="font-mono text-4xl font-extrabold text-amber-400">{result.grade}</div>
            <div className="text-[11px] font-mono text-slate-300 tabular-nums">{result.score} poin</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
          <div className="bg-white/4 border border-white/8 rounded p-3">
            <div className="text-slate-400">Stasiun Dilayani</div>
            <div className="font-mono text-lg font-bold text-white">{result.stopsCompleted}</div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded p-3">
            <div className="text-slate-400">Rata-rata Deviasi Henti</div>
            <div className="font-mono text-lg font-bold text-white">{result.avgStopErrorMeters} m</div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded p-3">
            <div className="text-slate-400">Kenyamanan</div>
            <div className="font-mono text-lg font-bold text-emerald-400">{result.comfortRating}%</div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded p-3">
            <div className="text-slate-400">Pelanggaran Kecepatan</div>
            <div className="font-mono text-lg font-bold text-amber-300">{result.overspeedEvents}x</div>
          </div>
        </div>

        {result.badgeUnlocked && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-amber-500/12 border border-amber-500/35 rounded-md text-xs text-amber-200">
            <Award className="w-4 h-4 shrink-0" />
            <span>Lencana baru diraih: <strong>{result.badgeUnlocked}</strong></span>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <button
            onClick={onReplay}
            className="flex-1 py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
          >
            Main Lagi
          </button>
          <button
            onClick={onMainMenu}
            className="flex-1 py-3 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 border border-white/12 rounded-md cursor-pointer"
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

export function RouteMapModal({ route, currentStationName, nextStationName, onClose }: RouteMapModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md bg-[#0d1320] border border-white/14 rounded-lg p-5 space-y-4 max-h-[84vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div>
            <h2 className="text-base font-bold text-white">Peta Jalur: {route.shortName}</h2>
            <p className="text-[11px] text-slate-400">{route.stations.length} stasiun terhubung dua arah</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          {route.stations.map((st, idx) => {
            const isHere = st.name === currentStationName;
            const isNext = st.name === nextStationName && !isHere;
            return (
              <div
                key={st.id}
                className={`flex items-center justify-between px-3 py-2 rounded border text-xs ${
                  isHere
                    ? 'bg-red-600/25 border-red-500 text-white'
                    : isNext
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-100'
                      : 'bg-white/3 border-white/8 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] text-slate-400 w-5">{idx + 1}.</span>
                  <div>
                    <div className="font-semibold">
                      {st.name}
                      {isHere && ' (Posisi Anda)'}
                      {isNext && ' (Berikutnya)'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {st.isExpansion ? 'Skenario Ekspansi Masa Depan' : `${st.realKm.toFixed(1)} km · Batas ${st.segmentSpeedLimit} km/j`}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400">{st.code}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
