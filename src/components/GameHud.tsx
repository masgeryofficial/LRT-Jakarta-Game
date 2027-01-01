import {
  Camera,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Lightbulb,
  Map as MapIcon,
  Pause,
  Volume2,
  Megaphone,
  ArrowLeftRight,
  OctagonAlert,
  CloudRain,
} from 'lucide-react';
import {
  CAMERA_LABELS,
  CameraMode,
  TelemetrySnapshot,
  WEATHER_LABELS,
} from '../game/types';

interface GameHudProps {
  telemetry: TelemetrySnapshot;
  dockCollapsed: boolean;
  showTouchControls: boolean;
  onToggleDock: () => void;
  onStepNotch: (delta: number) => void;
  onSetNotch: (notch: number) => void;
  onEmergencyBrake: () => void;
  onToggleDoors: () => void;
  onHorn: () => void;
  onToggleLights: () => void;
  onToggleWiper: () => void;
  onAnnouncement: () => void;
  onToggleAto: () => void;
  onSelectCamera: (mode: CameraMode) => void;
  onSwitchTrack: () => void;
  onOpenPause: () => void;
  onOpenMap: () => void;
}

const CAMERA_ORDER: CameraMode[] = [
  'driver',
  'third_person',
  'front',
  'rear',
  'side',
  'passenger',
  'interior',
  'free',
];

export function GameHud({
  telemetry,
  dockCollapsed,
  showTouchControls,
  onToggleDock,
  onStepNotch,
  onSetNotch,
  onEmergencyBrake,
  onToggleDoors,
  onHorn,
  onToggleLights,
  onToggleWiper,
  onAnnouncement,
  onToggleAto,
  onSelectCamera,
  onSwitchTrack,
  onOpenPause,
  onOpenMap,
}: GameHudProps) {
  const signalColor =
    telemetry.signalAspect === 'green'
      ? 'text-emerald-400'
      : telemetry.signalAspect === 'yellow'
        ? 'text-amber-400'
        : 'text-red-400';

  const notchLabel = telemetry.emergencyBrake
    ? 'EB'
    : telemetry.notch > 0
      ? `P${telemetry.notch}`
      : telemetry.notch < 0
        ? `B${Math.abs(telemetry.notch)}`
        : 'N';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Minimal Top Status Bar */}
      <div className="flex items-start justify-between gap-2 p-3 md:p-4">
        {/* Top-Left: Next Station & Route Context */}
        <div className="pointer-events-auto bg-[#0b0f18]/86 border border-white/12 rounded-md px-3.5 py-2 flex items-center gap-4 text-xs">
          <div>
            <div className="text-[10px] text-slate-400 font-medium">
              {telemetry.atStationIndex >= 0 ? 'Sedang di Stasiun' : 'Stasiun Berikutnya'}
              {telemetry.nextStationIsExpansion ? ' · Ekspansi' : ''}
            </div>
            <div className="font-bold text-white text-sm leading-tight">
              {telemetry.atStationIndex >= 0 ? telemetry.currentStationName : telemetry.nextStationName}
            </div>
          </div>
          <div className="h-7 w-px bg-white/12 hidden sm:block" />
          <div className="hidden sm:block tabular-nums">
            <div className="text-[10px] text-slate-400">Jarak · Jalur {telemetry.trackLine}</div>
            <div className="font-mono font-semibold text-amber-300">
              {telemetry.atStationIndex >= 0
                ? `${Math.abs(telemetry.stationAlignmentMeters).toFixed(1)} m henti`
                : `${telemetry.distanceToNextMeters} m`}
            </div>
          </div>
          <div className="h-7 w-px bg-white/12 hidden md:block" />
          <div className="hidden md:block">
            <div className="text-[10px] text-slate-400">Sinyal · Kemiringan</div>
            <div className={`font-mono font-semibold ${signalColor}`}>
              {telemetry.signalAspect === 'green' ? 'HIJAU' : telemetry.signalAspect === 'yellow' ? 'KUNING' : 'MERAH'}
              <span className="text-slate-400 ml-2">{telemetry.gradientPercent.toFixed(1)}%</span>
            </div>
          </div>
          {telemetry.atStationIndex >= 0 && (
            <>
              <div className="h-7 w-px bg-white/12 hidden lg:block" />
              <div className="hidden lg:block">
                <div className="text-[10px] text-slate-400">Pintu PSD</div>
                <div className={`font-mono font-semibold ${telemetry.psdAligned ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {telemetry.psdAligned ? 'SEJAJAR' : 'GESER'}
                </div>
              </div>
            </>
          )}
          {telemetry.aiTrainMode !== 'away' && (
            <>
              <div className="h-7 w-px bg-white/12 hidden lg:block" />
              <div className="hidden lg:block tabular-nums">
                <div className="text-[10px] text-slate-400">LRT Jalur Kiri</div>
                <div className="font-mono font-semibold text-sky-300">
                  {telemetry.aiTrainMode === 'oncoming' ? 'Papasan' : 'Damping'} · {telemetry.aiTrainDistanceM}m
                </div>
              </div>
            </>
          )}
        </div>

        {/* Top-Right: Clock, Weather, Map & Pause */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="hidden sm:flex items-center gap-2 bg-[#0b0f18]/86 border border-white/12 rounded-md px-3 py-2 text-xs tabular-nums">
            <span className="font-mono font-bold text-white">{telemetry.formattedTime}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300">{WEATHER_LABELS[telemetry.weather]}</span>
            <span className="text-slate-500 hidden lg:inline">·</span>
            <span className="text-slate-300 hidden lg:inline">{telemetry.passengersOnBoard} pnp</span>
          </div>
          <button
            onClick={onOpenMap}
            title="Peta Jalur"
            className="p-2.5 bg-[#0b0f18]/86 hover:bg-white/12 border border-white/12 rounded-md text-slate-200 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <MapIcon className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenPause}
            title="Jeda"
            className="p-2.5 bg-[#0b0f18]/86 hover:bg-white/12 border border-white/12 rounded-md text-slate-200 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Transient Alert Banner (Top Center, non-blocking) */}
      {telemetry.activeAlert && (
        <div className="fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            className={`px-4 py-2 rounded-md text-xs font-bold border whitespace-nowrap ${
              telemetry.activeAlertLevel === 'danger'
                ? 'bg-red-950/92 border-red-500 text-red-200'
                : telemetry.activeAlertLevel === 'warning'
                  ? 'bg-amber-950/92 border-amber-500 text-amber-200'
                  : telemetry.activeAlertLevel === 'success'
                    ? 'bg-emerald-950/92 border-emerald-500 text-emerald-200'
                    : 'bg-[#0b0f18]/92 border-white/20 text-slate-100'
            }`}
          >
            {telemetry.activeAlert}
          </div>
        </div>
      )}

      {/* Overspeed Warning Corner Flag */}
      {telemetry.overspeed && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-3.5 py-1.5 bg-amber-600/95 text-black text-xs font-extrabold rounded-md">
            PERINGATAN: MELEBIHI BATAS {telemetry.speedLimitKmh} KM/J
          </div>
        </div>
      )}

      {/* Android Left/Right Quick Touch Levers (Optional / Responsive) */}
      {showTouchControls && !dockCollapsed && (
        <div className="fixed left-3 bottom-32 md:bottom-28 pointer-events-auto flex flex-col gap-1.5">
          <button
            onClick={() => onStepNotch(1)}
            className="w-12 h-12 rounded-md bg-emerald-700/88 active:bg-emerald-600 border border-white/20 text-white text-xs font-extrabold flex flex-col items-center justify-center cursor-pointer"
          >
            <span>+P</span>
          </button>
          <div className="w-12 py-1 text-center bg-[#0b0f18]/90 border border-white/15 rounded font-mono text-xs font-bold text-white">
            {notchLabel}
          </div>
          <button
            onClick={() => onStepNotch(-1)}
            className="w-12 h-12 rounded-md bg-amber-700/88 active:bg-amber-600 border border-white/20 text-white text-xs font-extrabold flex flex-col items-center justify-center cursor-pointer"
          >
            <span>-B</span>
          </button>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock (Cinema Mode toggle H) */}
      <div className="flex flex-col items-center pb-2.5 md:pb-4 px-2">
        <button
          onClick={onToggleDock}
          className="pointer-events-auto mb-1 px-3 py-1 bg-[#0b0f18]/86 hover:bg-[#141c2c] border border-white/12 rounded-t-md text-[11px] font-medium text-slate-300 flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Tampilkan Kontrol (H)' : 'Sembunyikan Kontrol (H)'}</span>
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[980px] bg-[#0b0f18]/90 border border-white/14 rounded-lg px-3 py-2.5 space-y-2">
            {/* Row 1: Speedometer + Stepped Master Controller + E-Brake + ATO */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Digital Speedometer */}
              <div className="flex items-baseline gap-2.5 pr-3 border-r border-white/12 tabular-nums">
                <span
                  className={`font-mono text-3xl font-bold leading-none ${
                    telemetry.overspeed ? 'text-amber-400' : 'text-white'
                  }`}
                >
                  {Math.round(telemetry.speedKmh).toString().padStart(2, '0')}
                </span>
                <div className="text-[10px] leading-tight">
                  <div className="text-slate-400">KM/J</div>
                  <div className="font-mono text-amber-300 font-semibold">BATAS {telemetry.speedLimitKmh}</div>
                </div>
              </div>

              {/* Stepped Master Controller Notch Buttons (-4..+4) */}
              <div className="flex items-center gap-1 overflow-x-auto">
                {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((n) => {
                  const active = !telemetry.emergencyBrake && telemetry.notch === n;
                  const label = n > 0 ? `P${n}` : n < 0 ? `B${Math.abs(n)}` : 'N';
                  const activeStyle =
                    n > 0
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : n < 0
                        ? 'bg-amber-600 text-white border-amber-400'
                        : 'bg-slate-200 text-slate-900 border-white';
                  return (
                    <button
                      key={n}
                      onClick={() => onSetNotch(n)}
                      className={`min-w-[34px] h-9 px-1.5 text-[11px] font-mono font-bold rounded border cursor-pointer transition-colors ${
                        active ? activeStyle : 'bg-white/6 text-slate-300 border-white/10 hover:bg-white/14'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Emergency Brake & ATO Mode Toggle */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onEmergencyBrake}
                  className={`flex items-center gap-1.5 h-9 px-3 text-xs font-extrabold rounded border cursor-pointer whitespace-nowrap ${
                    telemetry.emergencyBrake
                      ? 'bg-red-600 text-white border-red-300'
                      : 'bg-red-950/75 text-red-200 border-red-500/60 hover:bg-red-800/80'
                  }`}
                >
                  <OctagonAlert className="w-4 h-4" />
                  <span>{telemetry.emergencyBrake ? 'Lepas EB' : 'E-Brake'}</span>
                </button>
                <button
                  onClick={onToggleAto}
                  className={`h-9 px-3 text-xs font-bold rounded border cursor-pointer whitespace-nowrap ${
                    telemetry.drivingMode === 'ato'
                      ? 'bg-emerald-700 text-white border-emerald-400'
                      : 'bg-white/8 text-slate-200 border-white/14 hover:bg-white/16'
                  }`}
                >
                  {telemetry.drivingMode === 'ato' ? 'ATO GoA3' : 'Manual'}
                </button>
              </div>
            </div>

            {/* Row 2: Operational Buttons + 8 Cameras */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={onToggleDoors}
                  className={`flex items-center gap-1 px-2.5 h-8 text-[11px] font-semibold rounded border cursor-pointer whitespace-nowrap ${
                    telemetry.doorState !== 'closed'
                      ? 'bg-amber-600 text-white border-amber-300'
                      : 'bg-white/6 text-slate-200 border-white/12 hover:bg-white/14'
                  }`}
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>
                    {telemetry.doorState === 'open'
                      ? 'Tutup Pintu'
                      : telemetry.doorState === 'opening'
                        ? 'Membuka...'
                        : telemetry.doorState === 'closing'
                          ? 'Menutup...'
                          : 'Buka Pintu'}
                  </span>
                </button>

                <button
                  onClick={onHorn}
                  className="flex items-center gap-1 px-2.5 h-8 text-[11px] font-semibold rounded border bg-white/6 text-slate-200 border-white/12 hover:bg-white/14 cursor-pointer whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Klakson</span>
                </button>

                <button
                  onClick={onToggleLights}
                  className={`flex items-center gap-1 px-2.5 h-8 text-[11px] font-semibold rounded border cursor-pointer whitespace-nowrap ${
                    telemetry.lightsOn
                      ? 'bg-sky-700/80 text-white border-sky-400/70'
                      : 'bg-white/6 text-slate-300 border-white/12'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Lampu</span>
                </button>

                <button
                  onClick={onToggleWiper}
                  className={`flex items-center gap-1 px-2.5 h-8 text-[11px] font-semibold rounded border cursor-pointer whitespace-nowrap ${
                    telemetry.wiperOn
                      ? 'bg-sky-700/80 text-white border-sky-400/70'
                      : 'bg-white/6 text-slate-300 border-white/12'
                  }`}
                >
                  <CloudRain className="w-3.5 h-3.5" />
                  <span>Wiper</span>
                </button>

                <button
                  onClick={onAnnouncement}
                  className="flex items-center gap-1 px-2.5 h-8 text-[11px] font-semibold rounded border bg-white/6 text-slate-200 border-white/12 hover:bg-white/14 cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Pengumuman</span>
                </button>

                {telemetry.canSwitchTrack && (
                  <button
                    onClick={onSwitchTrack}
                    className="flex items-center gap-1 px-2.5 h-8 text-[11px] font-bold rounded border bg-red-600/85 text-white border-red-400 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Balik Jalur</span>
                  </button>
                )}
              </div>

              {/* Camera Mode Selector */}
              <div className="flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={telemetry.cameraMode}
                  onChange={(e) => onSelectCamera(e.target.value as CameraMode)}
                  className="h-8 px-2 text-[11px] font-semibold bg-[#131b2c] border border-white/14 rounded text-white outline-none cursor-pointer"
                >
                  {CAMERA_ORDER.map((cm) => (
                    <option key={cm} value={cm}>
                      {CAMERA_LABELS[cm]}
                    </option>
                  ))}
                </select>
                <div className="hidden lg:block text-[11px] font-mono text-slate-400 pl-2 border-l border-white/12 tabular-nums">
                  {telemetry.stopsCompleted}/{telemetry.totalStopsTarget} stop · {telemetry.score}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
