import {
  CareerMissionDef,
  CAREER_MISSIONS,
  CHALLENGE_DIFFICULTIES,
  ChallengeRuleSpec,
  TRAINING_MODULES,
  TrainingModuleDef,
} from './data/modes';
import {
  CameraMode,
  ChallengeDifficulty,
  DoorState,
  GameModeId,
  MissionObjectiveView,
  MissionResult,
  SignalAspect,
  TrainingCheckView,
  TrainingModuleId,
  TrainingStateView,
  TutorialStageView,
  formatClock,
} from './types';

export interface MissionStepInput {
  dt: number;
  speedKmh: number;
  speedLimitKmh: number;
  overspeed: boolean;
  notch: number;
  emergencyBrake: boolean;
  doorState: DoorState;
  lightsOn: boolean;
  cameraMode: CameraMode;
  cameraOffsetActive: boolean;
  atStationIndex: number;
  stationAlignmentMeters: number;
  stopsCompleted: number;
  nextStationIndex: number;
  signalAspect: SignalAspect;
  comfortRating: number;
}

export class MissionStateEngine {
  public readonly modeId: GameModeId;
  public readonly difficulty: ChallengeDifficulty;
  public readonly challengeRule: ChallengeRuleSpec;
  public readonly careerMission: CareerMissionDef;
  public readonly trainingModule: TrainingModuleDef;

  public scoreDeltaAccumulator = 0;
  public countdownSeconds: number | null = null;
  public rushCrowdMultiplier = 1;
  public lastPointAward: { points: number; label: string; seq: number } | null = null;
  private pointSeq = 0;

  // Dynamic Challenge tracking
  private activeSegmentTargetIdx = -1;
  private segmentOverspeeded = false;
  private segmentStoppedAtMark = false;
  private segmentDoorOpened = false;
  private segmentDoorDwellSec = 0;
  private segmentDoorCompleted = false;
  private segmentMovingDoorFault = false;
  private wasAtStationIndex = -1;
  private segmentObjectives: MissionObjectiveView[] = [];
  private overspeedPenaltyCooldown = 0;

  // Career 6-Stage Tutorial tracking
  private tutorialStep = 1; // 1..6
  private cameraTested = false;
  private tractionReached20 = false;
  private announcementFired = false;
  private tutorialDoorOpenedAtStop = false;
  private tutorialDoorClosedAfterOpen = false;
  private tutorialFinished = false;

  // Training Module tracking
  private checks: TrainingCheckView[] = [];
  private errorLog: Array<{ reason: string; fix: string }> = [];
  private lastError: { reason: string; fix: string; seq: number } | null = null;
  private errorSeq = 0;
  private errorCooldown = 0;
  private cruiseStableSec = 0;
  private ebActivated = false;
  private ebReleased = false;
  private maxSpeedSeen = 0;
  private usedSmoothBrake = false;
  private stoppedCleanly = false;
  private openedAtStop = false;
  private announcedAtStop = false;
  private closedAfterOpen = false;
  private departedAfterService = false;
  private passedCurveSegment = false;
  private overspeedDuringTraining = false;

  // Schedule (Jadwal Perjalanan) tracking
  private scheduleTargets = new Map<number, number>();
  private scheduleStartHour = 8.2;
  private scheduleLastDeltaSec = 0;
  private scheduleOnTimeCount = 0;
  private scheduleTotalRecorded = 0;

  constructor(
    modeId: GameModeId,
    options?: {
      difficulty?: ChallengeDifficulty;
      careerMissionId?: string;
      trainingModuleId?: TrainingModuleId;
      totalStopsTarget?: number;
      nextStationIndex?: number;
      scheduleStopIndices?: number[];
      startClockHour?: number;
    },
  ) {
    this.modeId = modeId;
    this.difficulty = options?.difficulty ?? 'normal';
    this.challengeRule = CHALLENGE_DIFFICULTIES[this.difficulty];
    this.careerMission =
      CAREER_MISSIONS.find((m) => m.id === options?.careerMissionId) ?? CAREER_MISSIONS[0];
    this.trainingModule =
      TRAINING_MODULES.find((m) => m.id === options?.trainingModuleId) ?? TRAINING_MODULES[0];
    this.scheduleStartHour = options?.startClockHour ?? 8.2;

    if (options?.scheduleStopIndices && options.scheduleStopIndices.length > 0) {
      // ~85 real seconds per inter-station leg for authentic commuter schedule
      options.scheduleStopIndices.forEach((stIdx, legNum) => {
        this.scheduleTargets.set(stIdx, (legNum + 1) * 85);
      });
    }

    if (modeId === 'challenge') {
      const targetStops = Math.max(2, Math.min(4, options?.totalStopsTarget || 3));
      this.countdownSeconds = targetStops * this.challengeRule.countdownPerStopSec;
      this.rushCrowdMultiplier = this.challengeRule.rushCrowdMultiplier;
      this.initChallengeSegment(options?.nextStationIndex ?? 1);
    } else if (modeId === 'career') {
      this.countdownSeconds = this.careerMission.isTutorial ? null : this.careerMission.timeLimitSeconds;
    } else if (modeId === 'training') {
      this.initTrainingChecks();
    }
  }

  private randPoints(minP: number, maxP: number): number {
    return minP + Math.floor(Math.random() * (maxP - minP + 1));
  }

  private awardPoints(points: number, label: string): void {
    this.scoreDeltaAccumulator += points;
    this.pointSeq += 1;
    this.lastPointAward = { points, label, seq: this.pointSeq };
  }

  private pushTrainingError(reason: string, fix: string): void {
    if (this.errorCooldown > 0) return;
    this.errorCooldown = 3.2;
    this.errorSeq += 1;
    this.lastError = { reason, fix, seq: this.errorSeq };
    if (!this.errorLog.some((e) => e.reason === reason)) {
      this.errorLog.push({ reason, fix });
    }
  }

  private initChallengeSegment(targetStationIndex: number): void {
    this.activeSegmentTargetIdx = targetStationIndex;
    this.segmentOverspeeded = false;
    this.segmentStoppedAtMark = false;
    this.segmentDoorOpened = false;
    this.segmentDoorDwellSec = 0;
    this.segmentDoorCompleted = false;
    this.segmentMovingDoorFault = false;
    this.segmentObjectives = [
      { id: 'speed_clean', label: 'Patuhi batas kecepatan segmen', done: false },
      { id: 'stop_mark', label: `Berhenti presisi (≤ ${this.challengeRule.stopToleranceM.toFixed(1)} m)`, done: false },
      { id: 'door_service', label: `Buka & tutup pintu aman (${this.challengeRule.dwellSeconds} dtk)`, done: false },
    ];
  }

  private initTrainingChecks(): void {
    switch (this.trainingModule.id) {
      case 'accel_brake':
        this.checks = [
          { id: 'reach40', label: 'Capai kecepatan 40 km/j bertahap', passed: false },
          { id: 'smooth_brake', label: 'Gunakan rem bertahap (B1–B4)', passed: false },
          { id: 'clean_stop', label: 'Berhenti mulus tanpa Rem Darurat', passed: false },
        ];
        break;
      case 'speed_control':
        this.checks = [
          { id: 'cruise', label: 'Pertahankan 45–65 km/j selama 8 detik', passed: false },
          { id: 'no_overspeed', label: 'Bebas pelanggaran batas kecepatan', passed: true },
        ];
        break;
      case 'precision_stop':
        this.checks = [
          { id: 'enter_station', label: 'Masuk area peron stasiun', passed: false },
          { id: 'mark_stop', label: 'Berhenti ≤ 2.5 m dari marka PSD', passed: false },
        ];
        break;
      case 'door_procedure':
        this.checks = [
          { id: 'stop_full', label: 'Berhenti penuh di stasiun', passed: false },
          { id: 'open_door', label: 'Buka pintu setelah kereta diam', passed: false },
          { id: 'announce', label: 'Putar pengumuman stasiun (PA)', passed: false },
          { id: 'close_depart', label: 'Tutup pintu lalu berangkat aman', passed: false },
        ];
        break;
      case 'curve_tsr':
        this.checks = [
          { id: 'curve_speed', label: 'Melaju stabil melewati segmen jalur', passed: false },
          { id: 'tsr_compliant', label: 'Patuhi batas kecepatan tikungan/TSR', passed: true },
        ];
        break;
      case 'signal_emergency':
        this.checks = [
          { id: 'eb_test', label: 'Aktifkan Rem Darurat (EB)', passed: false },
          { id: 'eb_release', label: 'Lepas Rem Darurat setelah berhenti', passed: false },
          { id: 'green_go', label: 'Lanjutkan perjalanan saat sinyal hijau', passed: false },
        ];
        break;
    }
  }

  public notifyCameraSwitched(): void {
    this.cameraTested = true;
  }

  public notifyAnnouncement(): void {
    this.announcementFired = true;
    this.announcedAtStop = true;
  }

  public notifyMovingDoorAttempt(): void {
    if (this.modeId === 'challenge') {
      this.segmentMovingDoorFault = true;
      this.awardPoints(-this.challengeRule.movingDoorPenalty, 'Pelanggaran pintu bergerak');
    } else if (this.modeId === 'training') {
      this.pushTrainingError(
        'Mencoba membuka pintu saat kereta masih berjalan.',
        'Selalu pastikan speedometer 0 km/j terlebih dahulu sebelum menekan tombol Pintu.',
      );
    }
  }

  public notifyEmergencyBrake(): void {
    this.ebActivated = true;
    if (this.modeId === 'training' && this.trainingModule.id === 'accel_brake') {
      this.pushTrainingError(
        'Mengaktifkan Rem Darurat pada latihan pengereman halus.',
        'Gunakan takik rem bertahap B1–B3 lebih awal agar penumpang tetap nyaman.',
      );
    }
  }

  public recordScheduleStop(stationIdx: number, tripElapsedSec: number): { deltaSec: number; onTime: boolean } {
    const targetSec = this.scheduleTargets.get(stationIdx);
    if (typeof targetSec !== 'number') {
      return { deltaSec: 0, onTime: true };
    }
    const deltaSec = Math.round(tripElapsedSec - targetSec);
    const onTime = Math.abs(deltaSec) <= 45;
    this.scheduleLastDeltaSec = deltaSec;
    this.scheduleTotalRecorded += 1;
    if (onTime) {
      this.scheduleOnTimeCount += 1;
      if (this.modeId === 'schedule') {
        this.awardPoints(85, 'Tiba Tepat Jadwal');
      }
    } else if (this.modeId === 'schedule') {
      this.awardPoints(-25, deltaSec > 0 ? 'Terlambat Jadwal' : 'Terlalu Cepat Jadwal');
    }
    return { deltaSec, onTime };
  }

  public getScheduleView(
    nextStationIdx: number,
    tripElapsedSec: number,
  ): { targetClock: string | null; deltaSec: number; onTimeStopsCount: number } {
    const targetSec = this.scheduleTargets.get(nextStationIdx);
    if (typeof targetSec !== 'number') {
      return {
        targetClock: null,
        deltaSec: this.scheduleLastDeltaSec,
        onTimeStopsCount: this.scheduleOnTimeCount,
      };
    }
    // Engine advances sim clock at dt * 0.008 hr/sec, display commuter target using real-time minute estimate
    const targetClock = formatClock(this.scheduleStartHour + (targetSec * 0.008));
    const liveDelta = Math.round(tripElapsedSec - targetSec);
    return {
      targetClock,
      deltaSec: this.modeId === 'schedule' ? liveDelta : this.scheduleLastDeltaSec,
      onTimeStopsCount: this.scheduleOnTimeCount,
    };
  }

  public step(input: MissionStepInput): void {
    const { dt } = input;
    this.overspeedPenaltyCooldown = Math.max(0, this.overspeedPenaltyCooldown - dt);
    this.errorCooldown = Math.max(0, this.errorCooldown - dt);

    if (this.countdownSeconds !== null) {
      this.countdownSeconds = Math.max(0, this.countdownSeconds - dt);
    }

    if (this.modeId === 'challenge') {
      this.stepChallenge(input);
    } else if (this.modeId === 'career') {
      this.stepCareerTutorial(input);
    } else if (this.modeId === 'training') {
      this.stepTraining(input);
    }
  }

  private stepChallenge(input: MissionStepInput): void {
    const rule = this.challengeRule;
    if (input.overspeed || input.speedKmh > input.speedLimitKmh + rule.speedToleranceKmh) {
      this.segmentOverspeeded = true;
      if (this.overspeedPenaltyCooldown <= 0) {
        this.overspeedPenaltyCooldown = 4.5;
        this.awardPoints(-rule.overspeedPenalty, 'Penalti Overspeed');
      }
      if (this.segmentObjectives[0]) this.segmentObjectives[0].failed = true;
    }

    // Detect station overrun: left station zone after entering without stopping properly
    if (
      this.wasAtStationIndex === this.activeSegmentTargetIdx &&
      input.atStationIndex === -1 &&
      !this.segmentStoppedAtMark
    ) {
      if (this.segmentObjectives[1]) this.segmentObjectives[1].failed = true;
      this.awardPoints(-rule.overrunPenalty, 'Overrun melewati stasiun');
      this.initChallengeSegment(input.nextStationIndex);
    }
    this.wasAtStationIndex = input.atStationIndex;

    if (input.atStationIndex === this.activeSegmentTargetIdx && input.speedKmh < 0.7) {
      if (!this.segmentStoppedAtMark) {
        const err = Math.abs(input.stationAlignmentMeters);
        if (err <= rule.stopToleranceM) {
          this.segmentStoppedAtMark = true;
          const pts =
            this.randPoints(rule.minPointPerTask, rule.maxPointPerTask) +
            (err <= 1.2 ? 8 : 0);
          if (this.segmentObjectives[1]) {
            this.segmentObjectives[1].done = true;
            this.segmentObjectives[1].points = pts;
          }
          if (!this.segmentOverspeeded && this.segmentObjectives[0]) {
            const spdPts = this.randPoints(rule.minPointPerTask, Math.round(rule.maxPointPerTask * 0.85));
            this.segmentObjectives[0].done = true;
            this.segmentObjectives[0].points = spdPts;
            this.awardPoints(pts + spdPts, 'Henti Presisi & Patuh Batas');
          } else {
            this.awardPoints(pts, 'Henti Presisi di Marka');
          }
        } else if (this.segmentObjectives[1] && !this.segmentObjectives[1].failed) {
          this.segmentObjectives[1].failed = true;
          this.awardPoints(-rule.overrunPenalty, `Henti melenceng (${err.toFixed(1)} m)`);
        }
      }

      if (input.doorState === 'open') {
        this.segmentDoorOpened = true;
        this.segmentDoorDwellSec += input.dt;
      }

      if (
        this.segmentDoorOpened &&
        !this.segmentDoorCompleted &&
        input.doorState === 'closed' &&
        this.segmentDoorDwellSec >= Math.max(3.5, rule.dwellSeconds * 0.5)
      ) {
        this.segmentDoorCompleted = true;
        const pts = this.randPoints(rule.minPointPerTask, rule.maxPointPerTask) + (this.segmentMovingDoorFault ? -8 : 5);
        if (this.segmentObjectives[2]) {
          this.segmentObjectives[2].done = true;
          this.segmentObjectives[2].points = Math.max(10, pts);
        }
        this.awardPoints(Math.max(10, pts), 'Pelayanan Pintu Tuntas');
      }
    }

    // Advance dynamic segment objective chain smoothly after leaving serviced station
    if (
      this.segmentDoorCompleted &&
      input.atStationIndex === -1 &&
      input.nextStationIndex !== this.activeSegmentTargetIdx
    ) {
      this.initChallengeSegment(input.nextStationIndex);
    }
  }

  private stepCareerTutorial(input: MissionStepInput): void {
    if (!this.careerMission.isTutorial || this.tutorialFinished) return;
    if (input.cameraMode !== 'driver' || input.cameraOffsetActive) {
      this.cameraTested = true;
    }

    switch (this.tutorialStep) {
      case 1:
        if (this.cameraTested) {
          this.tutorialStep = 2;
          this.awardPoints(25, 'Tahap 1 Selesai: Kabin');
        }
        break;
      case 2:
        if (input.lightsOn && !input.emergencyBrake && input.doorState === 'closed') {
          this.tutorialStep = 3;
          this.awardPoints(30, 'Tahap 2 Selesai: Persiapan');
        }
        break;
      case 3:
        if (input.notch > 0 && input.speedKmh >= 20) {
          this.tractionReached20 = true;
        }
        if (this.tractionReached20) {
          this.tutorialStep = 4;
          this.awardPoints(35, 'Tahap 3 Selesai: Kereta Melaju');
        }
        break;
      case 4:
        if (input.atStationIndex >= 0 && input.speedKmh < 0.8 && input.stopsCompleted >= 1) {
          this.tutorialStep = 5;
          this.awardPoints(45, 'Tahap 4 Selesai: Tiba di Stasiun');
        }
        break;
      case 5:
        if (input.atStationIndex >= 0 && input.doorState === 'open') {
          this.tutorialDoorOpenedAtStop = true;
        }
        if (
          this.tutorialDoorOpenedAtStop &&
          this.announcementFired &&
          input.doorState === 'closed'
        ) {
          this.tutorialDoorClosedAfterOpen = true;
        }
        if (this.tutorialDoorClosedAfterOpen) {
          this.tutorialStep = 6;
          this.awardPoints(50, 'Tahap 5 Selesai: Layanan Penumpang');
        }
        break;
      case 6:
        if (input.stopsCompleted >= 2 && input.speedKmh < 0.8) {
          this.tutorialFinished = true;
          this.awardPoints(100, 'Tutorial 6 Tahap Lulus!');
        }
        break;
    }
  }

  private stepTraining(input: MissionStepInput): void {
    this.maxSpeedSeen = Math.max(this.maxSpeedSeen, input.speedKmh);
    if (input.overspeed) {
      this.overspeedDuringTraining = true;
      this.pushTrainingError(
        `Melebihi batas kecepatan jalur (${Math.round(input.speedKmh)} > ${input.speedLimitKmh} km/j).`,
        'Segera turunkan tuas ke N atau B1–B2 sebelum mendekati batas atau zona lengkung.',
      );
    }

    switch (this.trainingModule.id) {
      case 'accel_brake':
        if (this.maxSpeedSeen >= 40) this.checks[0].passed = true;
        if (input.notch < 0 && !input.emergencyBrake && input.speedKmh > 6) this.usedSmoothBrake = true;
        if (this.usedSmoothBrake) this.checks[1].passed = true;
        if (this.maxSpeedSeen >= 40 && this.usedSmoothBrake && input.speedKmh < 0.6 && !input.emergencyBrake) {
          this.stoppedCleanly = true;
        }
        if (this.stoppedCleanly) this.checks[2].passed = true;
        break;

      case 'speed_control':
        if (!input.overspeed && input.speedKmh >= 45 && input.speedKmh <= 65) {
          this.cruiseStableSec += input.dt;
        }
        if (this.cruiseStableSec >= 8) this.checks[0].passed = true;
        if (this.overspeedDuringTraining) {
          this.checks[1].passed = false;
          this.checks[1].failed = true;
        }
        break;

      case 'precision_stop':
        if (input.atStationIndex >= 0) this.checks[0].passed = true;
        if (input.atStationIndex >= 0 && input.speedKmh < 0.7) {
          const err = Math.abs(input.stationAlignmentMeters);
          if (err <= 2.5) {
            this.checks[1].passed = true;
          } else {
            this.checks[1].failed = true;
            this.pushTrainingError(
              `Titik berhenti masih meleset ${err.toFixed(1)} m dari marka PSD.`,
              'Mulai kurangi kecepatan ke ≤ 30 km/j sekitar 160 m sebelum peron lalu posisikan dengan B1/B2.',
            );
          }
        }
        break;

      case 'door_procedure':
        if (input.atStationIndex >= 0 && input.speedKmh < 0.6) {
          this.checks[0].passed = true;
          if (input.doorState === 'open') this.openedAtStop = true;
          if (this.openedAtStop) this.checks[1].passed = true;
          if (this.announcedAtStop) this.checks[2].passed = true;
          if (this.openedAtStop && this.announcedAtStop && input.doorState === 'closed') {
            this.closedAfterOpen = true;
          }
        }
        if (this.closedAfterOpen && input.speedKmh > 10) {
          this.departedAfterService = true;
          this.checks[3].passed = true;
        }
        break;

      case 'curve_tsr':
        if (input.speedKmh >= 35 && input.stopsCompleted >= 1) this.passedCurveSegment = true;
        if (this.passedCurveSegment) this.checks[0].passed = true;
        if (this.overspeedDuringTraining) {
          this.checks[1].passed = false;
          this.checks[1].failed = true;
        }
        break;

      case 'signal_emergency':
        if (this.ebActivated) this.checks[0].passed = true;
        if (this.ebActivated && !input.emergencyBrake && input.speedKmh < 1) this.ebReleased = true;
        if (this.ebReleased) this.checks[1].passed = true;
        if (this.ebReleased && input.signalAspect === 'green' && input.speedKmh > 15) {
          this.checks[2].passed = true;
        }
        break;
    }
  }

  public getTutorialStageView(): TutorialStageView | null {
    if (this.modeId !== 'career' || !this.careerMission.isTutorial) return null;
    const stages: Array<{ title: string; instruction: string; hint: string }> = [
      {
        title: 'Tahap 1: Pengenalan Kabin & Kamera',
        instruction: 'Uji sudut pandang dengan mengganti kamera atau menggeser layar kabin.',
        hint: 'Tekan tombol Kamera di panel kontrol atau seret layar ke kiri/kanan.',
      },
      {
        title: 'Tahap 2: Persiapan Berangkat',
        instruction: 'Pastikan Lampu Utama menyala, Rem Darurat lepas, dan pintu tertutup.',
        hint: 'Cek tombol Lampu (harus menyala) dan indikator EB tidak aktif.',
      },
      {
        title: 'Tahap 3: Menjalankan Kereta',
        instruction: 'Geser tuas daya ke P1–P4 dan capai kecepatan minimal 20 km/j.',
        hint: 'Tekan +P pada HUD atau tombol W / Panah Atas di keyboard.',
      },
      {
        title: 'Tahap 4: Memasuki Stasiun',
        instruction: 'Kurangi daya, gunakan rem bertahap B1–B4, dan berhenti penuh di stasiun berikutnya.',
        hint: 'Pantau jarak stasiun di kiri atas lalu tekan -B secara halus sebelum peron.',
      },
      {
        title: 'Tahap 5: Pelayanan Penumpang',
        instruction: 'Buka pintu saat berhenti, putar pengumuman (PA), lalu tutup pintu kembali.',
        hint: 'Tekan Buka Pintu → Suara PA → Tutup Pintu sebelum berangkat.',
      },
      {
        title: 'Tahap 6: Penyelesaian Tugas',
        instruction: 'Jalankan kereta menuju stasiun berikutnya untuk menuntaskan tugas dinas.',
        hint: 'Naikkan tuas daya +P hingga melaju dan berhenti aman di stasiun tujuan.',
      },
    ];
    const curr = stages[Math.min(stages.length - 1, Math.max(0, this.tutorialStep - 1))];
    return {
      step: this.tutorialStep,
      total: 6,
      title: curr.title,
      instruction: curr.instruction,
      hint: curr.hint,
      completed: this.tutorialFinished,
    };
  }

  public getTrainingStateView(): TrainingStateView | null {
    if (this.modeId !== 'training') return null;
    const passed = this.checks.filter((c) => c.passed && !c.failed).length;
    const score = this.checks.length > 0 ? Math.round((passed / this.checks.length) * 100) : 100;
    return {
      moduleId: this.trainingModule.id,
      moduleTitle: this.trainingModule.title,
      objectiveText: this.trainingModule.objectiveText,
      checks: this.checks.map((c) => ({ ...c })),
      competencyScore: Math.max(0, score - this.errorLog.length * 8),
      lastError: this.lastError,
    };
  }

  public getActiveTitle(): string | null {
    if (this.modeId === 'challenge') return `Tantangan · ${this.challengeRule.label}`;
    if (this.modeId === 'career') return this.careerMission.title;
    if (this.modeId === 'schedule') return 'Jadwal Perjalanan · Margin ±45 dtk';
    if (this.modeId === 'training') return `Pelatihan · ${this.trainingModule.title}`;
    return null;
  }

  public getObjectivesView(): MissionObjectiveView[] {
    if (this.modeId === 'challenge') return this.segmentObjectives;
    if (this.modeId === 'schedule') {
      return [
        {
          id: 'schedule_punctuality',
          label: `Tepat waktu di tiap stasiun (${this.scheduleOnTimeCount}/${Math.max(1, this.scheduleTotalRecorded)} tepat)`,
          done: this.scheduleTotalRecorded > 0 && this.scheduleOnTimeCount === this.scheduleTotalRecorded,
        },
      ];
    }
    if (this.modeId === 'career' && !this.careerMission.isTutorial) {
      return [
        {
          id: 'target_stops',
          label: this.careerMission.subtitle,
          done: false,
        },
      ];
    }
    return [];
  }

  public getCompletedTutorialStages(): number {
    if (this.modeId !== 'career' || !this.careerMission.isTutorial) return 0;
    return this.tutorialFinished ? 6 : Math.max(0, this.tutorialStep - 1);
  }

  public enrichResult(base: MissionResult): MissionResult {
    const out: MissionResult = { ...base };
    if (this.scheduleTotalRecorded > 0) {
      out.onTimeStops = this.scheduleOnTimeCount;
      out.punctualityPercent = Math.round(
        (this.scheduleOnTimeCount / this.scheduleTotalRecorded) * 100,
      );
    }
    if (this.modeId === 'schedule') {
      out.xpEarned = Math.max(55, Math.round(base.stopsCompleted * 40 + (out.punctualityPercent ?? 80) * 1.1));
      if ((out.punctualityPercent ?? 0) === 100 && base.stopsCompleted >= 2) {
        out.badgeUnlocked = 'Tepat Jadwal 100%';
      }
    } else if (this.modeId === 'challenge') {
      out.difficulty = this.difficulty;
      if (this.countdownSeconds !== null && this.countdownSeconds > 30 && base.stopsCompleted >= 2) {
        out.score += 65;
      }
    } else if (this.modeId === 'career') {
      out.careerMissionTitle = this.careerMission.title;
      out.xpEarned = Math.max(40, Math.round(base.stopsCompleted * 45 + (base.score > 900 ? 90 : 35)));
      if ((this.careerMission.isTutorial && this.tutorialFinished) || base.stopsCompleted >= this.careerMission.targetStops) {
        out.badgeUnlocked = this.careerMission.badgeReward;
      }
    } else if (this.modeId === 'training') {
      const passedCount = this.checks.filter((c) => c.passed && !c.failed).length;
      const competencyScore = Math.max(
        0,
        Math.round((passedCount / Math.max(1, this.checks.length)) * 100) - this.errorLog.length * 8,
      );
      const strengths = this.checks.filter((c) => c.passed && !c.failed).map((c) => c.label);
      const improvements = this.checks.filter((c) => !c.passed || c.failed).map((c) => `Perbaiki: ${c.label}`);
      out.trainingReport = {
        moduleTitle: this.trainingModule.title,
        competencyScore,
        passedCount,
        totalChecks: this.checks.length,
        strengths: strengths.length > 0 ? strengths : ['Penguasaan dasar kontrol kabin terjaga.'],
        improvements: improvements.length > 0 ? improvements : ['Pertahankan kedisiplinan kecepatan dan titik henti.'],
        errorsEncountered: this.errorLog,
      };
    }
    return out;
  }
}
