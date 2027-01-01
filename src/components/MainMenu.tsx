import { useState } from 'react';
import {
  Play,
  Settings,
  Trophy,
  TrainFront,
  MapPin,
  CloudRain,
  Sun,
  ArrowLeftRight,
  Compass,
  Home,
  Info,
  Download,
  Lock,
  CheckCircle2,
  GraduationCap,
  Target,
  WifiOff,
} from 'lucide-react';
import {
  ChallengeDifficulty,
  GameModeId,
  RouteDirection,
  RouteId,
  SaveProgress,
  SessionConfig,
  TrainId,
  TrainingModuleId,
  WEATHER_LABELS,
  WeatherType,
  formatClock,
} from '../game/types';
import { ROUTES, ROUTE_LIST, TRAIN_LIST, TRAIN_SPECS } from '../game/data/routes';
import {
  CAREER_MISSIONS,
  CHALLENGE_DIFFICULTY_LIST,
  GAME_MODES,
  GAME_MODE_LIST,
  TRAINING_MODULES,
} from '../game/data/modes';
import { useOnlineStatus, usePwaInstall } from '../pwa/usePwaInstall';

interface MainMenuProps {
  config: SessionConfig;
  progress: SaveProgress;
  onConfigChange: (next: SessionConfig) => void;
  onStart: () => void;
  onOpenSettings: () => void;
  onOpenInfo: () => void;
}

type MenuTab = 'beranda' | 'rute' | 'mode' | 'karier';

const WEATHER_OPTIONS: WeatherType[] = ['cerah', 'berawan', 'mendung', 'hujan', 'kabut'];

const MOBILE_NAV_ITEMS: Array<{ id: MenuTab; label: string; Icon: typeof Home }> = [
  { id: 'beranda', label: 'Beranda', Icon: Home },
  { id: 'rute', label: 'Rute', Icon: MapPin },
  { id: 'mode', label: 'Mode', Icon: Compass },
  { id: 'karier', label: 'Karier', Icon: Trophy },
];

export function MainMenu({
  config,
  progress,
  onConfigChange,
  onStart,
  onOpenSettings,
  onOpenInfo,
}: MainMenuProps) {
  const [tab, setTab] = useState<MenuTab>('beranda');
  const { isInstallable, isInstalled, install } = usePwaInstall();
  const isOnline = useOnlineStatus();

  const route = ROUTES[config.routeId];
  const train = TRAIN_SPECS[config.trainId];
  const mode = GAME_MODES[config.modeId];

  const handleSelectRoute = (routeId: RouteId) => {
    const targetRoute = ROUTES[routeId];
    onConfigChange({
      ...config,
      routeId,
      trainId: targetRoute.defaultTrain,
      startStationIndex: 0,
      direction: 'forward',
    });
  };

  const handleSelectTrain = (trainId: TrainId) => {
    onConfigChange({ ...config, trainId });
  };

  const handleSelectMode = (modeId: GameModeId) => {
    const m = GAME_MODES[modeId];
    onConfigChange({
      ...config,
      modeId,
      drivingMode: m.defaultDriving,
      weather: m.defaultWeather ?? config.weather,
      timeHour: m.defaultTimeHour ?? config.timeHour,
      challengeDifficulty: config.challengeDifficulty ?? 'normal',
      careerMissionId: config.careerMissionId ?? 'tutorial_6_tahap',
      trainingModuleId: config.trainingModuleId ?? 'accel_brake',
    });
  };

  const handleSelectDirection = (dir: RouteDirection) => {
    const maxIdx = route.stations.length - 1;
    onConfigChange({
      ...config,
      direction: dir,
      startStationIndex: dir === 'forward' ? 0 : maxIdx,
    });
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col w-full max-w-[100vw] h-[100dvh] overflow-hidden pointer-events-none">
      {/* Adaptive scrim: vertical readable veil on mobile, open right-side 3D showcase on desktop */}
      <div
        className="fixed inset-0 -z-10 lg:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,12,20,0.88) 0%, rgba(8,12,20,0.70) 42%, rgba(8,12,20,0.88) 100%)',
        }}
      />
      <div
        className="fixed inset-0 -z-10 hidden lg:block"
        style={{
          background:
            'linear-gradient(95deg, rgba(8,12,20,0.92) 0%, rgba(8,12,20,0.78) 40%, rgba(8,12,20,0.22) 72%, rgba(8,12,20,0.12) 100%)',
        }}
      />

      {/* Top Header: responsive 3-zone bar, zero clipping on 320px–768px–1440px+ */}
      <header className="pointer-events-auto shrink-0 flex items-center justify-between gap-2 sm:gap-3 lg:gap-6 px-3.5 sm:px-5 lg:px-10 pt-safe pb-2.5 sm:py-3.5 landscape-short-compact border-b border-white/10 bg-[#090d14]/88">
        <div className="min-w-0 flex-1 md:flex-initial">
          <div className="text-sm sm:text-[15px] lg:text-lg font-extrabold tracking-tight text-white truncate">
            LRT Jakarta &amp; Jabodebek 4D
          </div>
        </div>

        {/* Tablet & Desktop Horizontal Nav */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium shrink-0"
        >
          {(
            [
              ['beranda', 'Beranda', 'Beranda'],
              ['rute', 'Rute', 'Rute & Stasiun'],
              ['mode', 'Mode', 'Mode Permainan'],
              ['karier', 'Karier', 'Karier'],
            ] as Array<[MenuTab, string, string]>
          ).map(([id, shortLabel, fullLabel]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                tab === id
                  ? 'text-white border-red-500'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              <span className="lg:hidden">{shortLabel}</span>
              <span className="hidden lg:inline">{fullLabel}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          {isInstallable && !isInstalled && (
            <button
              onClick={install}
              title="Pasang Aplikasi PWA Mode Standalone"
              className="hidden sm:flex items-center justify-center gap-1.5 px-2.5 min-h-[38px] text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Pasang App</span>
            </button>
          )}
          <button
            onClick={onOpenInfo}
            aria-label="Info Aplikasi"
            title="Aplikasi · Info"
            className="shrink-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-0 text-xs font-semibold text-slate-200 bg-white/8 hover:bg-white/15 active:bg-white/20 border border-white/12 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Info className="w-4 h-4 shrink-0 text-sky-300" />
            <span className="hidden min-[440px]:inline">Info</span>
          </button>
          <button
            onClick={onOpenSettings}
            aria-label="Pengaturan"
            className="shrink-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-0 text-xs font-semibold text-slate-200 bg-white/8 hover:bg-white/15 active:bg-white/20 border border-white/12 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="hidden min-[380px]:inline">Pengaturan</span>
          </button>
        </div>
      </header>

      {/* Main Content Panel: vertical comfortable scroll on mobile, left-aligned hero on desktop */}
      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-touch px-3.5 sm:px-6 lg:px-10 py-4 md:py-5 pb-[calc(78px+env(safe-area-inset-bottom))] md:pb-6 flex items-start lg:items-center">
        <div className="pointer-events-auto w-full max-w-[640px] lg:max-w-[600px] min-w-0 mx-auto lg:mx-0 space-y-4 sm:space-y-5">
          {!isOnline && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-amber-950/85 border border-amber-500/40 text-[11px] text-amber-200">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Sedang Offline — Simulator berjalan normal menggunakan cache lokal PWA.</span>
            </div>
          )}

          {tab === 'beranda' && (
            <>
              <div className="space-y-1.5 sm:space-y-2">
                <p className="text-[11px] sm:text-xs font-medium text-red-400 tracking-wide">
                  Simulasi Perkeretaapian Layang Indonesia
                </p>
                <h1 className="text-[clamp(1.55rem,6vw,3rem)] font-extrabold tracking-tight text-white leading-[1.1] text-balance">
                  Simulator LRT Jakarta &amp; Jabodebek
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 max-w-lg leading-relaxed">
                  Kemudikan rangkaian PT INKA 6 gerbong maupun Hyundai Rotem melintasi 24 stasiun layang, nikmati Mode Penumpang di dalam gerbong, lalu lintas tertib, dan tantangan masinis.
                </p>
              </div>

              {/* Responsive Selector Grid: 1 col on mobile, 2 cols on sm+ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                {/* Train Selector */}
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                    <TrainFront className="w-3.5 h-3.5 shrink-0" />
                    <span>Pilih Armada</span>
                  </div>
                  <div className="space-y-1.5">
                    {TRAIN_LIST.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => handleSelectTrain(t.id)}
                        className={`w-full min-w-0 min-h-[48px] text-left px-3.5 py-2.5 rounded-md border transition-colors cursor-pointer ${
                          config.trainId === t.id
                            ? 'bg-red-600/24 border-red-500/80 text-white'
                            : 'bg-[#0e1420]/88 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs sm:text-[13px] font-bold truncate">{t.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {t.carCount} gerbong · {t.automationLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Route Selector */}
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>Pilih Rute</span>
                  </div>
                  <div className="space-y-1.5">
                    {ROUTE_LIST.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => handleSelectRoute(r.id)}
                        className={`w-full min-w-0 min-h-[48px] text-left px-3.5 py-2.5 rounded-md border transition-colors cursor-pointer ${
                          config.routeId === r.id
                            ? 'bg-red-600/24 border-red-500/80 text-white'
                            : 'bg-[#0e1420]/88 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs sm:text-[13px] font-bold truncate">{r.shortName}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {r.stations.length} stasiun · {r.operator}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick Trip Settings: Direction, Weather, Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0e1420]/88 border border-white/10 rounded-md p-3.5">
                <div className="space-y-1.5 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                    <ArrowLeftRight className="w-3 h-3 shrink-0" />
                    <span>Arah Perjalanan</span>
                  </div>
                  <button
                    onClick={() =>
                      handleSelectDirection(config.direction === 'forward' ? 'reverse' : 'forward')
                    }
                    className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-xs font-semibold bg-white/8 hover:bg-white/14 active:bg-white/20 border border-white/12 rounded text-white text-left truncate cursor-pointer"
                  >
                    {config.direction === 'forward'
                      ? `→ ${route.stations[route.stations.length - 1].shortName}`
                      : `→ ${route.stations[0].shortName}`}
                  </button>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                    <CloudRain className="w-3 h-3 shrink-0" />
                    <span>Cuaca</span>
                  </div>
                  <select
                    value={config.weather}
                    onChange={(e) =>
                      onConfigChange({ ...config, weather: e.target.value as WeatherType })
                    }
                    className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-xs font-semibold bg-[#131b2b] border border-white/12 rounded text-white outline-none cursor-pointer"
                  >
                    {WEATHER_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {WEATHER_LABELS[w]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1">
                      <Sun className="w-3 h-3 shrink-0" />
                      Waktu
                    </span>
                    <span className="font-mono tabular-nums text-white">
                      {formatClock(config.timeHour)}
                    </span>
                  </div>
                  <div className="min-h-[44px] sm:min-h-[38px] flex items-center">
                    <input
                      type="range"
                      min={0}
                      max={23.75}
                      step={0.25}
                      value={config.timeHour}
                      onChange={(e) =>
                        onConfigChange({ ...config, timeHour: Number(e.target.value) })
                      }
                      aria-label="Atur jam simulasi"
                      className="sim-slider w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Active Selection Metadata */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
                <span className="font-semibold text-white">{mode.name}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>Mulai: {route.stations[config.startStationIndex]?.name}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>{train.powerSystem}</span>
              </div>

              {/* Primary CTA Row */}
              <div className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  onClick={onStart}
                  className="flex items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 text-sm font-bold text-white bg-red-600 hover:bg-red-500 active:bg-red-700 rounded-md transition-colors cursor-pointer min-h-[48px] w-full min-[380px]:w-auto"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>Mulai Bermain</span>
                </button>
                <button
                  onClick={() => setTab('mode')}
                  className="flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 active:bg-white/20 border border-white/12 rounded-md transition-colors cursor-pointer min-h-[48px] w-full min-[380px]:w-auto"
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>Pilih Mode (9)</span>
                </button>
              </div>
            </>
          )}

          {tab === 'rute' && (
            <div className="w-full min-w-0 bg-[#0d131f]/94 border border-white/10 rounded-md p-4 sm:p-5 space-y-4 lg:max-h-[70vh] lg:overflow-y-auto scroll-touch">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-white">{route.name}</h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{route.description}</p>
                {route.disclaimer && (
                  <p className="text-[11px] text-amber-300 mt-2 bg-amber-500/10 border border-amber-500/25 rounded px-3 py-2 leading-snug">
                    {route.disclaimer}
                  </p>
                )}
              </div>

              {/* Quick route switcher inside Rute tab for mobile convenience */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {ROUTE_LIST.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => handleSelectRoute(r.id)}
                    className={`min-h-[44px] px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                      config.routeId === r.id
                        ? 'bg-red-600/24 border-red-500 text-white'
                        : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{r.shortName}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {r.stations.length} stasiun · {r.operator}
                    </div>
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">Pilih Stasiun Awal:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {route.stations.map((st, idx) => (
                    <button
                      key={st.id}
                      onClick={() => onConfigChange({ ...config, startStationIndex: idx })}
                      className={`w-full min-w-0 min-h-[46px] flex items-center justify-between gap-2 px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                        config.startStationIndex === idx
                          ? 'bg-red-600/25 border-red-500 text-white'
                          : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {idx + 1}. {st.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {st.isExpansion
                            ? 'Ekspansi Masa Depan'
                            : `${st.realKm.toFixed(1)} km · Batas ${st.segmentSpeedLimit} km/j`}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {st.code}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-white/10">
                <button
                  onClick={onStart}
                  className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-red-600 hover:bg-red-500 active:bg-red-700 rounded-md cursor-pointer"
                >
                  Berangkat dari {route.stations[config.startStationIndex]?.shortName}
                </button>
              </div>
            </div>
          )}

          {tab === 'mode' && (
            <div className="w-full min-w-0 bg-[#0d131f]/94 border border-white/10 rounded-md p-4 sm:p-5 space-y-3.5 lg:max-h-[72vh] lg:overflow-y-auto scroll-touch">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">Pilih Mode Permainan</h2>
                <p className="text-xs text-slate-400">
                  9 skenario simulasi — termasuk Penumpang, Tantangan Easy–Expert, Karier 6 Tahap &amp; Pelatihan.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GAME_MODE_LIST.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => handleSelectMode(m.id)}
                    className={`w-full min-w-0 min-h-[56px] p-3 rounded-md border text-left transition-colors cursor-pointer ${
                      config.modeId === m.id
                        ? 'bg-red-600/22 border-red-500 text-white'
                        : 'bg-white/4 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.name}</div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-snug">{m.shortDesc}</p>
                  </button>
                ))}
              </div>

              {/* Sub-Options: Challenge Difficulty Selector */}
              {config.modeId === 'challenge' && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Target className="w-4 h-4 shrink-0" />
                    <span>Pilih Tingkat Kesulitan Mode Tantangan</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {CHALLENGE_DIFFICULTY_LIST.map((d) => {
                      const activeDiff = (config.challengeDifficulty ?? 'normal') === d.id;
                      const best = progress.challengeBestByDifficulty[d.id] || 0;
                      return (
                        <button
                          key={d.id}
                          onClick={() =>
                            onConfigChange({ ...config, challengeDifficulty: d.id as ChallengeDifficulty })
                          }
                          className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                            activeDiff
                              ? 'bg-amber-600/25 border-amber-400 text-white'
                              : 'bg-white/4 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{d.label}</div>
                          <div className="text-[10px] font-mono text-amber-300 tabular-nums mt-0.5">
                            Rekor: {best}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug bg-white/4 border border-white/8 rounded px-3 py-2">
                    {
                      CHALLENGE_DIFFICULTY_LIST.find(
                        (d) => d.id === (config.challengeDifficulty ?? 'normal'),
                      )?.desc
                    }
                  </p>
                </div>
              )}

              {/* Sub-Options: Career 6-Stage Tutorial & Missions */}
              {config.modeId === 'career' && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <Trophy className="w-4 h-4 shrink-0" />
                      <span>Pilih Misi Karier &amp; Tutorial 6 Tahap</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-300">
                      Level {progress.driverLevel} · {progress.xp} XP
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {CAREER_MISSIONS.map((cm) => {
                      const unlocked =
                        progress.driverLevel >= cm.requiredLevel ||
                        progress.unlockedCareerMissions.includes(cm.id);
                      const activeM = (config.careerMissionId ?? 'tutorial_6_tahap') === cm.id;
                      return (
                        <button
                          key={cm.id}
                          disabled={!unlocked}
                          onClick={() => onConfigChange({ ...config, careerMissionId: cm.id })}
                          className={`w-full p-2.5 rounded border text-left transition-colors ${
                            !unlocked
                              ? 'bg-white/2 border-white/6 text-slate-500 cursor-not-allowed'
                              : activeM
                                ? 'bg-emerald-600/22 border-emerald-400 text-white cursor-pointer'
                                : 'bg-white/4 border-white/10 text-slate-300 hover:border-white/25 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold flex items-center gap-1.5">
                              {!unlocked && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-500" />}
                              <span>{cm.title}</span>
                            </span>
                            <span className="text-[10px] font-mono text-amber-300 shrink-0">
                              {unlocked ? `+${cm.xpReward} XP` : `Buka di Lv.${cm.requiredLevel}`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {cm.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sub-Options: Practical Training Modules */}
              {config.modeId === 'training' && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                    <GraduationCap className="w-4 h-4 shrink-0" />
                    <span>Pilih Modul Pelatihan Masinis (6 Modul Praktis)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {TRAINING_MODULES.map((tm) => {
                      const activeMod = (config.trainingModuleId ?? 'accel_brake') === tm.id;
                      const bestPct = progress.trainingBestByModule[tm.id];
                      return (
                        <button
                          key={tm.id}
                          onClick={() =>
                            onConfigChange({ ...config, trainingModuleId: tm.id as TrainingModuleId })
                          }
                          className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                            activeMod
                              ? 'bg-sky-600/24 border-sky-400 text-white'
                              : 'bg-white/4 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold truncate">{tm.title}</span>
                            {typeof bestPct === 'number' && (
                              <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                                {bestPct}%
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                            {tm.shortDesc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-white/10">
                <button
                  onClick={onStart}
                  className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-red-600 hover:bg-red-500 active:bg-red-700 rounded-md cursor-pointer"
                >
                  Mulai {mode.name}
                </button>
              </div>
            </div>
          )}

          {tab === 'karier' && (
            <div className="w-full min-w-0 bg-[#0d131f]/94 border border-white/10 rounded-md p-4 sm:p-5 space-y-4 lg:max-h-[70vh] lg:overflow-y-auto scroll-touch">
              <div className="flex items-center gap-3">
                <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-white truncate">
                      {progress.careerRank}
                    </h2>
                    <span className="font-mono text-xs font-bold text-emerald-400 shrink-0">
                      Lv.{progress.driverLevel} · {progress.xp} XP
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 tabular-nums">
                    {progress.completedTrips} perjalanan · {progress.totalKm.toFixed(1)} km ditempuh · Tutorial {progress.completedTutorialStages}/6
                  </div>
                </div>
              </div>

              {/* Challenge Difficulty Highscores */}
              <div className="space-y-1.5 border-t border-white/10 pt-3">
                <div className="text-xs font-semibold text-slate-400">
                  Rekor Terbaik Mode Tantangan
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[11px] tabular-nums">
                  {CHALLENGE_DIFFICULTY_LIST.map((d) => (
                    <div
                      key={d.id}
                      className="bg-white/4 border border-white/8 rounded py-1.5 px-1"
                    >
                      <div className="text-[10px] text-slate-400">{d.label}</div>
                      <div className="font-bold text-amber-300">
                        {progress.challengeBestByDifficulty[d.id] || 0}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {progress.unlockedBadges.length > 0 && (
                <div className="space-y-1.5 border-t border-white/10 pt-3">
                  <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Lencana Tercapai</span>
                  </div>
                  <div className="text-xs text-amber-300 leading-relaxed">
                    {progress.unlockedBadges.join(' · ')}
                  </div>
                </div>
              )}

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="text-xs font-semibold text-slate-400">
                  Riwayat Perjalanan Terbaru
                </div>
                {progress.recentTrips.length === 0 ? (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Belum ada perjalanan selesai. Mulai dinas pertama Anda untuk mencatat skor dan naik pangkat.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {progress.recentTrips.slice(0, 6).map((trip, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-3 text-xs py-2 border-b border-white/5 tabular-nums"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{trip.routeName}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {trip.modeName} · {trip.stops} stasiun · {trip.date}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-amber-400">{trip.grade}</div>
                          <div className="font-mono text-[11px] text-slate-300">
                            {trip.score} poin
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Mobile App-Style Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden pointer-events-auto fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 bg-[#090d14]/96 border-t border-white/12 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
      >
        {MOBILE_NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-1 transition-colors cursor-pointer ${
                active ? 'text-red-400' : 'text-slate-400 active:text-white'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/4 right-1/4 h-[2px] bg-red-500 rounded-b"
                />
              )}
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[11px] font-semibold leading-none truncate max-w-full">
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Desktop & Tablet Quiet Footer (hidden on phones to prevent crowding bottom nav) */}
      <footer className="hidden md:flex pointer-events-auto shrink-0 px-6 lg:px-10 py-2.5 items-center justify-between gap-4 text-[11px] text-slate-400 border-t border-white/5 bg-[#090d14]/70">
        <span className="truncate">
          Kontrol PC: W/S Tuas · Space Rem Darurat · O Pintu · K Klakson · C Kamera · H Sembunyikan HUD
        </span>
        <span className="hidden lg:inline shrink-0">
          Tersedia juga kontrol sentuh penuh untuk layar Android
        </span>
      </footer>
    </div>
  );
}
