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
  ALL_CAREER_MISSION_IDS,
  CAREER_MISSIONS,
  DEFAULT_SAVE,
  computeCareerRank,
  computeDriverLevel,
  loadProgress,
  saveProgress,
} from './game/data/modes';
import { MainMenu } from './components/MainMenu';
import { GameHud } from './components/GameHud';
import { AppInfoModal } from './components/AppInfoModal';
import { WhatsNewModal } from './components/WhatsNewModal';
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

const INITIAL_SAVE_SNAPSHOT = loadProgress();

const INITIAL_CONFIG: SessionConfig = {
  trainId: 'jabodebek_inka',
  routeId: 'jabodebek_cibubur',
  startStationIndex: 0,
  endStationIndex: ROUTES.jabodebek_cibubur.stations.length - 1,
  direction: 'forward',
  modeId: 'driver',
  weather: 'cerah',
  timeHour: 8.2,
  drivingMode: INITIAL_SAVE_SNAPSHOT.controls.defaultDrivingMode ?? 'manual',
  trackLine: 'A',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LrtSimulatorEngine | null>(null);

  const configRef = useRef<SessionConfig>(INITIAL_CONFIG);

  const [progress, setProgress] = useState<SaveProgress>(INITIAL_SAVE_SNAPSHOT);
  const [config, setConfig] = useState<SessionConfig>(INITIAL_CONFIG);
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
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
          const xpEarned =
            res.xpEarned ?? (res.modeId === 'career' ? 140 : res.modeId === 'schedule' ? 110 : 65);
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

          const unlockedCareerMissions = Array.from(
            new Set([...prev.unlockedCareerMissions, ...ALL_CAREER_MISSION_IDS]),
          );

          const isRunOnTime =
            typeof res.punctualityPercent === 'number'
              ? res.punctualityPercent >= 75
              : res.overspeedEvents <= 1;
          const onTimeTrips = prev.onTimeTrips + (isRunOnTime ? 1 : 0);
          const totalStopsServed = prev.totalStopsServed + res.stopsCompleted;
          const bestComfortAvg = Math.round(
            (prev.bestComfortAvg * prev.completedTrips + res.comfortRating) / completedTrips,
          );
          const scheduleBestScore =
            res.modeId === 'schedule'
              ? Math.max(prev.scheduleBestScore || 0, res.score)
              : prev.scheduleBestScore || 0;

          const updated: SaveProgress = {
            ...prev,
            completedTrips,
            totalKm,
            xp: nextXp,
            driverLevel,
            onTimeTrips,
            totalStopsServed,
            bestComfortAvg,
            scheduleBestScore,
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
                punctualityPercent: res.punctualityPercent,
              },
              ...prev.recentTrips,
            ].slice(0, 14),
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
    engine.applyExtendedGraphicsPrefs({
      adaptiveFps: initialSave.controls.adaptiveFps ?? true,
      textureQuality: initialSave.controls.textureQuality ?? 'high',
      shadowsEnabled: initialSave.controls.shadowsEnabled ?? true,
      reflectionsEnabled: initialSave.controls.reflectionsEnabled ?? true,
      lightingMode: initialSave.controls.lightingMode ?? 'seimbang',
      batterySaver: initialSave.controls.batterySaver ?? false,
      externalCamDistance: initialSave.controls.externalCamDistance ?? 22,
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global hotkeys (H to collapse HUD, Escape to pause or close modals)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && whatsNewOpen) {
        setWhatsNewOpen(false);
        return;
      }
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
  }, [screen, settingsOpen, infoOpen, whatsNewOpen, mapOpen, result]);

  const handleConfigChange = (next: SessionConfig) => {
    setConfig(next);
    // Live preview world updates when switching train/route/departure/direction/weather/time on menu
    if (screen === 'menu' && engineRef.current) {
      if (
        next.routeId !== config.routeId ||
        next.trainId !== config.trainId ||
        next.startStationIndex !== config.startStationIndex ||
        next.direction !== config.direction
      ) {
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
    setWhatsNewOpen(false);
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
    engineRef.current?.applyExtendedGraphicsPrefs({
      adaptiveFps: progress.controls.adaptiveFps ?? true,
      textureQuality: progress.controls.textureQuality ?? 'high',
      shadowsEnabled: progress.controls.shadowsEnabled ?? true,
      reflectionsEnabled: progress.controls.reflectionsEnabled ?? true,
      lightingMode: progress.controls.lightingMode ?? 'seimbang',
      batterySaver: progress.controls.batterySaver ?? false,
      externalCamDistance: progress.controls.externalCamDistance ?? 22,
    });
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
    engineRef.current?.applyExtendedGraphicsPrefs({
      adaptiveFps: c.adaptiveFps ?? true,
      textureQuality: c.textureQuality ?? 'high',
      shadowsEnabled: c.shadowsEnabled ?? true,
      reflectionsEnabled: c.reflectionsEnabled ?? true,
      lightingMode: c.lightingMode ?? 'seimbang',
      batterySaver: c.batterySaver ?? false,
      externalCamDistance: c.externalCamDistance ?? 22,
    });
    setProgress((prev) => {
      const next = { ...prev, controls: c };
      saveProgress(next);
      return next;
    });
  };

  const handleResetSettings = () => {
    const defaultG = DEFAULT_SAVE.graphicsQuality;
    const defaultA = structuredClone(DEFAULT_SAVE.audio);
    const defaultC = structuredClone(DEFAULT_SAVE.controls);

    engineRef.current?.applyGraphicsQuality(defaultG);
    engineRef.current?.applyAudioSettings(defaultA);
    engineRef.current?.setControlPrefs(
      defaultC.invertCameraDrag,
      defaultC.sensitivity,
      defaultC.autoAnnouncement,
      defaultC.cameraDragEnabled,
      defaultC.trafficCondition,
      defaultC.screenRecordMode,
    );
    engineRef.current?.applyExtendedGraphicsPrefs({
      adaptiveFps: defaultC.adaptiveFps,
      textureQuality: defaultC.textureQuality,
      shadowsEnabled: defaultC.shadowsEnabled,
      reflectionsEnabled: defaultC.reflectionsEnabled,
      lightingMode: defaultC.lightingMode,
      batterySaver: defaultC.batterySaver,
      externalCamDistance: defaultC.externalCamDistance,
    });

    setProgress((prev) => {
      const next: SaveProgress = {
        ...prev,
        graphicsQuality: defaultG,
        audio: defaultA,
        controls: defaultC,
      };
      saveProgress(next);
      return next;
    });
  };

  const handleResetCareer = () => {
    setProgress((prev) => {
      const next: SaveProgress = {
        ...structuredClone(DEFAULT_SAVE),
        graphicsQuality: prev.graphicsQuality,
        audio: prev.audio,
        controls: prev.controls,
        unlockedCareerMissions: CAREER_MISSIONS.map((m) => m.id),
      };
      saveProgress(next);
      return next;
    });
  };

  const handleReverseDirection = () => {
    if (screen === 'menu') {
      const targetRoute = ROUTES[config.routeId];
      const maxIdx = targetRoute.stations.length - 1;
      const nextDir = config.direction === 'forward' ? 'reverse' : 'forward';
      const nextCfg: SessionConfig = {
        ...config,
        direction: nextDir,
        startStationIndex: nextDir === 'forward' ? 0 : maxIdx,
        endStationIndex: nextDir === 'forward' ? maxIdx : 0,
      };
      setConfig(nextCfg);
      engineRef.current?.buildWorld(nextCfg);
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
    <div className="relative w-full max-w-[100vw] h-[100dvh] overflow-hidden bg-[#060d1c]">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d1c]/95 p-4 sm:p-6 pt-safe pb-safe text-center">
          <div className="w-full max-w-md space-y-3 bg-[#0b1730] border border-[#38bdf8]/25 rounded-2xl p-5">
            <h2 className="text-lg sm:text-xl font-bold text-white">Koneksi Grafis WebGL Terputus</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Muat ulang halaman atau turunkan kualitas grafis ke Low agar perangkat dapat menjalankan simulasi dengan lancar.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto px-5 py-3 min-h-[44px] text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl cursor-pointer"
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
          className="fixed top-[max(0.65rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#060d1c]/90 border border-amber-400/50 text-amber-200 text-[11px] font-semibold shadow-lg backdrop-blur-sm"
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
          onOpenWhatsNew={() => setWhatsNewOpen(true)}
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
      {screen === 'paused' && !settingsOpen && !infoOpen && !whatsNewOpen && !mapOpen && !result && (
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
          onResetSettings={handleResetSettings}
          onResetCareer={handleResetCareer}
          onOpenWhatsNew={() => {
            setSettingsOpen(false);
            setWhatsNewOpen(true);
          }}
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
          onOpenWhatsNew={() => {
            setInfoOpen(false);
            setWhatsNewOpen(true);
          }}
          onClose={() => setInfoOpen(false)}
        />
      )}

      {whatsNewOpen && (
        <WhatsNewModal
          onClose={() => setWhatsNewOpen(false)}
          onStartNow={screen === 'menu' ? handleStartGame : undefined}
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
