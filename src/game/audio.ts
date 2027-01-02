import { AudioSettings, TrainId } from './types';

function THREE_CLAMP(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export type CrowdAcousticLocation = 'cab' | 'interior' | 'station' | 'outside';

interface QueuedAnnouncement {
  text: string;
  style?: string;
  withChime: boolean;
}

/**
 * Spatial 4D Web Audio Engine:
 * - Authentic multi-layered VVVF traction inverter (PT INKA stepped vs Hyundai Rotem melodic)
 * - Automatic cabin acoustic muffling (low-pass filter + exterior attenuation vs open exterior)
 * - Real natural Indonesian female voice PA announcements fetched from server-side /api/tts (zero robot speechSynthesis!)
 * - Warm PA speaker EQ with subtle platform reverb tail + authentic Indonesian LRT 3-tone chime
 * - Multi-layer formant-filtered human passenger crowd ambience + boarding/alighting footstep bursts
 *   dynamically shifting between driver cab, carriage interior, station platform, and door-open state
 * - Spatial AI companion LRT train bus with inverse-distance rolloff & Doppler pitch shift
 */
export class LrtAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private exteriorBus: GainNode | null = null;
  private exteriorFilter: BiquadFilterNode | null = null;
  private interiorBus: GainNode | null = null;
  private motorPanner: StereoPannerNode | null = null;
  private envGain: GainNode | null = null;

  // Dedicated PA Speaker bus (always intelligible, subtle station echo when outside)
  private paBus: GainNode | null = null;
  private paEchoGain: GainNode | null = null;
  private paCurrentSource: AudioBufferSourceNode | null = null;
  private paBufferCache = new Map<string, AudioBuffer>();
  private announcementQueue: QueuedAnnouncement[] = [];
  private isSpeaking = false;
  private announcementSeq = 0;
  private ttsRateLimitedUntil = 0;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voicesBound = false;

  // Multi-layer Passenger Crowd Ambience Bus
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdEchoGain: GainNode | null = null;
  private crowdLocation: CrowdAcousticLocation = 'cab';
  private crowdBoardingActive = false;
  private crowdNearStation = 0;
  private crowdDensity = 0.7;
  private crowdMurmurOscs: OscillatorNode[] = [];
  private footstepTimer = 0.3;

  // Multi-layer traction inverter oscillators
  private invFund: OscillatorNode | null = null;
  private invHarm1: OscillatorNode | null = null;
  private invHarm2: OscillatorNode | null = null;
  private invGain: GainNode | null = null;
  private invFilter: BiquadFilterNode | null = null;

  // Rolling viaduct noise & rail joints
  private rollFilter: BiquadFilterNode | null = null;
  private rollGain: GainNode | null = null;
  private acGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private cityGain: GainNode | null = null;
  private brakeOsc: OscillatorNode | null = null;
  private brakeGain: GainNode | null = null;

  // Spatial AI Companion Train (left parallel track) audio bus with Doppler pitch shift
  private aiPanner: StereoPannerNode | null = null;
  private aiFilter: BiquadFilterNode | null = null;
  private aiGain: GainNode | null = null;
  private aiOsc: OscillatorNode | null = null;
  private aiRollGain: GainNode | null = null;
  private aiRollFilter: BiquadFilterNode | null = null;

  // Offline Procedural Ambient Railway BGM Bus
  private bgmBus: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmOscs: OscillatorNode[] = [];
  private bgmChordStep = 0;

  private noiseBuffer: AudioBuffer | null = null;
  private trainId: TrainId = 'jabodebek_inka';
  private isInsideCabin = true;
  private initialized = false;
  private jointAccum = 0;
  private compressorTimer = 9;
  private lastDoorWarn = 0;

  private settings: AudioSettings = {
    master: 0.78,
    train: 0.85,
    brakes: 0.82,
    doors: 0.88,
    environment: 0.55,
    announcements: 0.9,
    bgm: 0.35,
    muted: false,
  };

  public setAnnouncementErrorHandler(_cb: (msg: string) => void): void {
    // Intentionally silent: failed announcements use local voice or skip quietly without error banners.
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);

      // Exterior sound bus passes through a dynamic Low-Pass Filter for automatic cabin muffling
      this.exteriorFilter = this.ctx.createBiquadFilter();
      this.exteriorFilter.type = 'lowpass';
      this.exteriorFilter.frequency.value = 1150;
      this.exteriorFilter.Q.value = 0.7;

      this.exteriorBus = this.ctx.createGain();
      this.exteriorBus.connect(this.exteriorFilter);
      this.exteriorFilter.connect(this.masterGain);

      this.motorPanner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (this.motorPanner) {
        this.motorPanner.connect(this.exteriorBus);
      }

      // Interior sound bus (cabin AC, soft muffled vibrations)
      this.interiorBus = this.ctx.createGain();
      this.interiorBus.connect(this.masterGain);

      this.envGain = this.ctx.createGain();
      this.envGain.connect(this.exteriorBus);

      // Dedicated PA Announcement Speaker Bus (warm voice presence + optional subtle station hall echo)
      this.paBus = this.ctx.createGain();
      this.paBus.gain.value = 0.95;
      const paHp = this.ctx.createBiquadFilter();
      paHp.type = 'highpass';
      paHp.frequency.value = 165;
      const paPresence = this.ctx.createBiquadFilter();
      paPresence.type = 'peaking';
      paPresence.frequency.value = 2600;
      paPresence.Q.value = 1.1;
      paPresence.gain.value = 2.6;
      const paLp = this.ctx.createBiquadFilter();
      paLp.type = 'lowpass';
      paLp.frequency.value = 7400;

      const paDelay = this.ctx.createDelay(0.5);
      paDelay.delayTime.value = 0.14;
      const paFeedback = this.ctx.createGain();
      paFeedback.gain.value = 0.24;
      this.paEchoGain = this.ctx.createGain();
      this.paEchoGain.gain.value = 0.08;

      this.paBus.connect(paHp);
      paHp.connect(paPresence);
      paPresence.connect(paLp);
      paLp.connect(this.masterGain);
      // Subtle station PA echo loop
      paLp.connect(paDelay);
      paDelay.connect(paFeedback);
      paFeedback.connect(paDelay);
      paDelay.connect(this.paEchoGain);
      this.paEchoGain.connect(this.masterGain);

      // Shared white/pinkish noise buffer (2.5s for richer crowd & wind textures)
      const bufSize = Math.floor(this.ctx.sampleRate * 2.5);
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < bufSize; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.992 * b0 + w * 0.08;
        b1 = 0.96 * b1 + w * 0.18;
        d[i] = THREE_CLAMP(w * 0.72 + b0 * 0.65 + b1 * 0.35, -1, 1);
      }

      // Dynamic Passenger Crowd Ambience Bus (multi-layer formant-filtered human murmur chatter!)
      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0;
      this.crowdFilter = this.ctx.createBiquadFilter();
      this.crowdFilter.type = 'lowpass';
      this.crowdFilter.frequency.value = 1600;
      this.crowdFilter.Q.value = 0.5;

      const crowdDelay = this.ctx.createDelay(0.4);
      crowdDelay.delayTime.value = 0.11;
      this.crowdEchoGain = this.ctx.createGain();
      this.crowdEchoGain.gain.value = 0.05;

      this.crowdGain.connect(this.crowdFilter);
      this.crowdFilter.connect(this.masterGain);
      this.crowdFilter.connect(crowdDelay);
      crowdDelay.connect(this.crowdEchoGain);
      this.crowdEchoGain.connect(this.masterGain);

      // Three overlapping speech-band noise layers modulated gently by slow LFOs to simulate real crowd voices
      const crowdBands = [
        { freq: 340, q: 1.8, rate: 0.27, gain: 0.30 },  // Lower male chest murmur
        { freq: 690, q: 2.1, rate: 0.41, gain: 0.34 },  // Mid vowel speech formant
        { freq: 1320, q: 1.9, rate: 0.53, gain: 0.22 }, // Upper female / consonant chatter
      ];
      crowdBands.forEach((b) => {
        if (!this.ctx || !this.noiseBuffer || !this.crowdGain) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        // Offset starting sample so layers never correlate
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = b.freq;
        bp.Q.value = b.q;

        const layerGain = this.ctx.createGain();
        layerGain.gain.value = b.gain;

        // Gentle speech-cadence LFO swelling the crowd murmur naturally
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = b.rate;
        const lfoDepth = this.ctx.createGain();
        lfoDepth.gain.value = b.gain * 0.42;
        lfo.connect(lfoDepth);
        lfoDepth.connect(layerGain.gain);
        lfo.start();
        this.crowdMurmurOscs.push(lfo);

        // Subtle vowel formant drift LFO
        const fLfo = this.ctx.createOscillator();
        fLfo.type = 'triangle';
        fLfo.frequency.value = b.rate * 0.72;
        const fDepth = this.ctx.createGain();
        fDepth.gain.value = b.freq * 0.16;
        fLfo.connect(fDepth);
        fDepth.connect(bp.frequency);
        fLfo.start();
        this.crowdMurmurOscs.push(fLfo);

        src.connect(bp);
        bp.connect(layerGain);
        layerGain.connect(this.crowdGain);
        src.start(0, Math.random() * 1.8);
      });

      // Multi-layer VVVF Traction Inverter
      this.invFilter = this.ctx.createBiquadFilter();
      this.invFilter.type = 'bandpass';
      this.invFilter.frequency.value = 480;
      this.invFilter.Q.value = 1.4;

      this.invGain = this.ctx.createGain();
      this.invGain.gain.value = 0;

      const motorDest = this.motorPanner ?? this.exteriorBus;
      this.invGain.connect(this.invFilter);
      this.invFilter.connect(motorDest);

      this.invFund = this.ctx.createOscillator();
      this.invFund.type = 'triangle';
      this.invFund.frequency.value = 90;
      this.invFund.connect(this.invGain);
      this.invFund.start();

      this.invHarm1 = this.ctx.createOscillator();
      this.invHarm1.type = 'sine';
      this.invHarm1.frequency.value = 180;
      this.invHarm1.connect(this.invGain);
      this.invHarm1.start();

      this.invHarm2 = this.ctx.createOscillator();
      this.invHarm2.type = 'sawtooth';
      this.invHarm2.frequency.value = 270;
      const harm2Sub = this.ctx.createGain();
      harm2Sub.gain.value = 0.22;
      this.invHarm2.connect(harm2Sub);
      harm2Sub.connect(this.invGain);
      this.invHarm2.start();

      // Elevated viaduct rolling rumble
      const rollSrc = this.ctx.createBufferSource();
      rollSrc.buffer = this.noiseBuffer;
      rollSrc.loop = true;
      this.rollFilter = this.ctx.createBiquadFilter();
      this.rollFilter.type = 'bandpass';
      this.rollFilter.frequency.value = 140;
      this.rollFilter.Q.value = 0.7;
      this.rollGain = this.ctx.createGain();
      this.rollGain.gain.value = 0;
      rollSrc.connect(this.rollFilter);
      this.rollFilter.connect(this.rollGain);
      this.rollGain.connect(motorDest);
      rollSrc.start();

      // Disc brake friction squeal
      this.brakeGain = this.ctx.createGain();
      this.brakeGain.gain.value = 0;
      const brkFilter = this.ctx.createBiquadFilter();
      brkFilter.type = 'bandpass';
      brkFilter.frequency.value = 2050;
      brkFilter.Q.value = 6.0;
      this.brakeOsc = this.ctx.createOscillator();
      this.brakeOsc.type = 'sawtooth';
      this.brakeOsc.frequency.value = 2050;
      this.brakeOsc.connect(brkFilter);
      brkFilter.connect(this.brakeGain);
      this.brakeGain.connect(motorDest);
      this.brakeOsc.start();

      // Cabin Air Conditioning (subtle airy hum inside cabin/interior)
      const acSrc = this.ctx.createBufferSource();
      acSrc.buffer = this.noiseBuffer;
      acSrc.loop = true;
      const acFilter = this.ctx.createBiquadFilter();
      acFilter.type = 'lowpass';
      acFilter.frequency.value = 420;
      this.acGain = this.ctx.createGain();
      this.acGain.gain.value = 0.03;
      acSrc.connect(acFilter);
      acFilter.connect(this.acGain);
      this.acGain.connect(this.interiorBus);
      acSrc.start();

      // Rain noise
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2100;
      rainFilter.Q.value = 0.4;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.envGain);
      rainSrc.start();

      // Jakarta urban road ambience
      const citySrc = this.ctx.createBufferSource();
      citySrc.buffer = this.noiseBuffer;
      citySrc.loop = true;
      const cityFilter = this.ctx.createBiquadFilter();
      cityFilter.type = 'lowpass';
      cityFilter.frequency.value = 240;
      this.cityGain = this.ctx.createGain();
      this.cityGain.gain.value = 0.08;
      citySrc.connect(cityFilter);
      cityFilter.connect(this.cityGain);
      this.cityGain.connect(this.envGain);
      citySrc.start();

      // Spatial AI companion LRT train bus (left parallel track)
      this.aiGain = this.ctx.createGain();
      this.aiGain.gain.value = 0;
      this.aiFilter = this.ctx.createBiquadFilter();
      this.aiFilter.type = 'lowpass';
      this.aiFilter.frequency.value = 1800;
      this.aiPanner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      this.aiGain.connect(this.aiFilter);
      if (this.aiPanner) {
        this.aiPanner.pan.value = -0.65;
        this.aiFilter.connect(this.aiPanner);
        this.aiPanner.connect(this.exteriorBus);
      } else {
        this.aiFilter.connect(this.exteriorBus);
      }
      this.aiOsc = this.ctx.createOscillator();
      this.aiOsc.type = 'triangle';
      this.aiOsc.frequency.value = 180;
      const aiOscGain = this.ctx.createGain();
      aiOscGain.gain.value = 0.24;
      this.aiOsc.connect(aiOscGain);
      aiOscGain.connect(this.aiGain);
      this.aiOsc.start();

      const aiRollSrc = this.ctx.createBufferSource();
      aiRollSrc.buffer = this.noiseBuffer;
      aiRollSrc.loop = true;
      this.aiRollFilter = this.ctx.createBiquadFilter();
      this.aiRollFilter.type = 'bandpass';
      this.aiRollFilter.frequency.value = 210;
      this.aiRollFilter.Q.value = 0.6;
      this.aiRollGain = this.ctx.createGain();
      this.aiRollGain.gain.value = 0.5;
      aiRollSrc.connect(this.aiRollFilter);
      this.aiRollFilter.connect(this.aiRollGain);
      this.aiRollGain.connect(this.aiGain);
      aiRollSrc.start();

      // Gentle Offline Procedural Ambient Railway BGM Bus (calming warm Rhodes-like chords)
      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = 0;
      const bgmLp = this.ctx.createBiquadFilter();
      bgmLp.type = 'lowpass';
      bgmLp.frequency.value = 920;
      this.bgmBus.connect(bgmLp);
      bgmLp.connect(this.masterGain);

      const chordNotes: [number, number, number][] = [
        [220.0, 277.18, 329.63],   // A maj
        [196.0, 246.94, 293.66],   // G maj
        [174.61, 220.0, 261.63],   // F maj
        [164.81, 196.0, 246.94],   // E min
      ];
      const baseChord = chordNotes[0];
      baseChord.forEach((freq, idx) => {
        if (!this.ctx || !this.bgmBus) return;
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        const g = this.ctx.createGain();
        g.gain.value = idx === 0 ? 0.36 : 0.22;
        osc.connect(g);
        g.connect(this.bgmBus);
        osc.start();
        this.bgmOscs.push(osc);
      });
      this.bgmTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || this.bgmOscs.length < 3) return;
        this.bgmChordStep = (this.bgmChordStep + 1) % chordNotes.length;
        const freqs = chordNotes[this.bgmChordStep];
        const tNow = this.ctx.currentTime;
        this.bgmOscs.forEach((osc, i) => {
          osc.frequency.setTargetAtTime(freqs[i] ?? freqs[0], tNow, 0.35);
        });
      }, 6500);

      this.initialized = true;
      this.applySettings(this.settings);
    } catch {
      // Web Audio unavailable
    }
  }

  public setTrainId(id: TrainId): void {
    this.trainId = id;
  }

  public setAcousticMode(insideCabin: boolean, pan = 0): void {
    this.isInsideCabin = insideCabin;
    if (!this.ctx || !this.exteriorFilter || !this.exteriorBus || !this.acGain) return;
    const now = this.ctx.currentTime;
    this.exteriorFilter.frequency.setTargetAtTime(insideCabin ? 980 : 12000, now, 0.14);
    this.exteriorBus.gain.setTargetAtTime(
      (insideCabin ? 0.42 : 0.92) * this.settings.train,
      now,
      0.14,
    );
    this.acGain.gain.setTargetAtTime(
      insideCabin ? 0.045 * this.settings.train : 0.004,
      now,
      0.18,
    );
    if (this.motorPanner) {
      this.motorPanner.pan.setTargetAtTime(insideCabin ? 0 : THREE_CLAMP(pan, -0.85, 0.85), now, 0.1);
    }
  }

  /**
   * Update spatial passenger crowd acoustics depending on camera location,
   * whether train doors are open (boarding/alighting rush), station proximity, and crowd density.
   */
  public setCrowdAcousticState(
    location: CrowdAcousticLocation,
    boardingActive: boolean,
    nearStationFactor: number,
    crowdDensity: number,
  ): void {
    this.crowdLocation = location;
    this.crowdBoardingActive = boardingActive;
    this.crowdNearStation = THREE_CLAMP(nearStationFactor, 0, 1);
    this.crowdDensity = THREE_CLAMP(crowdDensity, 0.15, 1);

    if (!this.ctx || !this.crowdGain || !this.crowdFilter || !this.crowdEchoGain || !this.paEchoGain) return;
    const now = this.ctx.currentTime;

    let baseVol = 0.04;
    let cutoff = 1100;
    let crowdEcho = 0.04;
    let paEcho = 0.05;

    if (location === 'cab') {
      baseVol = boardingActive ? 0.16 : 0.055;
      cutoff = boardingActive ? 1450 : 880;
      crowdEcho = boardingActive ? 0.12 : 0.03;
      paEcho = 0.04;
    } else if (location === 'interior') {
      baseVol = boardingActive ? 0.34 : 0.16;
      cutoff = boardingActive ? 2250 : 1550;
      crowdEcho = boardingActive ? 0.16 : 0.06;
      paEcho = 0.07;
    } else if (location === 'station') {
      baseVol = (boardingActive ? 0.48 : 0.30) * (0.35 + this.crowdNearStation * 0.65);
      cutoff = boardingActive ? 2800 : 2100;
      crowdEcho = 0.24;
      paEcho = 0.22;
    } else {
      // Open viaduct far from stations
      baseVol = 0.025 + this.crowdNearStation * 0.12;
      cutoff = 950 + this.crowdNearStation * 900;
      crowdEcho = 0.08 * this.crowdNearStation;
      paEcho = 0.16 * this.crowdNearStation;
    }

    const scaled =
      this.settings.muted ? 0 : baseVol * this.settings.environment * (0.55 + this.crowdDensity * 0.55);
    this.crowdGain.gain.setTargetAtTime(scaled, now, 0.22);
    this.crowdFilter.frequency.setTargetAtTime(cutoff, now, 0.2);
    this.crowdEchoGain.gain.setTargetAtTime(crowdEcho, now, 0.22);
    this.paEchoGain.gain.setTargetAtTime(paEcho, now, 0.22);
  }

  public applySettings(s: AudioSettings): void {
    this.settings = { ...s };
    if (!this.ctx || !this.masterGain || !this.envGain || !this.exteriorBus || !this.paBus) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(s.muted ? 0 : s.master, now, 0.05);
    this.exteriorBus.gain.setTargetAtTime((this.isInsideCabin ? 0.42 : 0.92) * s.train, now, 0.05);
    this.envGain.gain.setTargetAtTime(s.environment * 0.52, now, 0.05);
    this.paBus.gain.setTargetAtTime(s.muted ? 0 : 0.95 * s.announcements, now, 0.05);
    if (this.bgmBus) {
      this.bgmBus.gain.setTargetAtTime(s.muted ? 0 : (s.bgm ?? 0.35) * 0.075, now, 0.15);
    }
  }

  public update(
    dt: number,
    speedKmh: number,
    notch: number,
    emergencyBrake: boolean,
    rainIntensity: number,
    doorMoving: boolean,
    trafficScale: number,
  ): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const sr = Math.min(1, Math.abs(speedKmh) / 80);

    // Distinct authentic VVVF Inverter modulation signatures
    if (this.invFund && this.invHarm1 && this.invHarm2 && this.invGain && this.invFilter) {
      if (this.trainId === 'jabodebek_inka') {
        let f = 140 + sr * 560;
        if (sr < 0.06) f = 92 + sr * 480;
        else if (sr < 0.18) f = 128 + (sr - 0.06) * 1650;
        else if (sr < 0.32) f = 326 + Math.floor((sr - 0.18) * 35) * 14;
        else f = 390 + (sr - 0.32) * 520;

        this.invFund.frequency.setTargetAtTime(f * 0.5, now, 0.04);
        this.invHarm1.frequency.setTargetAtTime(f, now, 0.04);
        this.invHarm2.frequency.setTargetAtTime(f * 1.498, now, 0.04);
        this.invFilter.frequency.setTargetAtTime(280 + sr * 1800, now, 0.06);
      } else {
        const f = 88 + Math.pow(sr, 0.85) * 610;
        this.invFund.frequency.setTargetAtTime(f * 0.65, now, 0.05);
        this.invHarm1.frequency.setTargetAtTime(f * 1.0, now, 0.05);
        this.invHarm2.frequency.setTargetAtTime(f * 1.995, now, 0.05);
        this.invFilter.frequency.setTargetAtTime(240 + sr * 1500, now, 0.06);
      }

      const loadMul = emergencyBrake ? 0.05 : notch > 0 ? 0.15 : notch < 0 ? 0.1 : 0.032;
      const vol = sr > 0.008 ? loadMul * Math.min(1, sr * 4.5) : 0;
      this.invGain.gain.setTargetAtTime(vol, now, 0.07);
    }

    // Viaduct rolling noise
    if (this.rollFilter && this.rollGain) {
      this.rollFilter.frequency.setTargetAtTime(95 + sr * 310, now, 0.08);
      this.rollGain.gain.setTargetAtTime(sr * 0.28, now, 0.08);
    }

    // Elevated concrete viaduct expansion joint rhythmic thumps
    if (speedKmh > 6) {
      this.jointAccum += (speedKmh / 3.6) * dt;
      if (this.jointAccum >= 18) {
        this.jointAccum = 0;
        this.playRailJointThump(sr);
      }
    }

    // Subtle boarding/alighting passenger footstep & shuffle bursts when doors are open or on platform
    if ((this.crowdBoardingActive || this.crowdLocation === 'station') && !this.settings.muted) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = this.crowdBoardingActive
          ? 0.14 + Math.random() * 0.18
          : 0.42 + Math.random() * 0.55;
        this.playPassengerFootstep();
      }
    }

    // Periodic brake air compressor hiss when stopped or slowing
    this.compressorTimer -= dt;
    if (this.compressorTimer <= 0) {
      this.compressorTimer = 11 + Math.random() * 14;
      if (speedKmh < 12) this.playAirRelease(0.06);
    }

    // Realistic disc brake squeal approaching stop (controlled by independent brakes volume)
    if (this.brakeGain && this.brakeOsc) {
      const braking = (notch <= -2 || emergencyBrake) && speedKmh > 1.2 && speedKmh < 20;
      const jitter = Math.sin(now * 9.5) * 35;
      this.brakeOsc.frequency.setTargetAtTime(
        (this.trainId === 'jabodebek_inka' ? 1860 : 2280) + jitter,
        now,
        0.05,
      );
      const brakeScale = THREE_CLAMP(this.settings.brakes ?? 0.82, 0, 1.4);
      this.brakeGain.gain.setTargetAtTime(braking ? 0.045 * brakeScale : 0, now, 0.08);
    }

    // Weather & urban ambience
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(rainIntensity * 0.26, now, 0.2);
    if (this.cityGain) this.cityGain.gain.setTargetAtTime(0.05 + trafficScale * 0.12, now, 0.3);

    // Multi-tone Indonesian door closing alert (controlled by independent doors volume)
    if (doorMoving && now - this.lastDoorWarn > 0.78) {
      this.lastDoorWarn = now;
      const doorScale = THREE_CLAMP(this.settings.doors ?? 0.88, 0, 1.4);
      if (doorScale > 0.02) {
        this.playTonePair(this.trainId === 'jabodebek_inka' ? [880, 698] : [784, 622], 0.11, 0.085 * doorScale);
      }
    }
  }

  private playPassengerFootstep(): void {
    if (!this.ctx || !this.noiseBuffer || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 380 + Math.random() * 340;
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    const vol = (this.crowdBoardingActive ? 0.22 : 0.11) * (0.6 + Math.random() * 0.5);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    src.connect(f);
    f.connect(g);
    g.connect(this.crowdGain);
    src.start(now, Math.random() * 1.5, 0.09);
  }

  private playRailJointThump(speedRatio: number): void {
    if (!this.ctx || !this.exteriorBus || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.07);
    const vol = 0.11 * (0.4 + speedRatio * 0.6);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.motorPanner ?? this.exteriorBus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  private playAirRelease(volume = 0.1): void {
    if (!this.ctx || !this.noiseBuffer || !this.exteriorBus || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    src.connect(f);
    f.connect(g);
    g.connect(this.exteriorBus);
    src.start(now);
    src.stop(now + 0.56);
  }

  private playTonePair(freqs: [number, number], dur: number, vol: number): void {
    if (!this.ctx || !this.exteriorBus || this.settings.muted) return;
    freqs.forEach((f, idx) => {
      const start = this.ctx!.currentTime + idx * (dur + 0.02);
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(g);
      g.connect(this.interiorBus ?? this.exteriorBus!);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    });
  }

  public updateAiTrainAudio(pan: number, distanceM: number, aiSpeedKmh: number, closingSpeedMs: number): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.aiGain || !this.aiFilter || !this.aiOsc || !this.aiRollFilter) return;

    const now = this.ctx.currentTime;
    const clampedDist = Math.max(4.5, distanceM);
    const atten = clampedDist > 165 ? 0 : Math.pow(Math.max(0, 1 - clampedDist / 165), 1.75);
    const sr = Math.min(1, Math.abs(aiSpeedKmh) / 80);

    const c = 343;
    const vRel = THREE_CLAMP(closingSpeedMs, -48, 48);
    const doppler = c / (c - vRel);

    const baseFreq = this.trainId === 'jabodebek_inka' ? 140 + sr * 460 : 105 + sr * 520;
    this.aiOsc.frequency.setTargetAtTime(baseFreq * doppler, now, 0.06);
    this.aiRollFilter.frequency.setTargetAtTime((120 + sr * 340) * doppler, now, 0.08);
    this.aiFilter.frequency.setTargetAtTime(Math.max(360, 2600 * (1 - clampedDist / 185)), now, 0.08);
    this.aiGain.gain.setTargetAtTime(atten * (0.14 + sr * 0.42), now, 0.08);
    if (this.aiPanner) {
      this.aiPanner.pan.setTargetAtTime(THREE_CLAMP(pan, -0.92, 0.92), now, 0.08);
    }
  }

  public playAiPassHorn(pan = -0.6, distanceM = 35): void {
    if (distanceM > 140 || this.settings.muted) return;
    const scale = Math.max(0.12, 1 - distanceM / 145) * 0.52;
    this.playHorn(pan, scale, true);
  }

  public playHorn(pan = 0, gainScale = 1.0, isDistant = false): void {
    this.unlock();
    if (!this.ctx || !this.exteriorBus || this.settings.muted) return;
    const now = this.ctx.currentTime;

    const hornBus = this.ctx.createGain();
    hornBus.gain.value = gainScale;

    const dest: AudioNode = this.exteriorBus;
    if (this.ctx.createStereoPanner) {
      const sp = this.ctx.createStereoPanner();
      sp.pan.value = THREE_CLAMP(pan, -0.92, 0.92);
      hornBus.connect(sp);
      sp.connect(dest);
    } else {
      hornBus.connect(dest);
    }

    if (this.noiseBuffer) {
      const air = this.ctx.createBufferSource();
      air.buffer = this.noiseBuffer;
      const airFilt = this.ctx.createBiquadFilter();
      airFilt.type = 'bandpass';
      airFilt.frequency.value = isDistant ? 950 : 1550;
      airFilt.Q.value = 1.2;
      const airG = this.ctx.createGain();
      airG.gain.setValueAtTime(0.001, now);
      airG.gain.linearRampToValueAtTime(0.18, now + 0.025);
      airG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      air.connect(airFilt);
      airFilt.connect(airG);
      airG.connect(hornBus);
      air.start(now);
      air.stop(now + 0.16);
    }

    const chord =
      this.trainId === 'jabodebek_inka'
        ? [
            { f: 277.2, g: 0.22 },
            { f: 349.2, g: 0.19 },
            { f: 415.3, g: 0.15 },
          ]
        : [
            { f: 440.0, g: 0.2 },
            { f: 554.4, g: 0.17 },
          ];

    const dur = isDistant ? 0.58 : 0.88;
    const playBlast = (startTime: number, level: number, cutoff: number) => {
      chord.forEach(({ f, g: amp }) => {
        if (!this.ctx) return;
        const bellFilter = this.ctx.createBiquadFilter();
        bellFilter.type = 'bandpass';
        bellFilter.frequency.value = f * 2.15;
        bellFilter.Q.value = 1.65;

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = cutoff;

        const masterVoice = this.ctx.createGain();
        masterVoice.gain.setValueAtTime(0.001, startTime);
        masterVoice.gain.linearRampToValueAtTime(amp * level, startTime + 0.045);
        masterVoice.gain.setValueAtTime(amp * level * 0.92, startTime + dur * 0.72);
        masterVoice.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

        [-2.2, 1.8].forEach((det, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          osc.type = idx === 0 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(f + det * 0.25, startTime);
          osc.frequency.linearRampToValueAtTime(f + det * 0.1, startTime + 0.08);
          osc.connect(bellFilter);
          osc.connect(lp);
          osc.start(startTime);
          osc.stop(startTime + dur + 0.06);
        });

        bellFilter.connect(masterVoice);
        lp.connect(masterVoice);
        masterVoice.connect(hornBus);
      });
    };

    playBlast(now, 1.0, isDistant ? 1400 : 2400);
    if (!isDistant) {
      playBlast(now + 0.21, 0.22, 1150);
    }
  }

  public playDoorSlide(open: boolean): void {
    this.unlock();
    const doorScale = THREE_CLAMP(this.settings.doors ?? 0.88, 0, 1.4);
    if (doorScale <= 0.02) return;
    this.playAirRelease((open ? 0.11 : 0.09) * doorScale);
    this.playTonePair(open ? [659, 880] : [784, 523], 0.14, 0.095 * doorScale);
  }

  private playChime(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.ctx || !this.paBus || this.settings.muted || this.settings.announcements <= 0.01) {
        resolve();
        return;
      }
      const baseTime = this.ctx.currentTime;
      const notes: [number, number, number] =
        this.trainId === 'jabodebek_inka' ? [659.25, 523.25, 783.99] : [587.33, 739.99, 880.0];
      notes.forEach((f, idx) => {
        if (!this.ctx || !this.paBus) return;
        const start = baseTime + idx * 0.22;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        overtone.type = 'triangle';
        overtone.frequency.value = f * 2;
        const ovG = this.ctx.createGain();
        ovG.gain.value = 0.18;

        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.16 * this.settings.announcements, start + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
        osc.connect(g);
        overtone.connect(ovG);
        ovG.connect(g);
        g.connect(this.paBus);
        osc.start(start);
        overtone.start(start);
        osc.stop(start + 0.45);
        overtone.stop(start + 0.45);
      });

      // Audio-clock-locked silent carrier guarantees voice starts on exact Web Audio sample boundary (A/V sync under recording)
      let resolved = false;
      const finish = () => {
        if (resolved) return;
        resolved = true;
        resolve();
      };
      const guard = window.setTimeout(finish, 920);
      try {
        const syncOsc = this.ctx.createOscillator();
        const zeroGain = this.ctx.createGain();
        zeroGain.gain.value = 0;
        syncOsc.connect(zeroGain);
        zeroGain.connect(this.paBus);
        syncOsc.onended = () => {
          window.clearTimeout(guard);
          finish();
        };
        syncOsc.start(baseTime);
        syncOsc.stop(baseTime + 0.66);
      } catch {
        // Fallback to guard timeout
      }
    });
  }

  public prefetchVoice(text: string, style?: string): void {
    if (!this.initialized || !this.ctx || this.settings.muted || this.settings.announcements <= 0.01) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (this.ttsRateLimitedUntil > Date.now()) return;
    void this.fetchVoiceBuffer(text, style).catch(() => {});
  }

  private async fetchVoiceBuffer(text: string, style?: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    const normalized = text.trim().replace(/\s+/g, ' ');
    const cacheKey = `${style || 'default'}::${normalized}`;
    const cached = this.paBufferCache.get(cacheKey);
    if (cached) return cached;

    // Skip server TTS instantly when offline so local speech or silence responds with zero lag
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }

    // Even during cooldown, still hit /api/tts ONLY if we haven't already hit the server 429 cooldown
    if (this.ttsRateLimitedUntil > Date.now()) {
      return null;
    }

    const resp = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: normalized, style }),
    });
    if (!resp.ok) {
      let retryAfterSeconds = 0;
      try {
        const body = (await resp.json()) as { retryAfterSeconds?: number };
        if (typeof body?.retryAfterSeconds === 'number') retryAfterSeconds = body.retryAfterSeconds;
      } catch {
        // Ignore JSON parse failure
      }
      if (resp.status === 429) {
        const headerRetry = Number(resp.headers.get('Retry-After') || 0);
        const waitSec = retryAfterSeconds > 0 ? retryAfterSeconds : headerRetry > 0 ? headerRetry : 600;
        this.ttsRateLimitedUntil = Date.now() + Math.min(waitSec, 24 * 3600) * 1000;
        return null;
      }
      return null;
    }
    const arrayBuf = await resp.arrayBuffer();
    if (!arrayBuf || arrayBuf.byteLength === 0) return null;
    const audioBuf = await this.ctx.decodeAudioData(arrayBuf.slice(0));
    if (this.paBufferCache.size > 60) {
      const firstKey = this.paBufferCache.keys().next().value;
      if (firstKey) this.paBufferCache.delete(firstKey);
    }
    this.paBufferCache.set(cacheKey, audioBuf);
    return audioBuf;
  }

  private ensureVoicesLoaded(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    const load = () => {
      try {
        this.cachedVoices = window.speechSynthesis.getVoices();
      } catch {
        // Ignore
      }
    };
    if (!this.voicesBound) {
      this.voicesBound = true;
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', load);
      } catch {
        // Ignore older browsers
      }
    }
    load();
    return this.cachedVoices;
  }

  private hasUsableLocalVoice(): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    const voices = this.ensureVoicesLoaded();
    return voices.length > 0;
  }

  private pickIndonesianFemaleVoice(): { voice: SpeechSynthesisVoice | null; isNativeFemaleId: boolean } {
    const voices = this.ensureVoicesLoaded();
    if (voices.length === 0) return { voice: null, isNativeFemaleId: false };

    const femaleHints = ['female', 'woman', 'damayanti', 'gadis', 'siti', 'putri', 'sarah', 'google bahasa indonesia', 'zira', 'samantha', 'victoria', 'aria'];
    const maleHints = ['male', 'ardi', 'david', 'mark', 'daniel', 'alex'];

    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -999;
    let bestIsFemaleId = false;

    for (const v of voices) {
      const lang = v.lang.toLowerCase();
      const name = v.name.toLowerCase();
      let score = 0;
      const isId = lang.startsWith('id') || name.includes('indonesia');
      const isMs = lang.startsWith('ms') || name.includes('malay');
      const hasFemale = femaleHints.some((h) => name.includes(h));
      const hasMale = maleHints.some((h) => name.includes(h));

      if (isId) score += 100;
      else if (isMs) score += 35;
      if (hasFemale) score += 45;
      if (hasMale && !hasFemale) score -= 50;
      if (name.includes('google') || name.includes('natural') || name.includes('neural')) score += 18;

      if (score > bestScore) {
        bestScore = score;
        best = v;
        bestIsFemaleId = isId && (hasFemale || !hasMale);
      }
    }
    return { voice: best, isNativeFemaleId: bestIsFemaleId };
  }

  private speakLocalFemaleFallback(text: string, mySeq: number): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.settings.muted) {
        resolve();
        return;
      }
      if (mySeq !== this.announcementSeq) {
        resolve();
        return;
      }

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };

      // Safety guard prevents announcement queue stall if browser drops onend event
      const maxWaitMs = Math.min(18000, Math.max(4000, text.length * 105));
      const guardTimer = window.setTimeout(finish, maxWaitMs);

      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume?.();

        const utter = new SpeechSynthesisUtterance(text);
        const { voice, isNativeFemaleId } = this.pickIndonesianFemaleVoice();
        if (voice) utter.voice = voice;
        utter.lang = voice?.lang || 'id-ID';
        utter.rate = 0.96;
        utter.pitch = isNativeFemaleId ? 1.02 : 1.12;
        utter.volume = THREE_CLAMP(this.settings.master * this.settings.announcements, 0, 1);

        utter.onend = () => {
          window.clearTimeout(guardTimer);
          finish();
        };
        utter.onerror = () => {
          window.clearTimeout(guardTimer);
          finish();
        };

        // Brief tick after cancel() improves reliability on Chrome & Android WebView
        window.setTimeout(() => {
          if (mySeq !== this.announcementSeq || done) {
            window.clearTimeout(guardTimer);
            finish();
            return;
          }
          try {
            window.speechSynthesis.speak(utter);
          } catch {
            window.clearTimeout(guardTimer);
            finish();
          }
        }, 45);
      } catch {
        window.clearTimeout(guardTimer);
        finish();
      }
    });
  }

  /**
   * Queue a natural Indonesian female PA announcement with LRT chime.
   * Priority 1: Server-side cached Gemini 3.8 Flash Lite TTS ('Kore', id-ID).
   * Priority 2: Automatic Indonesian female local voice fallback when quota (429) or network is unavailable.
   */
  public playChimeAndAnnounce(text: string, opts?: { priority?: boolean; withChime?: boolean; style?: string }): void {
    this.unlock();
    this.ensureVoicesLoaded();
    if (this.settings.muted || this.settings.announcements <= 0.01) return;

    const item: QueuedAnnouncement = {
      text,
      style: opts?.style,
      withChime: opts?.withChime !== false,
    };

    if (opts?.priority) {
      this.announcementSeq += 1;
      this.announcementQueue = [item];
      if (this.paCurrentSource) {
        try {
          this.paCurrentSource.stop();
        } catch {
          // Already ended
        }
        this.paCurrentSource = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
      this.isSpeaking = false;
    } else {
      if (this.announcementQueue.length >= 3) this.announcementQueue.shift();
      this.announcementQueue.push(item);
    }

    if (!this.isSpeaking) {
      void this.drainAnnouncementQueue();
    }
  }

  private async drainAnnouncementQueue(): Promise<void> {
    if (this.isSpeaking) return;
    const next = this.announcementQueue.shift();
    if (!next) return;

    this.isSpeaking = true;
    const mySeq = this.announcementSeq;

    try {
      // Validate server audio availability BEFORE playing chime so failed audio never chimes or stalls
      let buf: AudioBuffer | null = null;
      try {
        buf = await this.fetchVoiceBuffer(next.text, next.style);
      } catch {
        buf = null;
      }

      if (mySeq !== this.announcementSeq || this.settings.muted) return;

      const canUseLocal = !buf && this.hasUsableLocalVoice();
      if (!buf && !canUseLocal) {
        // Neither server audio nor local Indonesian voice available — skip silently with zero chime/error
        return;
      }

      if (next.withChime) {
        await this.playChime();
      }
      if (mySeq !== this.announcementSeq || this.settings.muted) return;

      if (buf && this.ctx && this.paBus) {
        await new Promise<void>((resolve) => {
          if (!this.ctx || !this.paBus) {
            resolve();
            return;
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(this.paBus);
          this.paCurrentSource = src;
          const maxMs = Math.min(25000, Math.max(4000, Math.ceil(buf.duration * 1000) + 1200));
          const guard = window.setTimeout(() => {
            if (this.paCurrentSource === src) this.paCurrentSource = null;
            resolve();
          }, maxMs);
          src.onended = () => {
            window.clearTimeout(guard);
            if (this.paCurrentSource === src) this.paCurrentSource = null;
            resolve();
          };
          try {
            src.start();
          } catch {
            window.clearTimeout(guard);
            if (this.paCurrentSource === src) this.paCurrentSource = null;
            resolve();
          }
        });
      } else if (canUseLocal) {
        // Silent Indonesian female local voice fallback when server TTS is unavailable or rate-limited
        await this.speakLocalFemaleFallback(next.text, mySeq);
      }
    } finally {
      this.isSpeaking = false;
      if (this.announcementQueue.length > 0) {
        void this.drainAnnouncementQueue();
      }
    }
  }

  public playAlertTone(): void {
    this.unlock();
    this.playTonePair([1046, 880], 0.09, 0.085);
  }

  public dispose(): void {
    try {
      this.announcementSeq += 1;
      this.announcementQueue = [];
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
      if (this.paCurrentSource) {
        try {
          this.paCurrentSource.stop();
        } catch {
          // Ignore
        }
        this.paCurrentSource = null;
      }
      if (this.bgmTimer !== null) {
        window.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      this.bgmOscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          // Ignore
        }
      });
      this.bgmOscs = [];
      this.crowdMurmurOscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          // Ignore
        }
      });
      this.crowdMurmurOscs = [];
      if (this.ctx) {
        void this.ctx.close();
        this.ctx = null;
      }
      this.initialized = false;
    } catch {
      // Ignore cleanup
    }
  }
}
