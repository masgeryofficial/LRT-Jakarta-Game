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
} from 'lucide-react';
import {
  GameModeId,
  RouteDirection,
  RouteId,
  SaveProgress,
  SessionConfig,
  TrainId,
  WEATHER_LABELS,
  WeatherType,
  formatClock,
} from '../game/types';
import { ROUTES, ROUTE_LIST, TRAIN_LIST, TRAIN_SPECS } from '../game/data/routes';
import { GAME_MODES, GAME_MODE_LIST } from '../game/data/modes';

interface MainMenuProps {
  config: SessionConfig;
  progress: SaveProgress;
  onConfigChange: (next: SessionConfig) => void;
  onStart: () => void;
  onOpenSettings: () => void;
}

type MenuTab = 'beranda' | 'rute' | 'mode' | 'karier';

const WEATHER_OPTIONS: WeatherType[] = ['cerah', 'berawan', 'mendung', 'hujan', 'kabut'];

export function MainMenu({
  config,
  progress,
  onConfigChange,
  onStart,
  onOpenSettings,
}: MainMenuProps) {
  const [tab, setTab] = useState<MenuTab>('beranda');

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
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Measured scrim keeping right half open so live 3D Jakarta train & skyline shine */}
      <div
        className="fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(95deg, rgba(8,12,20,0.92) 0%, rgba(8,12,20,0.78) 40%, rgba(8,12,20,0.22) 72%, rgba(8,12,20,0.12) 100%)',
        }}
      />

      {/* Top Navigation Contract: 3 zones */}
      <header className="pointer-events-auto flex items-center justify-between gap-6 px-6 md:px-10 py-4 border-b border-white/10 bg-[#090d14]/75">
        <div className="text-base md:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
          LRT Jakarta &amp; Jabodebek 4D
        </div>

        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium">
          {(
            [
              ['beranda', 'Beranda'],
              ['rute', 'Rute & Stasiun'],
              ['mode', 'Mode Permainan'],
              ['karier', 'Karier'],
            ] as Array<[MenuTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                tab === id
                  ? 'text-white border-red-500'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-white/8 hover:bg-white/15 border border-white/12 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings className="w-4 h-4" />
          <span>Pengaturan</span>
        </button>
      </header>

      {/* Mobile Tab Bar */}
      <div className="sm:hidden pointer-events-auto flex items-center gap-1 px-4 py-2 bg-[#090d14]/85 border-b border-white/10 overflow-x-auto">
        {(
          [
            ['beranda', 'Beranda'],
            ['rute', 'Rute'],
            ['mode', 'Mode'],
            ['karier', 'Karier'],
          ] as Array<[MenuTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 ${
              tab === id ? 'bg-red-600 text-white' : 'text-slate-300 bg-white/5'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Content Panel (Left Aligned, leaves right viewport clear) */}
      <main className="flex-1 flex items-center px-5 md:px-10 py-4 overflow-y-auto">
        <div className="pointer-events-auto w-full max-w-[600px] space-y-5">
          {tab === 'beranda' && (
            <>
              <div className="space-y-2">
                <p className="text-xs font-medium text-red-400 tracking-wide">
                  Simulasi Perkeretaapian Layang Indonesia
                </p>
                <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.08] text-balance">
                  Simulator LRT Jakarta &amp; Jabodebek
                </h1>
                <p className="text-sm text-slate-300 max-w-lg leading-relaxed">
                  Kemudikan rangkaian PT INKA 6 gerbong maupun Hyundai Rotem melintasi 24 stasiun layang, lalu lintas ibu kota otomatis, cuaca dinamis, dan kabin masinis interaktif.
                </p>
              </div>

              {/* Compact Selector Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Train Selector */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                    <TrainFront className="w-3.5 h-3.5" />
                    <span>Pilih Armada</span>
                  </div>
                  <div className="space-y-1.5">
                    {TRAIN_LIST.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => handleSelectTrain(t.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-md border transition-colors cursor-pointer ${
                          config.trainId === t.id
                            ? 'bg-red-600/22 border-red-500/80 text-white'
                            : 'bg-[#0e1420]/85 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-bold">{t.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {t.carCount} gerbong · {t.automationLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Route Selector */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Pilih Rute</span>
                  </div>
                  <div className="space-y-1.5">
                    {ROUTE_LIST.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => handleSelectRoute(r.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-md border transition-colors cursor-pointer ${
                          config.routeId === r.id
                            ? 'bg-red-600/22 border-red-500/80 text-white'
                            : 'bg-[#0e1420]/85 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-bold">{r.shortName}</div>
                        <div className="text-[11px] text-slate-400">
                          {r.stations.length} stasiun · {r.operator}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick Trip Settings: Direction, Weather, Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0e1420]/85 border border-white/10 rounded-md p-3.5">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>Arah Perjalanan</span>
                  </div>
                  <button
                    onClick={() => handleSelectDirection(config.direction === 'forward' ? 'reverse' : 'forward')}
                    className="w-full px-2.5 py-2 text-xs font-semibold bg-white/8 hover:bg-white/14 border border-white/12 rounded text-white text-left truncate cursor-pointer"
                  >
                    {config.direction === 'forward'
                      ? `→ ${route.stations[route.stations.length - 1].shortName}`
                      : `→ ${route.stations[0].shortName}`}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                    <CloudRain className="w-3 h-3" />
                    <span>Cuaca</span>
                  </div>
                  <select
                    value={config.weather}
                    onChange={(e) => onConfigChange({ ...config, weather: e.target.value as WeatherType })}
                    className="w-full px-2.5 py-2 text-xs font-semibold bg-[#131b2b] border border-white/12 rounded text-white outline-none cursor-pointer"
                  >
                    {WEATHER_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {WEATHER_LABELS[w]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Sun className="w-3 h-3" />
                      Waktu
                    </span>
                    <span className="font-mono tabular-nums text-white">{formatClock(config.timeHour)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23.75}
                    step={0.25}
                    value={config.timeHour}
                    onChange={(e) => onConfigChange({ ...config, timeHour: Number(e.target.value) })}
                    className="sim-slider w-full mt-2"
                  />
                </div>
              </div>

              {/* Active Selection Metadata (Unboxed typography per zero-pill discipline) */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="font-semibold text-white">{mode.name}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Mulai: {route.stations[config.startStationIndex]?.name}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{train.powerSystem}</span>
              </div>

              {/* Primary CTA */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={onStart}
                  className="flex items-center gap-2.5 px-7 py-3.5 text-sm font-bold text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer min-h-[46px]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Mulai Bermain</span>
                </button>
                <button
                  onClick={() => setTab('mode')}
                  className="flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-200 bg-white/8 hover:bg-white/14 border border-white/12 rounded-md transition-colors cursor-pointer min-h-[46px]"
                >
                  <Compass className="w-4 h-4" />
                  <span>Pilih Mode (9)</span>
                </button>
              </div>
            </>
          )}

          {tab === 'rute' && (
            <div className="bg-[#0d131f]/92 border border-white/10 rounded-md p-5 space-y-4 max-h-[68vh] overflow-y-auto">
              <div>
                <h2 className="text-lg font-bold text-white">{route.name}</h2>
                <p className="text-xs text-slate-400 mt-0.5">{route.description}</p>
                {route.disclaimer && (
                  <p className="text-[11px] text-amber-300 mt-2 bg-amber-500/10 border border-amber-500/25 rounded px-3 py-2">
                    {route.disclaimer}
                  </p>
                )}
              </div>

              <div className="text-xs font-semibold text-slate-400">Pilih Stasiun Awal:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {route.stations.map((st, idx) => (
                  <button
                    key={st.id}
                    onClick={() => onConfigChange({ ...config, startStationIndex: idx })}
                    className={`flex items-center justify-between px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                      config.startStationIndex === idx
                        ? 'bg-red-600/25 border-red-500 text-white'
                        : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold">
                        {idx + 1}. {st.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {st.isExpansion ? 'Ekspansi Masa Depan' : `${st.realKm.toFixed(1)} km · Batas ${st.segmentSpeedLimit} km/j`}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">{st.code}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
                <button
                  onClick={onStart}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
                >
                  Berangkat dari {route.stations[config.startStationIndex]?.shortName}
                </button>
              </div>
            </div>
          )}

          {tab === 'mode' && (
            <div className="bg-[#0d131f]/92 border border-white/10 rounded-md p-5 space-y-3 max-h-[68vh] overflow-y-auto">
              <div>
                <h2 className="text-lg font-bold text-white">Pilih Mode Permainan</h2>
                <p className="text-xs text-slate-400">9 skenario simulasi yang siap langsung dimainkan.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GAME_MODE_LIST.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => handleSelectMode(m.id)}
                    className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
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
              <div className="flex justify-end pt-2 border-t border-white/10">
                <button
                  onClick={onStart}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
                >
                  Mulai {mode.name}
                </button>
              </div>
            </div>
          )}

          {tab === 'karier' && (
            <div className="bg-[#0d131f]/92 border border-white/10 rounded-md p-5 space-y-4 max-h-[68vh] overflow-y-auto">
              <div className="flex items-center gap-3">
                <Trophy className="w-6 h-6 text-amber-400" />
                <div>
                  <h2 className="text-lg font-bold text-white">{progress.careerRank}</h2>
                  <div className="text-xs text-slate-400 tabular-nums">
                    {progress.completedTrips} perjalanan · {progress.totalKm.toFixed(1)} km ditempuh
                  </div>
                </div>
              </div>

              {progress.unlockedBadges.length > 0 && (
                <div className="space-y-1.5 border-t border-white/10 pt-3">
                  <div className="text-xs font-semibold text-slate-400">Lencana Tercapai</div>
                  <div className="text-xs text-amber-300">
                    {progress.unlockedBadges.join(' · ')}
                  </div>
                </div>
              )}

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="text-xs font-semibold text-slate-400">Riwayat Perjalanan Terbaru</div>
                {progress.recentTrips.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada perjalanan selesai. Mulai dinas pertama Anda untuk mencatat skor dan naik pangkat.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {progress.recentTrips.slice(0, 6).map((trip, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between text-xs py-2 border-b border-white/5 tabular-nums"
                      >
                        <div>
                          <div className="font-semibold text-white">{trip.routeName}</div>
                          <div className="text-[11px] text-slate-400">
                            {trip.modeName} · {trip.stops} stasiun · {trip.date}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-amber-400">{trip.grade}</div>
                          <div className="font-mono text-[11px] text-slate-300">{trip.score} poin</div>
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

      {/* Quiet Footer */}
      <footer className="pointer-events-auto px-6 md:px-10 py-3 flex items-center justify-between text-[11px] text-slate-400 border-t border-white/5 bg-[#090d14]/60">
        <span>Kontrol PC: W/S Tuas · Space Rem Darurat · O Pintu · K Klakson · C Kamera · H Sembunyikan HUD</span>
        <span className="hidden md:inline">Tersedia juga kontrol sentuh penuh untuk layar Android</span>
      </footer>
    </div>
  );
}
