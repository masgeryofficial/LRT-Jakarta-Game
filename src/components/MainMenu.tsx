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
  CheckCircle2,
  GraduationCap,
  Target,
  WifiOff,
  Sparkles,
  CalendarClock,
  Layers,
  Award,
  Sliders,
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
  ACHIEVEMENTS,
  CAREER_MISSIONS,
  CHALLENGE_DIFFICULTY_LIST,
  GAME_MODES,
  GAME_MODE_LIST,
  TRAINING_MODULES,
} from '../game/data/modes';
import { VISUAL_ASSETS, getStationPhoto, getTrainPhoto } from '../game/data/visuals';
import { UI_COPY } from '../game/data/i18n';
import { APP_VERSION } from '../version';
import { useOnlineStatus, usePwaInstall } from '../pwa/usePwaInstall';

interface MainMenuProps {
  config: SessionConfig;
  progress: SaveProgress;
  onConfigChange: (next: SessionConfig) => void;
  onStart: () => void;
  onOpenSettings: () => void;
  onOpenInfo: () => void;
  onOpenWhatsNew: () => void;
}

type MenuTab = 'beranda' | 'rute' | 'mode' | 'karier';

const WEATHER_OPTIONS: WeatherType[] = ['cerah', 'berawan', 'mendung', 'hujan', 'kabut'];

export function MainMenu({
  config,
  progress,
  onConfigChange,
  onStart,
  onOpenSettings,
  onOpenInfo,
  onOpenWhatsNew,
}: MainMenuProps) {
  const [tab, setTab] = useState<MenuTab>('beranda');
  const [stationPickTarget, setStationPickTarget] = useState<'start' | 'end'>('start');
  const { isInstallable, isInstalled, install } = usePwaInstall();
  const isOnline = useOnlineStatus();

  const lang = progress.controls.language || 'id';
  const copy = UI_COPY[lang];

  const route = ROUTES[config.routeId];
  const train = TRAIN_SPECS[config.trainId];
  const mode = GAME_MODES[config.modeId];

  const maxIdx = route.stations.length - 1;
  const startIdx = Math.max(0, Math.min(maxIdx, config.startStationIndex));
  const rawEndIdx =
    typeof config.endStationIndex === 'number'
      ? Math.max(0, Math.min(maxIdx, config.endStationIndex))
      : config.direction === 'forward'
        ? maxIdx
        : 0;
  const endIdx =
    rawEndIdx === startIdx
      ? startIdx < maxIdx
        ? maxIdx
        : 0
      : rawEndIdx;

  const startStation = route.stations[startIdx] ?? route.stations[0];
  const endStation = route.stations[endIdx] ?? route.stations[maxIdx];
  const selectedStationsSpan = Math.abs(endIdx - startIdx) + 1;
  const selectedDistanceKm = Math.abs(endStation.realKm - startStation.realKm);

  const handleSelectRoute = (routeId: RouteId) => {
    const targetRoute = ROUTES[routeId];
    onConfigChange({
      ...config,
      routeId,
      trainId: targetRoute.defaultTrain,
      startStationIndex: 0,
      endStationIndex: targetRoute.stations.length - 1,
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
    onConfigChange({
      ...config,
      direction: dir,
      startStationIndex: dir === 'forward' ? 0 : maxIdx,
      endStationIndex: dir === 'forward' ? maxIdx : 0,
    });
  };

  const handlePickStation = (idx: number) => {
    if (stationPickTarget === 'start') {
      let nextEnd = endIdx;
      if (idx === nextEnd) {
        nextEnd = idx < maxIdx ? maxIdx : 0;
      }
      const nextDir: RouteDirection = nextEnd >= idx ? 'forward' : 'reverse';
      onConfigChange({
        ...config,
        startStationIndex: idx,
        endStationIndex: nextEnd,
        direction: nextDir,
      });
    } else {
      let nextStart = startIdx;
      if (idx === nextStart) {
        nextStart = idx > 0 ? 0 : maxIdx;
      }
      const nextDir: RouteDirection = idx >= nextStart ? 'forward' : 'reverse';
      onConfigChange({
        ...config,
        startStationIndex: nextStart,
        endStationIndex: idx,
        direction: nextDir,
      });
    }
  };

  const handleSwapEndpoints = () => {
    const nextDir: RouteDirection = startIdx >= endIdx ? 'forward' : 'reverse';
    onConfigChange({
      ...config,
      startStationIndex: endIdx,
      endStationIndex: startIdx,
      direction: nextDir,
    });
  };

  const levelXpFloor = (progress.driverLevel - 1) * 250;
  const levelProgressPct = Math.min(
    100,
    Math.max(4, Math.round(((progress.xp - levelXpFloor) / 250) * 100)),
  );
  const punctualityPct =
    progress.completedTrips > 0
      ? Math.round((progress.onTimeTrips / progress.completedTrips) * 100)
      : 100;

  return (
    <div className="fixed inset-0 z-20 flex flex-col w-full max-w-[100vw] h-[100dvh] overflow-hidden pointer-events-none">
      {/* Navy-Electric Blue Atmospheric Scrims over 3D Viewport */}
      <div
        className="fixed inset-0 -z-10 lg:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,13,28,0.90) 0%, rgba(11,23,48,0.74) 45%, rgba(6,13,28,0.92) 100%)',
        }}
      />
      <div
        className="fixed inset-0 -z-10 hidden lg:block"
        style={{
          background:
            'linear-gradient(96deg, rgba(6,13,28,0.94) 0%, rgba(11,23,48,0.82) 44%, rgba(6,13,28,0.24) 76%, rgba(6,13,28,0.12) 100%)',
        }}
      />

      {/* 3-Zone Desktop & Tablet Top Header */}
      <header className="pointer-events-auto shrink-0 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6 px-3.5 sm:px-5 lg:px-10 pt-safe pb-2.5 sm:py-3 landscape-short-compact border-b border-[#38bdf8]/15 bg-[#060d1c]/90 backdrop-blur-md">
        <div className="min-w-0 flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-[#2563eb] flex items-center justify-center shrink-0">
            <TrainFront className="w-4 h-4 text-white" />
          </span>
          <span className="text-sm sm:text-[15px] lg:text-base font-extrabold tracking-tight text-white truncate">
            LRT Jakarta &amp; Jabodebek
          </span>
        </div>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-xs lg:text-sm font-semibold shrink-0"
        >
          {(
            [
              ['beranda', copy.nav.beranda],
              ['rute', copy.nav.rute],
              ['mode', copy.nav.mode],
              ['karier', copy.nav.karier],
            ] as Array<[MenuTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                tab === id
                  ? 'text-white border-[#38bdf8]'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Action Cluster */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isInstallable && !isInstalled && (
            <button
              onClick={install}
              title="Pasang Aplikasi PWA Mode Standalone"
              className="hidden sm:flex items-center justify-center gap-1.5 px-3 min-h-[38px] text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Pasang App</span>
            </button>
          )}
          <button
            onClick={onOpenWhatsNew}
            aria-label="Pembaruan versi 1.1.4"
            className="shrink-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[44px] md:min-h-[38px] text-xs font-mono font-bold text-[#38bdf8] bg-[#2563eb]/20 hover:bg-[#2563eb]/35 border border-[#38bdf8]/35 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.nav.update}</span>
          </button>
          <button
            onClick={onOpenInfo}
            aria-label="Info Aplikasi"
            className="shrink-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-0 text-xs font-semibold text-slate-200 bg-white/6 hover:bg-white/12 border border-white/12 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Info className="w-4 h-4 shrink-0 text-[#38bdf8]" />
            <span className="hidden min-[440px]:inline">{copy.nav.info}</span>
          </button>
          <button
            onClick={onOpenSettings}
            aria-label="Pengaturan"
            className="hidden md:flex shrink-0 items-center justify-center gap-1.5 px-3 min-h-[38px] text-xs font-semibold text-slate-200 bg-white/6 hover:bg-white/12 border border-white/12 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>{copy.nav.pengaturan}</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-touch px-3.5 sm:px-6 lg:px-10 py-4 md:py-5 pb-[calc(82px+env(safe-area-inset-bottom))] md:pb-6 flex items-start lg:items-center">
        <div
          key={tab}
          className="view-enter pointer-events-auto w-full max-w-[680px] lg:max-w-[640px] min-w-0 mx-auto lg:mx-0 space-y-4"
        >
          {!isOnline && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-950/85 border border-amber-500/40 text-[11px] text-amber-200">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Mode Offline Aktif — Seluruh koridor, armada &amp; progres berjalan dari cache lokal.</span>
            </div>
          )}

          {/* ================= BERANDA ================= */}
          {tab === 'beranda' && (
            <div className="space-y-4">
              {/* Showcase Hero Card */}
              <div className="relative rounded-2xl overflow-hidden border border-[#38bdf8]/20 bg-[#0b1730]">
                <div className="relative h-32 sm:h-40 bg-[#060d1c]">
                  <img
                    src={VISUAL_ASSETS.heroSkyline}
                    alt="Panorama LRT Jakarta dan Jabodebek di jalur layang kota"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(6,13,28,0.25) 0%, rgba(11,23,48,0.85) 75%, rgba(11,23,48,1) 100%)',
                    }}
                  />
                </div>
                <div className="px-4 pb-4 -mt-10 relative space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#38bdf8] tracking-wide">
                    {copy.home.kicker}
                  </div>
                  <h1 className="text-[clamp(1.35rem,4.5vw,2.1rem)] font-extrabold tracking-tight text-white leading-[1.12] text-balance">
                    {copy.home.title}
                  </h1>
                  <p className="text-xs text-slate-300 leading-relaxed">{copy.home.subtitle}</p>
                </div>
              </div>

              {/* Quick Navigation Cards (Rute, Mode, Karier, Pengaturan) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  onClick={() => setTab('rute')}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#0b1730]/90 hover:bg-[#0f2144] border border-white/10 hover:border-[#38bdf8]/40 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {copy.home.quickNavRoutes}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">3 koridor aktif</div>
                  </div>
                </button>
                <button
                  onClick={() => setTab('mode')}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#0b1730]/90 hover:bg-[#0f2144] border border-white/10 hover:border-[#38bdf8]/40 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <Compass className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {copy.home.quickNavModes}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">10 skenario aktif</div>
                  </div>
                </button>
                <button
                  onClick={() => setTab('karier')}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#0b1730]/90 hover:bg-[#0f2144] border border-white/10 hover:border-[#38bdf8]/40 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {copy.home.quickNavCareer}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      Lv.{progress.driverLevel} · {progress.xp} XP
                    </div>
                  </div>
                </button>
                <button
                  onClick={onOpenSettings}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#0b1730]/90 hover:bg-[#0f2144] border border-white/10 hover:border-[#38bdf8]/40 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <Sliders className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {copy.home.quickNavSettings}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">Grafik &amp; Offline</div>
                  </div>
                </button>
              </div>

              {/* Large Fleet Showcase Cards: Pilih Armada */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <TrainFront className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>{copy.home.selectFleet}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {TRAIN_LIST.map((t) => {
                    const active = config.trainId === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => handleSelectTrain(t.id)}
                        className={`group rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0f2144] border-[#38bdf8] ring-1 ring-[#38bdf8]/40'
                            : 'bg-[#0b1730]/92 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="relative h-28 bg-[#060d1c] overflow-hidden">
                          <img
                            src={getTrainPhoto(t.id)}
                            alt={t.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div
                            className="absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(6,13,28,0.10) 0%, rgba(11,23,48,0.85) 100%)',
                            }}
                          />
                          <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-slate-200">
                              {t.carCount} Gerbong · {t.maxSpeedKmh} km/j
                            </span>
                            {active && (
                              <CheckCircle2 className="w-4 h-4 text-[#38bdf8] shrink-0" />
                            )}
                          </div>
                        </div>
                        <div className="p-3 space-y-1">
                          <div className="text-xs sm:text-[13px] font-bold text-white truncate">
                            {t.name}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {t.operator} · {t.capacityNormal} pnp
                          </div>
                          <div className="text-[10px] text-[#38bdf8] truncate">
                            {t.automationLabel}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Corridor Selector Row */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>{copy.home.selectRoute}</span>
                  </span>
                  <button
                    onClick={() => setTab('rute')}
                    className="text-[11px] font-semibold text-[#38bdf8] hover:underline cursor-pointer"
                  >
                    Atur Stasiun →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {ROUTE_LIST.map((r) => {
                    const active = config.routeId === r.id;
                    return (
                      <button
                        key={r.id}
                        onClick={() => handleSelectRoute(r.id)}
                        className={`min-h-[56px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0f2144] border-[#38bdf8] text-white'
                            : 'bg-[#0b1730]/90 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: r.accentHex }}
                          />
                          <span className="text-xs font-bold truncate">{r.shortName}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 truncate">
                          {r.stations.length} stasiun · {r.stations[r.stations.length - 1].realKm.toFixed(1)} km
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Trip Settings: Direction, Weather, Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0b1730]/92 border border-white/12 rounded-xl p-3.5">
                <div className="space-y-1.5 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                    <ArrowLeftRight className="w-3 h-3 shrink-0" />
                    <span>{copy.home.direction}</span>
                  </div>
                  <button
                    onClick={() =>
                      handleSelectDirection(config.direction === 'forward' ? 'reverse' : 'forward')
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold bg-white/6 hover:bg-white/12 border border-white/12 rounded-lg text-white text-left truncate cursor-pointer"
                  >
                    {startStation.shortName} → {endStation.shortName}
                  </button>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                    <CloudRain className="w-3 h-3 shrink-0" />
                    <span>{copy.home.weather}</span>
                  </div>
                  <select
                    value={config.weather}
                    onChange={(e) =>
                      onConfigChange({ ...config, weather: e.target.value as WeatherType })
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold bg-[#060d1c] border border-white/14 rounded-lg text-white outline-none cursor-pointer"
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
                      {copy.home.time}
                    </span>
                    <span className="font-mono tabular-nums text-[#38bdf8] font-bold">
                      {formatClock(config.timeHour)}
                    </span>
                  </div>
                  <div className="min-h-[42px] flex items-center">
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

              {/* Active Summary Plain Text */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
                <span className="font-semibold text-white">{mode.name}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>{startStation.shortName} → {endStation.shortName}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>{train.powerSystem}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="font-mono text-[#38bdf8]">v{APP_VERSION}</span>
              </div>

              {/* Primary CTA Row */}
              <div className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center gap-2.5 pt-0.5">
                <button
                  onClick={onStart}
                  className="flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] active:bg-[#1e40af] rounded-xl transition-colors cursor-pointer min-h-[48px] w-full min-[380px]:w-auto"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>{copy.home.startJourney}</span>
                </button>
                <button
                  onClick={() => setTab('mode')}
                  className="flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-100 bg-white/8 hover:bg-white/14 border border-white/14 rounded-xl transition-colors cursor-pointer min-h-[48px] w-full min-[380px]:w-auto"
                >
                  <Compass className="w-4 h-4 shrink-0 text-[#38bdf8]" />
                  <span>{copy.home.chooseMode} ({GAME_MODE_LIST.length})</span>
                </button>
                <button
                  onClick={onOpenWhatsNew}
                  className="flex items-center justify-center gap-2 px-4 py-3.5 text-xs font-semibold text-[#38bdf8] bg-[#0b1730] hover:bg-[#0f2144] border border-[#38bdf8]/35 rounded-xl transition-colors cursor-pointer min-h-[48px] w-full min-[380px]:w-auto"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{copy.home.whatsNew}</span>
                </button>
              </div>
            </div>
          )}

          {/* ================= RUTE ================= */}
          {tab === 'rute' && (
            <div className="w-full min-w-0 bg-[#0b1730]/95 border border-white/12 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#38bdf8] uppercase tracking-wide">
                  {copy.routes.title}
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white">{route.name}</h2>
                <p className="text-xs text-slate-300 leading-relaxed">{route.description}</p>
                <div className="text-[11px] text-[#38bdf8] font-medium pt-0.5">
                  {route.structureSummary}
                </div>
                {route.disclaimer && (
                  <p className="text-[11px] text-amber-300 mt-2 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 leading-snug">
                    {route.disclaimer}
                  </p>
                )}
              </div>

              {/* Corridor Switcher */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {ROUTE_LIST.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => handleSelectRoute(r.id)}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      config.routeId === r.id
                        ? 'bg-[#0f2144] border-[#38bdf8] text-white'
                        : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: r.accentHex }}
                      />
                      <span className="text-xs font-bold truncate">{r.shortName}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {r.stations.length} stasiun · {r.operator}
                    </div>
                  </button>
                ))}
              </div>

              {/* Interactive Route Diagram & Departure/Destination Summary */}
              <div className="bg-[#060d1c] border border-white/10 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-400">{copy.routes.departure}: </span>
                    <strong className="text-white">{startStation.name}</strong>
                    <span className="text-slate-500 mx-1.5">→</span>
                    <span className="text-slate-400">{copy.routes.destination}: </span>
                    <strong className="text-[#38bdf8]">{endStation.name}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleSwapEndpoints}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Tukar Arah</span>
                  </button>
                </div>

                {/* Horizontal Visual Rail Line */}
                <div className="overflow-x-auto pb-1">
                  <div className="min-w-[420px] flex items-center justify-between gap-1 px-2 py-2 relative">
                    <div
                      className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-1 rounded-full opacity-40"
                      style={{ backgroundColor: route.accentHex }}
                    />
                    {route.stations.map((st, idx) => {
                      const isStart = idx === startIdx;
                      const isEnd = idx === endIdx;
                      const minS = Math.min(startIdx, endIdx);
                      const maxS = Math.max(startIdx, endIdx);
                      const inRange = idx >= minS && idx <= maxS;
                      return (
                        <button
                          key={st.id}
                          onClick={() => handlePickStation(idx)}
                          title={st.name}
                          className="relative z-10 flex flex-col items-center gap-1 group cursor-pointer"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full border-2 transition-transform group-hover:scale-125 ${
                              isStart
                                ? 'bg-emerald-400 border-white scale-125'
                                : isEnd
                                  ? 'bg-[#38bdf8] border-white scale-125'
                                  : inRange
                                    ? 'bg-white border-[#060d1c]'
                                    : 'bg-[#0b1730] border-slate-500'
                            }`}
                          />
                          <span className="text-[9px] font-mono text-slate-400">{st.code}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 border-t border-white/8 pt-2">
                  <span>
                    {copy.routes.stationsCount}:{' '}
                    <strong className="text-white">{selectedStationsSpan} stasiun</strong> ·{' '}
                    {copy.routes.distance}:{' '}
                    <strong className="text-white">{selectedDistanceKm.toFixed(1)} km</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setStationPickTarget('start')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        stationPickTarget === 'start'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white/6 text-slate-300'
                      }`}
                    >
                      Pilih Keberangkatan
                    </button>
                    <button
                      type="button"
                      onClick={() => setStationPickTarget('end')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        stationPickTarget === 'end'
                          ? 'bg-[#2563eb] text-white'
                          : 'bg-white/6 text-slate-300'
                      }`}
                    >
                      Pilih Tujuan
                    </button>
                  </div>
                </div>
              </div>

              {/* Station Photo Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:max-h-[34vh] lg:overflow-y-auto scroll-touch pr-0.5">
                {route.stations.map((st, idx) => {
                  const isStart = idx === startIdx;
                  const isEnd = idx === endIdx;
                  return (
                    <button
                      key={st.id}
                      onClick={() => handlePickStation(idx)}
                      className={`w-full min-w-0 flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        isStart
                          ? 'bg-emerald-600/20 border-emerald-400 text-white'
                          : isEnd
                            ? 'bg-[#2563eb]/25 border-[#38bdf8] text-white'
                            : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/8'
                      }`}
                    >
                      <div className="w-14 h-12 rounded-lg overflow-hidden bg-[#060d1c] shrink-0">
                        <img
                          src={getStationPhoto(st)}
                          alt={st.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold truncate">
                            {idx + 1}. {st.name}
                          </span>
                          <span className="font-mono text-[10px] text-[#38bdf8] shrink-0">
                            {st.code}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {st.realKm.toFixed(1)} km · Batas {st.segmentSpeedLimit} km/j ·{' '}
                          {st.structureType === 'transit_bawah_tanah'
                            ? copy.routes.subwayNote
                            : copy.routes.elevatedNote}
                        </div>
                        {(st.interchangeNote || isStart || isEnd) && (
                          <div className="text-[10px] text-slate-200 truncate mt-0.5">
                            {isStart
                              ? 'Stasiun Keberangkatan Terpilih'
                              : isEnd
                                ? 'Stasiun Tujuan Terpilih'
                                : st.interchangeNote}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-white/10">
                <button
                  onClick={onStart}
                  className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl cursor-pointer"
                >
                  {copy.routes.departBtn}: {startStation.shortName} → {endStation.shortName}
                </button>
              </div>
            </div>
          )}

          {/* ================= MODE ================= */}
          {tab === 'mode' && (
            <div className="w-full min-w-0 bg-[#0b1730]/95 border border-white/12 rounded-2xl p-4 sm:p-5 space-y-4 lg:max-h-[76vh] lg:overflow-y-auto scroll-touch">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">{copy.modes.title}</h2>
                <p className="text-xs text-slate-300">{copy.modes.subtitle}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GAME_MODE_LIST.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => handleSelectMode(m.id)}
                    className={`w-full min-w-0 min-h-[58px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      config.modeId === m.id
                        ? 'bg-[#0f2144] border-[#38bdf8] text-white'
                        : 'bg-white/4 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{m.name}</span>
                      {m.id === 'schedule' && (
                        <CalendarClock className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-snug">{m.shortDesc}</p>
                  </button>
                ))}
              </div>

              {/* Sub-Panel: Mode Jadwal Perjalanan */}
              {config.modeId === 'schedule' && (
                <div className="bg-[#060d1c] border border-[#38bdf8]/35 rounded-xl p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#38bdf8]">
                    <CalendarClock className="w-4 h-4 shrink-0" />
                    <span>Sistem Jadwal Perjalanan Aktif (Target Margin ±45 Detik)</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Setiap stasiun memiliki jam target kedatangan berdasarkan jarak dan jam keberangkatan. Pantau selisih jadwal secara langsung pada bilah misi HUD untuk meraih penghargaan <strong>Tepat Jadwal 100%</strong>.
                  </p>
                </div>
              )}

              {/* Sub-Panel: Challenge Difficulty */}
              {config.modeId === 'challenge' && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Target className="w-4 h-4 shrink-0" />
                    <span>{copy.modes.challengeSection}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {CHALLENGE_DIFFICULTY_LIST.map((d) => {
                      const activeDiff = (config.challengeDifficulty ?? 'normal') === d.id;
                      const best = progress.challengeBestByDifficulty[d.id] || 0;
                      return (
                        <button
                          key={d.id}
                          onClick={() =>
                            onConfigChange({
                              ...config,
                              challengeDifficulty: d.id as ChallengeDifficulty,
                            })
                          }
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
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
                  <p className="text-[11px] text-slate-300 leading-snug bg-white/4 border border-white/8 rounded-lg px-3 py-2">
                    {
                      CHALLENGE_DIFFICULTY_LIST.find(
                        (d) => d.id === (config.challengeDifficulty ?? 'normal'),
                      )?.desc
                    }
                  </p>
                </div>
              )}

              {/* Sub-Panel: All 6 Unlocked Career Missions */}
              {config.modeId === 'career' && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <Trophy className="w-4 h-4 shrink-0" />
                      <span>{copy.modes.careerSection}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#38bdf8]">
                      Lv.{progress.driverLevel} · {progress.xp} XP
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {CAREER_MISSIONS.map((cm) => {
                      const activeM = (config.careerMissionId ?? 'tutorial_6_tahap') === cm.id;
                      const doneBadge = progress.unlockedBadges.includes(cm.badgeReward);
                      return (
                        <button
                          key={cm.id}
                          onClick={() => onConfigChange({ ...config, careerMissionId: cm.id })}
                          className={`w-full p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            activeM
                              ? 'bg-[#0f2144] border-[#38bdf8] text-white'
                              : 'bg-white/4 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold flex items-center gap-1.5">
                              {doneBadge && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              )}
                              <span>{cm.title}</span>
                            </span>
                            <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                              +{cm.xpReward} XP · {cm.targetStops} stop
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

              {/* Sub-Panel: Practical Training Modules */}
              {config.modeId === 'training' && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#38bdf8]">
                    <GraduationCap className="w-4 h-4 shrink-0" />
                    <span>{copy.modes.trainingSection}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {TRAINING_MODULES.map((tm) => {
                      const activeMod = (config.trainingModuleId ?? 'accel_brake') === tm.id;
                      const bestPct = progress.trainingBestByModule[tm.id];
                      return (
                        <button
                          key={tm.id}
                          onClick={() =>
                            onConfigChange({
                              ...config,
                              trainingModuleId: tm.id as TrainingModuleId,
                            })
                          }
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                            activeMod
                              ? 'bg-[#0f2144] border-[#38bdf8] text-white'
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
                  className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl cursor-pointer"
                >
                  {copy.modes.startMode}: {mode.name}
                </button>
              </div>
            </div>
          )}

          {/* ================= KARIER ================= */}
          {tab === 'karier' && (
            <div className="w-full min-w-0 bg-[#0b1730]/95 border border-white/12 rounded-2xl p-4 sm:p-5 space-y-4 lg:max-h-[76vh] lg:overflow-y-auto scroll-touch">
              {/* Driver Profile & XP Progress */}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#060d1c] border border-[#38bdf8]/40 shrink-0">
                  <img
                    src={VISUAL_ASSETS.cabDriver}
                    alt="Profil Masinis LRT"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-white truncate">
                      {progress.careerRank}
                    </h2>
                    <span className="font-mono text-xs font-bold text-[#38bdf8] shrink-0">
                      Lv.{progress.driverLevel} · {progress.xp} XP
                    </span>
                  </div>
                  <div className="mt-1.5 w-full h-2 rounded-full bg-[#060d1c] overflow-hidden">
                    <div
                      className="h-full bg-[#2563eb] rounded-full transition-all"
                      style={{ width: `${levelProgressPct}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
                    {copy.career.progressLabel}: {levelProgressPct}% · Tutorial{' '}
                    {progress.completedTutorialStages}/6
                  </div>
                </div>
              </div>

              {/* 4-Column KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-400">{copy.career.trips}</div>
                  <div className="font-mono text-base font-extrabold text-white">
                    {progress.completedTrips}
                  </div>
                </div>
                <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-400">{copy.career.distance}</div>
                  <div className="font-mono text-base font-extrabold text-white">
                    {progress.totalKm.toFixed(1)} km
                  </div>
                </div>
                <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-400">{copy.career.punctuality}</div>
                  <div className="font-mono text-base font-extrabold text-[#38bdf8]">
                    {punctualityPct}%
                  </div>
                </div>
                <div className="bg-[#060d1c] border border-white/8 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-400">{copy.career.comfort}</div>
                  <div className="font-mono text-base font-extrabold text-emerald-400">
                    {progress.bestComfortAvg}%
                  </div>
                </div>
              </div>

              {/* Unlocked Career Missions Interactive List */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                  <span>{copy.career.missionsTitle}</span>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {CAREER_MISSIONS.length}/{CAREER_MISSIONS.length} Terbuka
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {CAREER_MISSIONS.map((cm) => {
                    const completed = progress.unlockedBadges.includes(cm.badgeReward);
                    return (
                      <button
                        key={cm.id}
                        onClick={() => {
                          onConfigChange({
                            ...config,
                            modeId: 'career',
                            careerMissionId: cm.id,
                            drivingMode: 'manual',
                          });
                          setTab('mode');
                        }}
                        className="p-2.5 rounded-xl bg-white/4 hover:bg-[#0f2144] border border-white/10 hover:border-[#38bdf8]/40 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <span className="truncate">{cm.title}</span>
                          <span
                            className={`text-[10px] font-mono shrink-0 ${
                              completed ? 'text-emerald-400' : 'text-[#38bdf8]'
                            }`}
                          >
                            {completed ? 'Selesai' : `+${cm.xpReward} XP`}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          Target {cm.targetStops} stasiun · Lencana: {cm.badgeReward}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Challenge & Schedule Highscores */}
              <div className="space-y-1.5 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span>{copy.career.challengeBest}</span>
                  <span className="font-mono text-[11px] text-[#38bdf8]">
                    Jadwal Terbaik: {progress.scheduleBestScore || 0}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[11px] tabular-nums">
                  {CHALLENGE_DIFFICULTY_LIST.map((d) => (
                    <div
                      key={d.id}
                      className="bg-[#060d1c] border border-white/8 rounded-lg py-1.5 px-1"
                    >
                      <div className="text-[10px] text-slate-400">{d.label}</div>
                      <div className="font-bold text-amber-300">
                        {progress.challengeBestByDifficulty[d.id] || 0}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Achievements Grid */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span>
                    {copy.career.achievementsTitle} ({progress.unlockedBadges.length}/
                    {ACHIEVEMENTS.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {ACHIEVEMENTS.map((ach) => {
                    const earned = progress.unlockedBadges.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`p-2 rounded-lg border text-[11px] ${
                          earned
                            ? 'bg-emerald-950/35 border-emerald-500/40 text-white'
                            : 'bg-[#060d1c]/70 border-white/8 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="truncate">{ach.title}</span>
                          {earned && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] opacity-80 truncate">{ach.desc}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Trips */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="text-xs font-semibold text-slate-300">{copy.career.recentTitle}</div>
                {progress.recentTrips.length === 0 ? (
                  <p className="text-xs text-slate-400 leading-relaxed">{copy.career.emptyTrips}</p>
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
                            {typeof trip.punctualityPercent === 'number'
                              ? ` · On-time ${trip.punctualityPercent}%`
                              : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-[#38bdf8]">{trip.grade}</div>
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

      {/* Mobile Bottom Navigation Bar (5 Tabs: Beranda · Rute · Mode · Karier · Atur) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden pointer-events-auto fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 bg-[#060d1c]/96 border-t border-[#38bdf8]/20 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur-md"
      >
        {(
          [
            ['beranda', copy.nav.beranda, Home],
            ['rute', copy.nav.rute, MapPin],
            ['mode', copy.nav.mode, Compass],
            ['karier', copy.nav.karier, Trophy],
          ] as Array<[MenuTab, string, typeof Home]>
        ).map(([id, label, Icon]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-1 transition-colors cursor-pointer ${
                active ? 'text-[#38bdf8]' : 'text-slate-400 active:text-white'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/4 right-1/4 h-[2.5px] bg-[#38bdf8] rounded-b"
                />
              )}
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[11px] font-semibold leading-none truncate max-w-full">
                {label}
              </span>
            </button>
          );
        })}
        <button
          onClick={onOpenSettings}
          className="relative flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-1 text-slate-400 active:text-white transition-colors cursor-pointer"
        >
          <Settings className="w-5 h-5 shrink-0" />
          <span className="text-[11px] font-semibold leading-none truncate max-w-full">
            {copy.nav.pengaturan}
          </span>
        </button>
      </nav>

      {/* Desktop Quiet Footer */}
      <footer className="hidden md:flex pointer-events-auto shrink-0 px-6 lg:px-10 py-2.5 items-center justify-between gap-4 text-[11px] text-slate-400 border-t border-white/8 bg-[#060d1c]/80">
        <span className="truncate">
          Kontrol PC: W/S Tuas · Space Rem Darurat · O Pintu · K Klakson · C Kamera · H Sembunyikan HUD
        </span>
        <span className="hidden lg:inline font-mono text-[#38bdf8] shrink-0">
          LRT Simulator v{APP_VERSION}
        </span>
      </footer>
    </div>
  );
}
