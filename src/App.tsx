import { useEffect, useRef, useState } from 'react';
import { LrtSimulatorEngine } from './game/engine';
import {
  AudioSettings,
  ControlSettings,
  GraphicsQuality,
  MissionResult,
  SaveProgress,
  SessionConfig,
  TelemetrySnapshot,
  WeatherType,
} from './game/types';
import { ROUTES } from './game/data/routes';
import {
  CAREER_MISSIONS,
  computeCareerRank,
  computeDriverLevel,
  loadProgress,
  saveProgress,
} from './game/data/modes';
import { MainMenu } from './components/MainMenu';
import { GameHud } from './components/GameHud';
import { AppInfoModal } from './components/AppInfoModal';
import {
  MissionResultModal,
  PauseModal,
  RouteMapModal,
  SettingsModal,
} from './components/Modals';
import { WifiOff } from 'lucide-react';
import { useFullscreen } from './pwa/useFullscreen';
import { useOnlineStatus, usePwaInstall } from './pwa/usePwaInstall';

type ScreenState = 'menu' | 'playing' | 'paused';

const INITIAL_CONFIG: SessionConfig = {
  trainId: 'jabodebek_inka',
  routeId: 'jabodebek_cibubur',
  startStationIndex: 0,
  direction: 'forward',
  modeId: 'driver',
  weather: 'cerah',
  timeHour: 8.2,
  drivingMode: 'manual',
  trackLine: 'A',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LrtSimulatorEngine | null>(null);

  const configRef = useRef<SessionConfig>(INITIAL_CONFIG);

  const [progress, setProgress] = useState<SaveProgress>(() => loadProgress());
  const [config, setConfig] = useState<SessionConfig>(INITIAL_CONFIG);
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [result, setResult] = useState<MissionResult | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const isOnline = useOnlineStatus();
  usePwaInstall();

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // Detect touch device / mobile viewport and keep updated on resize or rotation
  useEffect(() => {
    const checkTouch = () => {
      setIsTouchDevice(
        'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024,
      );
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    window.addEventListener('orientationchange', checkTouch);
    return () => {
      window.removeEventListener('resize', checkTouch);
      window.removeEventListener('orientationchange', checkTouch);
    };
  }, []);

  // Initialize Three.js WebGL simulation engine once inside isolated container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const initialSave = loadProgress();
    const engine = new LrtSimulatorEngine(el, INITIAL_CONFIG, initialSave.graphicsQuality, {
      onTelemetry: (snap) => setTelemetry(snap),
      onMissionComplete: (res) => {
        setResult(res);
        setScreen('paused');
        setProgress((prev) => {
          const completedTrips = prev.completedTrips + 1;
          const totalKm = prev.totalKm + res.distanceKm;
          const xpEarned = res.xpEarned ?? (res.modeId === 'career' ? 120 : 60);
          const nextXp = prev.xp + xpEarned;
          const driverLevel = computeDriverLevel(nextXp);
          const key = `${res.routeName}_${res.modeName}`;
          const unlockedBadges =
            res.badgeUnlocked && !prev.unlockedBadges.includes(res.badgeUnlocked)
              ? [...prev.unlockedBadges, res.badgeUnlocked]
              : prev.unlockedBadges;

          const nextChallengeBest = { ...prev.challengeBestByDifficulty };
          if (res.difficulty) {
            nextChallengeBest[res.difficulty] = Math.max(
              nextChallengeBest[res.difficulty] || 0,
              res.score,
            );
          }

          const nextTrainingBest = { ...prev.trainingBestByModule };
          const modId = configRef.current.trainingModuleId;
          if (res.trainingReport && modId) {
            nextTrainingBest[modId] = Math.max(
              nextTrainingBest[modId] || 0,
              res.trainingReport.competencyScore,
            );
          }

          const completedTutorialStages =
            res.modeId === 'career' &&
            configRef.current.careerMissionId === 'tutorial_6_tahap' &&
            res.stopsCompleted >= 1
              ? Math.max(prev.completedTutorialStages, 6)
              : prev.completedTutorialStages;

          const levelUnlockedIds = CAREER_MISSIONS.filter(
            (m) => m.requiredLevel <= driverLevel,
          ).map((m) => m.id);
          const unlockedCareerMissions = Array.from(
            new Set([...prev.unlockedCareerMissions, ...levelUnlockedIds]),
          );

          const updated: SaveProgress = {
            ...prev,
            completedTrips,
            totalKm,
            xp: nextXp,
            driverLevel,
            careerRank: computeCareerRank(completedTrips, totalKm, driverLevel),
            bestScoreByKey: {
              ...prev.bestScoreByKey,
              [key]: Math.max(prev.bestScoreByKey[key] || 0, res.score),
            },
            challengeBestByDifficulty: nextChallengeBest,
            unlockedCareerMissions,
            completedTutorialStages,
            trainingBestByModule: nextTrainingBest,
            unlockedBadges,
            recentTrips: [
              {
                date: new Date().toLocaleDateString('id-ID'),
                routeName: res.routeName,
                trainName: res.trainName,
                modeName: res.modeName,
                score: res.score,
                grade: res.grade,
                stops: res.stopsCompleted,
              },
              ...prev.recentTrips,
            ].slice(0, 12),
          };
          saveProgress(updated);
          return updated;
        });
      },
      onContextLost: () => setContextLost(true),
    });

    engine.applyAudioSettings(initialSave.audio);
    engine.setControlPrefs(
      initialSave.controls.invertCameraDrag,
      initialSave.controls.sensitivity,
      initialSave.controls.autoAnnouncement,
      initialSave.controls.cameraDragEnabled ?? true,
      initialSave.controls.trafficCondition ?? 'auto',
      initialSave.controls.screenRecordMode ?? false,
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global hotkeys (H to collapse HUD, Escape to pause or close modals)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && infoOpen) {
        setInfoOpen(false);
        return;
      }
      if (screen !== 'playing' && screen !== 'paused') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (settingsOpen) {
          setSettingsOpen(false);
        } else if (mapOpen) {
          setMapOpen(false);
        } else if (result) {
          // Wait for user button action
        } else {
          const nextPaused = screen === 'playing';
          setScreen(nextPaused ? 'paused' : 'playing');
          engineRef.current?.setPaused(nextPaused);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, settingsOpen, infoOpen, mapOpen, result]);

  const handleConfigChange = (next: SessionConfig) => {
    setConfig(next);
    // Live preview world updates when switching train/route/weather/time on menu
    if (screen === 'menu' && engineRef.current) {
      if (next.routeId !== config.routeId || next.trainId !== config.trainId) {
        engineRef.current.buildWorld(next);
      } else {
        if (next.weather !== config.weather) engineRef.current.setWeather(next.weather);
        if (next.timeHour !== config.timeHour) engineRef.current.setTimeHour(next.timeHour);
      }
    }
  };

  const handleStartGame = () => {
    setResult(null);
    setDockCollapsed(false);
    setMapOpen(false);
    setSettingsOpen(false);
    engineRef.current?.startGame(config);
    setScreen('playing');
  };

  const handlePauseToggle = (paused: boolean) => {
    setScreen(paused ? 'paused' : 'playing');
    engineRef.current?.setPaused(paused);
  };

  const handleReturnMenu = () => {
    setResult(null);
    setMapOpen(false);
    setSettingsOpen(false);
    setScreen('menu');
    engineRef.current?.returnToMenu();
  };

  const handleGraphicsChange = (q: GraphicsQuality) => {
    engineRef.current?.applyGraphicsQuality(q);
    setProgress((prev) => {
      const next = { ...prev, graphicsQuality: q };
      saveProgress(next);
      return next;
    });
  };

  const handleAudioChange = (a: AudioSettings) => {
    engineRef.current?.applyAudioSettings(a);
    setProgress((prev) => {
      const next = { ...prev, audio: a };
      saveProgress(next);
      return next;
    });
  };

  const handleControlsChange = (c: ControlSettings) => {
    engineRef.current?.setControlPrefs(
      c.invertCameraDrag,
      c.sensitivity,
      c.autoAnnouncement,
      c.cameraDragEnabled ?? true,
      c.trafficCondition ?? 'auto',
      c.screenRecordMode ?? false,
    );
    setProgress((prev) => {
      const next = { ...prev, controls: c };
      saveProgress(next);
      return next;
    });
  };

  const handleReverseDirection = () => {
    if (screen === 'menu') {
      setConfig((prev) => ({
        ...prev,
        direction: prev.direction === 'forward' ? 'reverse' : 'forward',
      }));
      return;
    }
    engineRef.current?.reverseDirection();
  };

  const handleResetCamera = () => {
    engineRef.current?.resetCamera();
  };

  const handleWeatherChange = (w: WeatherType) => {
    setConfig((prev) => ({ ...prev, weather: w }));
    engineRef.current?.setWeather(w);
  };

  const handleTimeChange = (h: number) => {
    setConfig((prev) => ({ ...prev, timeHour: h }));
    engineRef.current?.setTimeHour(h);
  };

  const showTouch =
    progress.controls.touchControls === 'always' ||
    (progress.controls.touchControls === 'auto' && isTouchDevice);

  return (
    <div className="relative w-full max-w-[100vw] h-[100dvh] overflow-hidden bg-[#090d14]">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d14]/95 p-4 sm:p-6 pt-safe pb-safe text-center">
          <div className="w-full max-w-md space-y-3 bg-[#0d1320] border border-white/12 rounded-lg p-5">
            <h2 className="text-lg sm:text-xl font-bold text-white">Koneksi Grafis WebGL Terputus</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Muat ulang halaman atau turunkan kualitas grafis ke Low agar perangkat dapat menjalankan simulasi dengan lancar.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto px-5 py-3 min-h-[44px] text-sm font-bold text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
            >
              Muat Ulang Simulator
            </button>
          </div>
        </div>
      )}

      {/* Subtle non-blocking Offline Mode indicator (only visible without WiFi/cellular data) */}
      {!isOnline && screen !== 'menu' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(0.65rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/85 border border-amber-400/50 text-amber-200 text-[11px] font-semibold shadow-lg backdrop-blur-sm"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Mode Offline</span>
        </div>
      )}

      {/* Main Menu over Live 3D Backdrop */}
      {screen === 'menu' && (
        <MainMenu
          config={config}
          progress={progress}
          onConfigChange={handleConfigChange}
          onStart={handleStartGame}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenInfo={() => setInfoOpen(true)}
        />
      )}

      {/* Active Gameplay HUD & Bottom Collapsible Dock */}
      {(screen === 'playing' || screen === 'paused') && telemetry && (
        <GameHud
          telemetry={telemetry}
          dockCollapsed={dockCollapsed}
          showTouchControls={showTouch}
          isFullscreen={isFullscreen}
          onToggleDock={() => setDockCollapsed((p) => !p)}
          onToggleFullscreen={toggleFullscreen}
          onStepNotch={(d) => engineRef.current?.stepNotch(d)}
          onSetNotch={(n) => engineRef.current?.setNotch(n)}
          onEmergencyBrake={() => engineRef.current?.toggleEmergencyBrake()}
          onToggleDoors={() => engineRef.current?.toggleDoors()}
          onHorn={() => engineRef.current?.playHorn()}
          onToggleLights={() => engineRef.current?.toggleLights()}
          onToggleWiper={() => engineRef.current?.toggleWiper()}
          onAnnouncement={() => engineRef.current?.triggerAnnouncement()}
          onToggleAto={() => engineRef.current?.toggleDrivingMode()}
          onSelectCamera={(m) => engineRef.current?.setCameraMode(m)}
          onSelectPassengerPreset={(p) => engineRef.current?.setPassengerSeatPreset(p)}
          onStepPassengerCar={(d) => engineRef.current?.setPassengerCarIndex(d, true)}
          onResetCamera={handleResetCamera}
          onReverseDirection={handleReverseDirection}
          onToggleSwitch={() => engineRef.current?.toggleSwitchPosition()}
          onSwitchTrack={() => engineRef.current?.switchTrackAndReverse()}
          onOpenPause={() => handlePauseToggle(true)}
          onOpenMap={() => setMapOpen(true)}
        />
      )}

      {/* Modals */}
      {screen === 'paused' && !settingsOpen && !infoOpen && !mapOpen && !result && (
        <PauseModal
          onResume={() => handlePauseToggle(false)}
          onRestart={handleStartGame}
          onSettings={() => setSettingsOpen(true)}
          onOpenInfo={() => setInfoOpen(true)}
          onFinishEarly={() => engineRef.current?.finishTrip()}
          onMainMenu={handleReturnMenu}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          graphicsQuality={progress.graphicsQuality}
          audio={progress.audio}
          controls={progress.controls}
          inGame={screen !== 'menu'}
          weather={telemetry?.weather ?? config.weather}
          timeHour={telemetry?.timeHour ?? config.timeHour}
          direction={telemetry?.direction ?? config.direction}
          trackLine={telemetry?.trackLine ?? config.trackLine}
          canReverseDirection={screen === 'menu' ? true : Boolean(telemetry?.canReverseDirection)}
          cameraOffsetActive={Boolean(telemetry?.cameraOffsetActive)}
          onChangeGraphics={handleGraphicsChange}
          onChangeAudio={handleAudioChange}
          onChangeControls={handleControlsChange}
          onChangeWeather={handleWeatherChange}
          onChangeTime={handleTimeChange}
          onReverseDirection={handleReverseDirection}
          onResetCamera={handleResetCamera}
          onOpenInfo={() => {
            setSettingsOpen(false);
            setInfoOpen(true);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {infoOpen && (
        <AppInfoModal
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onClose={() => setInfoOpen(false)}
        />
      )}

      {mapOpen && telemetry && (
        <RouteMapModal
          route={ROUTES[config.routeId]}
          currentStationName={telemetry.currentStationName}
          nextStationName={telemetry.nextStationName}
          onClose={() => setMapOpen(false)}
        />
      )}

      {result && (
        <MissionResultModal
          result={result}
          onReplay={handleStartGame}
          onMainMenu={handleReturnMenu}
        />
      )}
    </div>
  );
}
