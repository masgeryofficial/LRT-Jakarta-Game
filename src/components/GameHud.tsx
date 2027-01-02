import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  SlidersHorizontal,
  X,
  EyeOff,
  RotateCcw,
  GitBranch,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Clock,
  Users,
  GraduationCap,
  Target,
} from 'lucide-react';
import {
  CAMERA_LABELS,
  CameraMode,
  CHALLENGE_DIFFICULTY_LABELS,
  PASSENGER_PRESET_LABELS,
  PassengerSeatPreset,
  TelemetrySnapshot,
  WEATHER_LABELS,
} from '../game/types';

interface GameHudProps {
  telemetry: TelemetrySnapshot;
  dockCollapsed: boolean;
  showTouchControls: boolean;
  isFullscreen: boolean;
  onToggleDock: () => void;
  onToggleFullscreen: () => void;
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
  onSelectPassengerPreset: (preset: PassengerSeatPreset) => void;
  onStepPassengerCar: (delta: number) => void;
  onResetCamera: () => void;
  onReverseDirection: () => void;
  onToggleSwitch: () => void;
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

const PASSENGER_PRESETS: PassengerSeatPreset[] = [
  'window_left',
  'window_right',
  'seat_aisle',
  'standing_center',
  'gangway',
];

const NOTCH_VALUES = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

function formatTimerMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function GameHud({
  telemetry,
  dockCollapsed,
  showTouchControls,
  isFullscreen,
  onToggleDock,
  onToggleFullscreen,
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
  onSelectPassengerPreset,
  onStepPassengerCar,
  onResetCamera,
  onReverseDirection,
  onToggleSwitch,
  onSwitchTrack,
  onOpenPause,
  onOpenMap,
}: GameHudProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [missionPanelOpen, setMissionPanelOpen] = useState(true);

  const signalColor =
    telemetry.signalAspect === 'green'
      ? 'text-emerald-400'
      : telemetry.signalAspect === 'yellow'
        ? 'text-amber-400'
        : 'text-red-400';

  const signalText =
    telemetry.signalAspect === 'green'
      ? 'HIJAU'
      : telemetry.signalAspect === 'yellow'
        ? 'KUNING'
        : 'MERAH';

  const notchLabel = telemetry.emergencyBrake
    ? 'EB'
    : telemetry.notch > 0
      ? `P${telemetry.notch}`
      : telemetry.notch < 0
        ? `B${Math.abs(telemetry.notch)}`
        : 'N';

  const doorShortLabel =
    telemetry.doorState === 'open'
      ? 'Tutup'
      : telemetry.doorState === 'opening'
        ? 'Buka...'
        : telemetry.doorState === 'closing'
          ? 'Tutup...'
          : 'Pintu';

  const doorFullLabel =
    telemetry.doorState === 'open'
      ? 'Tutup Pintu'
      : telemetry.doorState === 'opening'
        ? 'Membuka...'
        : telemetry.doorState === 'closing'
          ? 'Menutup...'
          : 'Buka Pintu';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between w-full max-w-[100vw] h-[100dvh] overflow-hidden">
      {/* Top Region: Status Bar + Non-overlapping Stacked Alerts */}
      <div className="flex flex-col shrink-0">
        {/* Minimal Top Status Bar */}
        <div className="flex items-start justify-between gap-2 px-2.5 sm:px-4 pt-safe landscape-short-compact">
          {/* Top-Left: Next Station & Route Context */}
          <div className="pointer-events-auto min-w-0 max-w-[calc(100%-166px)] min-[380px]:max-w-[calc(100%-194px)] sm:max-w-none bg-[#060d1c]/90 border border-[#38bdf8]/20 rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-3 sm:gap-4 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] text-slate-400 font-medium truncate">
                {telemetry.atStationIndex >= 0 ? 'Stasiun' : 'Berikutnya'}
                {telemetry.nextStationIsExpansion ? ' · Ekspansi' : ''}
                {telemetry.destinationStationName ? ` · → ${telemetry.destinationStationName}` : ''}
              </div>
              <div className="font-bold text-white text-xs sm:text-sm leading-tight truncate">
                {telemetry.atStationIndex >= 0
                  ? telemetry.currentStationName
                  : telemetry.nextStationName}
              </div>
              {/* Compact mobile inline telemetry row */}
              <div className="sm:hidden flex items-center gap-1.5 text-[10px] font-mono tabular-nums mt-0.5 truncate">
                <span className="text-amber-300 font-semibold">
                  {telemetry.atStationIndex >= 0
                    ? `${Math.abs(telemetry.stationAlignmentMeters).toFixed(1)}m`
                    : `${telemetry.distanceToNextMeters}m`}
                </span>
                <span className="text-slate-600">·</span>
                <span className={`font-semibold ${signalColor}`}>{signalText}</span>
                {telemetry.inSwitchZone && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className={telemetry.switchPosition === 'reversed' ? 'text-amber-300 font-bold' : 'text-emerald-400'}>
                      {telemetry.switchPosition === 'reversed' ? `WSL ${telemetry.switchLimitKmh}` : 'WSL LURUS'}
                    </span>
                  </>
                )}
                {telemetry.atStationIndex >= 0 && !telemetry.inSwitchZone && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className={telemetry.psdAligned ? 'text-emerald-400' : 'text-amber-400'}>
                      {telemetry.psdAligned ? 'PSD OK' : 'GESER'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="h-7 w-px bg-white/12 hidden sm:block shrink-0" />
            <div className="hidden sm:block tabular-nums shrink-0">
              <div className="text-[10px] text-slate-400">Jarak · Jalur {telemetry.trackLine}</div>
              <div className="font-mono font-semibold text-amber-300">
                {telemetry.atStationIndex >= 0
                  ? `${Math.abs(telemetry.stationAlignmentMeters).toFixed(1)} m henti`
                  : `${telemetry.distanceToNextMeters} m`}
              </div>
            </div>

            <div className="h-7 w-px bg-white/12 hidden md:block shrink-0" />
            <div className="hidden md:block shrink-0">
              <div className="text-[10px] text-slate-400">Sinyal · Kemiringan</div>
              <div className={`font-mono font-semibold ${signalColor}`}>
                {signalText}
                <span className="text-slate-400 ml-2">{telemetry.gradientPercent.toFixed(1)}%</span>
              </div>
            </div>

            {telemetry.atStationIndex >= 0 && (
              <>
                <div className="h-7 w-px bg-white/12 hidden lg:block shrink-0" />
                <div className="hidden lg:block shrink-0">
                  <div className="text-[10px] text-slate-400">Pintu PSD</div>
                  <div
                    className={`font-mono font-semibold ${
                      telemetry.psdAligned ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {telemetry.psdAligned ? 'SEJAJAR' : 'GESER'}
                  </div>
                </div>
              </>
            )}

            {telemetry.aiTrainMode !== 'away' && (
              <>
                <div className="h-7 w-px bg-white/12 hidden xl:block shrink-0" />
                <div className="hidden xl:block tabular-nums shrink-0">
                  <div className="text-[10px] text-slate-400">LRT Jalur Kiri</div>
                  <div className="font-mono font-semibold text-sky-300">
                    {telemetry.aiTrainMode === 'oncoming' ? 'Papasan' : 'Damping'} ·{' '}
                    {telemetry.aiTrainDistanceM}m
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Top-Right: Clock, Weather, Reset Kamera, Fullscreen, Map & Pause */}
          <div className="pointer-events-auto flex items-center gap-1 min-[380px]:gap-1.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2 bg-[#060d1c]/90 border border-[#38bdf8]/20 rounded-xl px-3 py-2 text-xs tabular-nums min-h-[40px]">
              <span className="font-mono font-bold text-white">{telemetry.formattedTime}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300">{WEATHER_LABELS[telemetry.weather]}</span>
              <span className="text-slate-500 hidden lg:inline">·</span>
              <span className="text-slate-300 hidden lg:inline">
                {telemetry.passengersOnBoard} pnp
              </span>
            </div>
            <button
              onClick={onResetCamera}
              title="Reset Kamera (R)"
              aria-label="Reset posisi kamera"
              className={`border rounded-xl cursor-pointer min-w-[36px] min-h-[38px] min-[380px]:min-w-[42px] min-[380px]:min-h-[42px] lg:min-w-[40px] lg:min-h-[40px] flex items-center justify-center transition-colors ${
                telemetry.cameraOffsetActive
                  ? 'bg-[#2563eb] hover:bg-[#1d4ed8] border-[#38bdf8] text-white'
                  : 'bg-[#060d1c]/90 hover:bg-white/12 active:bg-white/20 border-white/12 text-slate-200'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
              aria-label={isFullscreen ? 'Keluar dari mode layar penuh' : 'Aktifkan mode layar penuh'}
              className={`border rounded-md cursor-pointer min-w-[36px] min-h-[38px] min-[380px]:min-w-[42px] min-[380px]:min-h-[42px] lg:min-w-[40px] lg:min-h-[40px] flex items-center justify-center transition-colors ${
                isFullscreen
                  ? 'bg-emerald-700/85 hover:bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-[#0b0f18]/88 hover:bg-white/12 active:bg-white/20 border-white/12 text-slate-200'
              }`}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenMap}
              title="Peta Jalur"
              aria-label="Peta Jalur"
              className="bg-[#0b0f18]/88 hover:bg-white/12 active:bg-white/20 border border-white/12 rounded-md text-slate-200 cursor-pointer min-w-[36px] min-h-[38px] min-[380px]:min-w-[42px] min-[380px]:min-h-[42px] lg:min-w-[40px] lg:min-h-[40px] flex items-center justify-center"
            >
              <MapIcon className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenPause}
              title="Jeda"
              aria-label="Jeda permainan"
              className="bg-[#0b0f18]/88 hover:bg-white/12 active:bg-white/20 border border-white/12 rounded-md text-slate-200 cursor-pointer min-w-[36px] min-h-[38px] min-[380px]:min-w-[42px] min-[380px]:min-h-[42px] lg:min-w-[40px] lg:min-h-[40px] flex items-center justify-center"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Active Mission / Challenge / Tutorial / Training / Passenger Bar */}
        {(telemetry.missionActiveTitle ||
          telemetry.tutorialStage ||
          telemetry.trainingState ||
          telemetry.modeId === 'passenger') && (
          <div className="px-2.5 sm:px-4 mt-1.5 flex items-start justify-between gap-2 pointer-events-none">
            <div className="pointer-events-auto max-w-[min(100%,26rem)] bg-[#060d1c]/92 border border-[#38bdf8]/25 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setMissionPanelOpen((prev) => !prev)}
                className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-white/6"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {telemetry.trainingState ? (
                    <GraduationCap className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                  ) : telemetry.modeId === 'passenger' ? (
                    <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Target className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                  )}
                  <span className="text-[11px] font-bold text-white truncate">
                    {telemetry.modeId === 'passenger' && !telemetry.missionActiveTitle
                      ? 'Mode Penumpang · ATO Otomatis'
                      : telemetry.missionActiveTitle}
                  </span>
                  {telemetry.challengeDifficulty && (
                    <span className="px-1.5 py-0.5 rounded bg-[#2563eb]/35 border border-[#38bdf8]/40 text-[9px] font-bold uppercase text-sky-100 shrink-0">
                      {CHALLENGE_DIFFICULTY_LABELS[telemetry.challengeDifficulty]}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {telemetry.scheduleTargetClock && (
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                        Math.abs(telemetry.scheduleDeltaSec) <= 45
                          ? 'bg-emerald-600/35 text-emerald-200'
                          : 'bg-amber-600/40 text-amber-200'
                      }`}
                    >
                      Target {telemetry.scheduleTargetClock} (
                      {telemetry.scheduleDeltaSec > 0
                        ? `+${telemetry.scheduleDeltaSec}d`
                        : `${telemetry.scheduleDeltaSec}d`}
                      )
                    </span>
                  )}
                  {typeof telemetry.missionCountdownSeconds === 'number' && (
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                        telemetry.missionCountdownSeconds <= 30
                          ? 'bg-red-600/40 text-red-200 animate-pulse'
                          : 'bg-white/8 text-amber-300'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {formatTimerMMSS(telemetry.missionCountdownSeconds)}
                    </span>
                  )}
                  {telemetry.lastPointAward && (
                    <span
                      className={`font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded tabular-nums ${
                        telemetry.lastPointAward.points >= 0
                          ? 'bg-emerald-600/35 text-emerald-200'
                          : 'bg-red-600/40 text-red-200'
                      }`}
                    >
                      {telemetry.lastPointAward.points >= 0
                        ? `+${telemetry.lastPointAward.points}`
                        : telemetry.lastPointAward.points}
                    </span>
                  )}
                  {missionPanelOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>
              </button>

              {missionPanelOpen && (
                <div className="px-2.5 pb-2 pt-1 border-t border-white/8 space-y-1.5 text-[11px]">
                  {/* Passenger Info */}
                  {telemetry.modeId === 'passenger' && (
                    <div className="text-slate-300 leading-snug">
                      Nikmati perjalanan otomatis dari dalam gerbong. Pilih jendela atau kursi di panel bawah, lalu geser layar untuk melihat kota.
                    </div>
                  )}

                  {/* Tutorial 6 Tahap Interaktif */}
                  {telemetry.tutorialStage && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-amber-300">
                        <span>
                          Tahap {telemetry.tutorialStage.step}/{telemetry.tutorialStage.total}:{' '}
                          {telemetry.tutorialStage.title}
                        </span>
                      </div>
                      <div className="text-white font-semibold leading-snug">
                        {telemetry.tutorialStage.instruction}
                      </div>
                      <div className="text-[10px] text-sky-200 bg-sky-950/60 border border-sky-500/30 rounded px-2 py-1 leading-snug">
                        Petunjuk: {telemetry.tutorialStage.hint}
                      </div>
                    </div>
                  )}

                  {/* Training Live Checks & Mistake Guidance */}
                  {telemetry.trainingState && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                        <span className="truncate">{telemetry.trainingState.objectiveText}</span>
                        <span className="font-mono font-bold text-emerald-300 shrink-0 tabular-nums">
                          {telemetry.trainingState.competencyScore}%
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        {telemetry.trainingState.checks.map((chk) => (
                          <div key={chk.id} className="flex items-center gap-1.5 text-[10px]">
                            {chk.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span className={chk.passed ? 'text-emerald-200 line-through opacity-80' : 'text-slate-200'}>
                              {chk.label}
                            </span>
                          </div>
                        ))}
                      </div>
                      {telemetry.trainingState.lastError && (
                        <div className="bg-amber-950/75 border border-amber-500/45 rounded px-2 py-1.5 space-y-0.5 text-[10px]">
                          <div className="flex items-center gap-1 font-bold text-amber-200">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>{telemetry.trainingState.lastError.reason}</span>
                          </div>
                          <div className="text-amber-100/90 leading-snug">
                            Solusi: {telemetry.trainingState.lastError.fix}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Dynamic Challenge / Career Objectives List */}
                  {telemetry.missionObjectives.length > 0 && !telemetry.tutorialStage && (
                    <div className="space-y-1">
                      {telemetry.missionObjectives.slice(0, 4).map((obj) => (
                        <div key={obj.id} className="flex items-center justify-between gap-2 text-[10px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {obj.done ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span className={`truncate ${obj.done ? 'text-emerald-200 line-through opacity-80' : 'text-slate-200'}`}>
                              {obj.label}
                            </span>
                          </div>
                          {typeof obj.points === 'number' && (
                            <span className="font-mono text-amber-300 shrink-0">+{obj.points}p</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Stacked Alerts & Overspeed Warning (auto-wrap, zero overflow, zero overlap) */}
        {(telemetry.activeAlert || telemetry.overspeed) && (
          <div className="w-full px-2.5 sm:px-4 mt-1.5 flex flex-col items-center gap-1.5 pointer-events-none">
            {telemetry.activeAlert && (
              <div
                className={`max-w-[min(100%,34rem)] px-3 sm:px-4 py-1.5 sm:py-2 rounded-md text-[11px] sm:text-xs font-bold border text-center leading-snug break-words ${
                  telemetry.activeAlertLevel === 'danger'
                    ? 'bg-red-950/94 border-red-500 text-red-200'
                    : telemetry.activeAlertLevel === 'warning'
                      ? 'bg-amber-950/94 border-amber-500 text-amber-200'
                      : telemetry.activeAlertLevel === 'success'
                        ? 'bg-emerald-950/94 border-emerald-500 text-emerald-200'
                        : 'bg-[#0b0f18]/94 border-white/20 text-slate-100'
                }`}
              >
                {telemetry.activeAlert}
              </div>
            )}
            {telemetry.overspeed && (
              <div className="max-w-[min(100%,28rem)] px-3 py-1 bg-amber-500/95 text-black text-[11px] sm:text-xs font-extrabold rounded-md text-center">
                PERINGATAN: MELEBIHI BATAS {telemetry.speedLimitKmh} KM/J
              </div>
            )}
          </div>
        )}
      </div>

      {/* Desktop Optional Quick Touch Levers (only when explicitly enabled on lg+) */}
      {showTouchControls && !dockCollapsed && (
        <div className="hidden lg:flex fixed left-4 bottom-32 pointer-events-auto flex-col gap-1.5">
          <button
            onClick={() => onStepNotch(1)}
            aria-label="Tambah daya"
            className="w-12 h-12 rounded-md bg-emerald-700/90 active:bg-emerald-600 border border-white/20 text-white text-xs font-extrabold flex items-center justify-center cursor-pointer"
          >
            +P
          </button>
          <div className="w-12 py-1 text-center bg-[#0b0f18]/90 border border-white/15 rounded font-mono text-xs font-bold text-white">
            {notchLabel}
          </div>
          <button
            onClick={() => onStepNotch(-1)}
            aria-label="Tambah rem"
            className="w-12 h-12 rounded-md bg-amber-700/90 active:bg-amber-600 border border-white/20 text-white text-xs font-extrabold flex items-center justify-center cursor-pointer"
          >
            -B
          </button>
        </div>
      )}

      {/* Bottom Region: Passenger Seat Bar + Mobile Compact Core Bar + Full Desktop Dock */}
      <div className="flex flex-col items-center px-2 sm:px-3 pb-safe landscape-short-compact shrink-0 w-full">
        {/* Passenger Seat & Carriage Switcher (active whenever in Passenger Camera or Passenger Mode) */}
        {(telemetry.cameraMode === 'passenger' || telemetry.modeId === 'passenger') && (
          <div className="pointer-events-auto mb-1.5 w-full max-w-[920px] bg-[#0b0f18]/90 border border-emerald-500/30 rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5">
              {PASSENGER_PRESETS.map((preset) => {
                const active = telemetry.passengerSeatPreset === preset && telemetry.cameraMode === 'passenger';
                return (
                  <button
                    key={preset}
                    onClick={() => onSelectPassengerPreset(preset)}
                    className={`min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded border whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : 'bg-white/6 text-slate-200 border-white/12 hover:bg-white/14'
                    }`}
                  >
                    {PASSENGER_PRESET_LABELS[preset]}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1 shrink-0 ml-auto">
              <button
                onClick={() => onStepPassengerCar(-1)}
                aria-label="Pindah ke gerbong sebelumnya"
                className="min-w-[32px] min-h-[34px] flex items-center justify-center rounded border border-white/14 bg-white/6 hover:bg-white/14 text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-mono text-[11px] font-bold text-emerald-300 tabular-nums whitespace-nowrap">
                Gerbong {telemetry.passengerCarIndex + 1}/{telemetry.passengerCarCount}
              </span>
              <button
                onClick={() => onStepPassengerCar(1)}
                aria-label="Pindah ke gerbong berikutnya"
                className="min-w-[32px] min-h-[34px] flex items-center justify-center rounded border border-white/14 bg-white/6 hover:bg-white/14 text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Collapsed HUD Restore Button */}
        {dockCollapsed ? (
          <button
            onClick={() => {
              onToggleDock();
              setDrawerOpen(false);
            }}
            className="pointer-events-auto min-h-[40px] px-4 py-1.5 bg-[#0b0f18]/90 hover:bg-[#141c2c] border border-white/14 rounded-md text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ChevronUp className="w-4 h-4" />
            <span>
              Tampilkan Kontrol<span className="hidden lg:inline"> (H)</span>
            </span>
          </button>
        ) : (
          <>
            {/* ========== MOBILE & TABLET (< lg): Compact Core Bar + Slide-up Secondary Drawer ========== */}
            <div className="lg:hidden pointer-events-auto w-full max-w-[680px] flex flex-col gap-1.5">
              {/* Collapsible Secondary Action Drawer */}
              {drawerOpen && (
                <div className="w-full bg-[#0b0f18]/96 border border-white/16 rounded-lg p-3 space-y-2.5 max-h-[54dvh] overflow-y-auto scroll-touch">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                    <div className="text-xs font-bold text-white">Panel Tambahan &amp; Kamera</div>
                    <button
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Tutup panel tambahan"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 active:text-white rounded border border-white/10 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Full Notch Quick Select (-4..+4) */}
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold text-slate-400">
                      Pilih Tuas Daya / Rem
                    </div>
                    <div className="grid grid-cols-5 min-[380px]:grid-cols-9 gap-1.5 min-[380px]:gap-1">
                      {NOTCH_VALUES.map((n) => {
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
                            className={`min-h-[38px] text-[10px] font-mono font-bold rounded border cursor-pointer ${
                              active
                                ? activeStyle
                                : 'bg-white/6 text-slate-300 border-white/10 active:bg-white/18'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Secondary Operational Buttons */}
                  <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5">
                    <button
                      onClick={onToggleAto}
                      className={`min-h-[42px] px-2 text-[11px] font-bold rounded border cursor-pointer flex items-center justify-center ${
                        telemetry.drivingMode === 'ato'
                          ? 'bg-emerald-700 text-white border-emerald-400'
                          : 'bg-white/8 text-slate-200 border-white/14'
                      }`}
                    >
                      {telemetry.drivingMode === 'ato' ? 'ATO GoA3' : 'Manual'}
                    </button>

                    <button
                      onClick={onToggleLights}
                      className={`min-h-[42px] px-2 text-[11px] font-semibold rounded border cursor-pointer flex items-center justify-center gap-1 ${
                        telemetry.lightsOn
                          ? 'bg-sky-700/85 text-white border-sky-400/70'
                          : 'bg-white/6 text-slate-300 border-white/12'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                      <span>Lampu</span>
                    </button>

                    <button
                      onClick={onToggleWiper}
                      className={`min-h-[42px] px-2 text-[11px] font-semibold rounded border cursor-pointer flex items-center justify-center gap-1 ${
                        telemetry.wiperOn
                          ? 'bg-sky-700/85 text-white border-sky-400/70'
                          : 'bg-white/6 text-slate-300 border-white/12'
                      }`}
                    >
                      <CloudRain className="w-3.5 h-3.5 shrink-0" />
                      <span>Wiper</span>
                    </button>

                    <button
                      onClick={onAnnouncement}
                      className="min-h-[42px] px-2 text-[11px] font-semibold rounded border bg-white/6 text-slate-200 border-white/12 active:bg-white/18 cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Megaphone className="w-3.5 h-3.5 shrink-0" />
                      <span>Suara PA</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-1.5">
                    <button
                      onClick={() => {
                        onReverseDirection();
                        if (telemetry.canReverseDirection) setDrawerOpen(false);
                      }}
                      disabled={!telemetry.canReverseDirection}
                      className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 text-xs font-bold rounded border ${
                        telemetry.canReverseDirection
                          ? 'bg-white/8 active:bg-white/18 text-slate-100 border-white/16 cursor-pointer'
                          : 'bg-white/4 text-slate-500 border-white/8 cursor-not-allowed'
                      }`}
                    >
                      <ArrowLeftRight className="w-4 h-4 shrink-0" />
                      <span>Balik Arah ({telemetry.direction === 'forward' ? 'Maju' : 'Mundur'})</span>
                    </button>

                    {telemetry.canToggleSwitch && (
                      <button
                        onClick={onToggleSwitch}
                        className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 text-xs font-bold rounded border cursor-pointer ${
                          telemetry.switchPosition === 'reversed'
                            ? 'bg-amber-600/90 text-white border-amber-300'
                            : 'bg-emerald-800/75 text-emerald-100 border-emerald-400/70'
                        }`}
                      >
                        <GitBranch className="w-4 h-4 shrink-0" />
                        <span>
                          Wesel: {telemetry.switchPosition === 'reversed' ? 'BELOK' : 'LURUS'}
                        </span>
                      </button>
                    )}

                    {(telemetry.canSwitchTrack || telemetry.switchAutoActive) && (
                      <button
                        onClick={() => {
                          onSwitchTrack();
                          if (!telemetry.switchAutoActive) setDrawerOpen(false);
                        }}
                        disabled={telemetry.switchAutoActive}
                        className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 text-xs font-bold rounded border ${
                          telemetry.switchAutoActive
                            ? 'bg-amber-700/70 text-amber-100 border-amber-400 cursor-wait'
                            : 'bg-red-600/90 text-white border-red-400 cursor-pointer'
                        }`}
                      >
                        <ArrowLeftRight className="w-4 h-4 shrink-0" />
                        <span>
                          {telemetry.switchAutoActive ? 'Manuver Wesel...' : 'Pindah Jalur Otomatis'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Camera Selector + Compact Trip Stats */}
                  <div className="flex flex-col min-[400px]:flex-row items-stretch min-[400px]:items-center gap-2 pt-1 border-t border-white/10">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <Camera className="w-4 h-4 text-slate-400 shrink-0" />
                      <select
                        value={telemetry.cameraMode}
                        onChange={(e) => onSelectCamera(e.target.value as CameraMode)}
                        aria-label="Pilih sudut kamera"
                        className="flex-1 min-w-0 min-h-[42px] px-2.5 text-xs font-semibold bg-[#131b2c] border border-white/14 rounded text-white outline-none"
                      >
                        {CAMERA_ORDER.map((cm) => (
                          <option key={cm} value={cm}>
                            {CAMERA_LABELS[cm]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={() => {
                        setDrawerOpen(false);
                        onToggleDock();
                      }}
                      className="min-h-[42px] px-3 text-[11px] font-semibold text-slate-300 bg-white/6 border border-white/12 rounded flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <EyeOff className="w-3.5 h-3.5 shrink-0" />
                      <span>Sembunyikan HUD</span>
                    </button>
                  </div>

                  {/* Mobile Compact Trip Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400 tabular-nums pt-0.5">
                    <span>
                      {telemetry.stopsCompleted}/{telemetry.totalStopsTarget} stop · Skor{' '}
                      <strong className="text-white">{telemetry.score}</strong>
                    </span>
                    <span>
                      {telemetry.passengersOnBoard} pnp · {telemetry.formattedTime} ·{' '}
                      {WEATHER_LABELS[telemetry.weather]}
                    </span>
                  </div>
                </div>
              )}

              {/* Always-Visible Compact Core Control Bar (2 tight rows portrait, 1 ultra-thin row landscape) */}
              <div className="w-full bg-[#060d1c]/94 border border-[#38bdf8]/20 rounded-xl px-2 sm:px-2.5 py-2 landscape-short-compact flex flex-col landscape-short-row gap-1.5 sm:gap-2">
                {/* Core Group A: Speedometer + Notch Stepper */}
                <div className="flex items-center justify-between gap-2 min-w-0 landscape-short-row">
                  {/* Digital Speedometer */}
                  <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                    <span
                      className={`font-mono text-2xl sm:text-[26px] font-bold leading-none ${
                        telemetry.overspeed ? 'text-amber-400' : 'text-white'
                      }`}
                    >
                      {Math.round(telemetry.speedKmh).toString().padStart(2, '0')}
                    </span>
                    <div className="text-[9px] sm:text-[10px] leading-tight">
                      <div className="text-slate-400">KM/J</div>
                      <div className="font-mono text-amber-300 font-semibold">
                        B:{telemetry.speedLimitKmh}
                      </div>
                    </div>
                  </div>

                  {/* Compact Touch Notch Stepper */}
                  {showTouchControls ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onStepNotch(-1)}
                        aria-label="Kurangi daya atau tambah rem"
                        className="min-w-[44px] min-h-[42px] px-2 rounded bg-amber-700/90 active:bg-amber-600 border border-amber-400/50 text-white text-xs font-extrabold cursor-pointer"
                      >
                        -B
                      </button>
                      <div className="min-w-[42px] min-h-[42px] px-1.5 flex items-center justify-center bg-white/8 border border-white/15 rounded font-mono text-xs font-bold text-white tabular-nums">
                        {notchLabel}
                      </div>
                      <button
                        onClick={() => onStepNotch(1)}
                        aria-label="Tambah daya atau kurangi rem"
                        className="min-w-[44px] min-h-[42px] px-2 rounded bg-emerald-700/90 active:bg-emerald-600 border border-emerald-400/50 text-white text-xs font-extrabold cursor-pointer"
                      >
                        +P
                      </button>
                    </div>
                  ) : (
                    <div className="px-2.5 py-1.5 bg-white/8 border border-white/15 rounded font-mono text-xs font-bold text-white">
                      Tuas: {notchLabel}
                    </div>
                  )}
                </div>

                {/* Core Group B: EB, Pintu, Klakson, Lainnya Drawer Toggle */}
                <div className="grid grid-cols-4 gap-1 min-[360px]:gap-1.5 flex-1 min-w-0">
                  <button
                    onClick={onEmergencyBrake}
                    className={`min-h-[42px] px-1 min-[360px]:px-1.5 text-[10px] min-[360px]:text-[11px] font-extrabold rounded border cursor-pointer flex items-center justify-center gap-0.5 min-[360px]:gap-1 ${
                      telemetry.emergencyBrake
                        ? 'bg-red-600 text-white border-red-300'
                        : 'bg-red-950/85 text-red-200 border-red-500/60 active:bg-red-800'
                    }`}
                  >
                    <OctagonAlert className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {telemetry.emergencyBrake ? 'Lepas' : 'EB'}
                    </span>
                  </button>

                  <button
                    onClick={onToggleDoors}
                    className={`min-h-[42px] px-1 min-[360px]:px-1.5 text-[10px] min-[360px]:text-[11px] font-semibold rounded border cursor-pointer flex items-center justify-center gap-0.5 min-[360px]:gap-1 ${
                      telemetry.doorState !== 'closed'
                        ? 'bg-amber-600 text-white border-amber-300'
                        : 'bg-white/8 text-slate-200 border-white/14 active:bg-white/18'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{doorShortLabel}</span>
                  </button>

                  <button
                    onClick={onHorn}
                    className="min-h-[42px] px-1 min-[360px]:px-1.5 text-[10px] min-[360px]:text-[11px] font-semibold rounded border bg-white/8 text-slate-200 border-white/14 active:bg-white/18 cursor-pointer flex items-center justify-center gap-0.5 min-[360px]:gap-1"
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Klakson</span>
                  </button>

                  <button
                    onClick={() => setDrawerOpen((prev) => !prev)}
                    aria-expanded={drawerOpen}
                    className={`min-h-[42px] px-1 min-[360px]:px-1.5 text-[10px] min-[360px]:text-[11px] font-semibold rounded border cursor-pointer flex items-center justify-center gap-0.5 min-[360px]:gap-1 ${
                      drawerOpen
                        ? 'bg-red-600/30 text-white border-red-400'
                        : 'bg-white/10 text-slate-100 border-white/16 active:bg-white/20'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Lainnya</span>
                  </button>
                </div>
              </div>
            </div>

            {/* ========== DESKTOP / LARGE LAPTOP (lg+): Full Spacious 2-Row Dock ========== */}
            <div className="hidden lg:flex flex-col items-center w-full">
              <button
                onClick={onToggleDock}
                className="pointer-events-auto mb-1 px-3 py-1 bg-[#0b0f18]/86 hover:bg-[#141c2c] border border-white/12 rounded-t-md text-[11px] font-medium text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Sembunyikan Kontrol (H)</span>
              </button>

              <div className="pointer-events-auto w-full max-w-[980px] bg-[#060d1c]/92 border border-[#38bdf8]/20 rounded-xl px-3 py-2.5 space-y-2">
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
                      <div className="font-mono text-amber-300 font-semibold">
                        BATAS {telemetry.speedLimitKmh}
                      </div>
                    </div>
                  </div>

                  {/* Stepped Master Controller Notch Buttons (-4..+4) */}
                  <div className="flex items-center gap-1">
                    {NOTCH_VALUES.map((n) => {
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
                          className={`min-w-[36px] h-9 px-1.5 text-[11px] font-mono font-bold rounded border cursor-pointer transition-colors ${
                            active
                              ? activeStyle
                              : 'bg-white/6 text-slate-300 border-white/10 hover:bg-white/14'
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
                      <span>{doorFullLabel}</span>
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

                    <button
                      onClick={onReverseDirection}
                      disabled={!telemetry.canReverseDirection}
                      title="Balik Arah di jalur yang sama (V)"
                      className={`flex items-center gap-1 px-2.5 h-8 text-[11px] font-semibold rounded border whitespace-nowrap ${
                        telemetry.canReverseDirection
                          ? 'bg-white/6 hover:bg-white/14 text-slate-200 border-white/12 cursor-pointer'
                          : 'bg-white/4 text-slate-500 border-white/8 cursor-not-allowed'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Balik Arah</span>
                    </button>

                    {telemetry.canToggleSwitch && (
                      <button
                        onClick={onToggleSwitch}
                        title={telemetry.activeSwitchLabel || 'Sakelar Wesel'}
                        className={`flex items-center gap-1 px-2.5 h-8 text-[11px] font-bold rounded border cursor-pointer whitespace-nowrap ${
                          telemetry.switchPosition === 'reversed'
                            ? 'bg-amber-600/90 text-white border-amber-300'
                            : 'bg-emerald-800/75 text-emerald-100 border-emerald-400/70 hover:bg-emerald-700/80'
                        }`}
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>Wesel: {telemetry.switchPosition === 'reversed' ? 'BELOK' : 'LURUS'}</span>
                      </button>
                    )}

                    {(telemetry.canSwitchTrack || telemetry.switchAutoActive) && (
                      <button
                        onClick={onSwitchTrack}
                        disabled={telemetry.switchAutoActive}
                        title="Pindah jalur melalui wesel stasiun akhir secara otomatis (T)"
                        className={`flex items-center gap-1 px-2.5 h-8 text-[11px] font-bold rounded border whitespace-nowrap ${
                          telemetry.switchAutoActive
                            ? 'bg-amber-700/75 text-amber-100 border-amber-400 cursor-wait'
                            : 'bg-red-600/85 hover:bg-red-500 text-white border-red-400 cursor-pointer'
                        }`}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>
                          {telemetry.switchAutoActive ? 'Manuver Wesel...' : 'Pindah Jalur Otomatis'}
                        </span>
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
                    <div className="text-[11px] font-mono text-slate-400 pl-2 border-l border-white/12 tabular-nums">
                      {telemetry.stopsCompleted}/{telemetry.totalStopsTarget} stop ·{' '}
                      {telemetry.score}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
