import { AudioSettings, TrainId } from './types';

function THREE_CLAMP(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Spatial 4D Web Audio Engine with authentic multi-layered traction synthesis:
 * - LRT Jabodebek (PT INKA): stepped Siemens-like VVVF-IGBT inverter modulation + heavy viaduct rumble
 * - LRT Jakarta (Hyundai Rotem): smoother melodic Korean inverter sweep + lighter articulated roll
 * - Automatic interior cabin acoustic muffling (low-pass filter + exterior attenuation vs open exterior)
 * - Periodic air compressor hiss, pneumatic sliding doors, multi-note Indonesian warning chime (no harsh single beep),
 *   cabin AC hum, dynamic rail joint thumps on elevated viaducts, horn, rain, urban ambience, & SpeechSynthesis.
 */
export class LrtAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private exteriorBus: GainNode | null = null;
  private exteriorFilter: BiquadFilterNode | null = null; // Automatic cabin muffling LPF
  private interiorBus: GainNode | null = null;
  private motorPanner: StereoPannerNode | null = null;
  private envGain: GainNode | null = null;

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
    environment: 0.55,
    announcements: 0.9,
    muted: false,
  };

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);

      // Exterior sound bus passes through a dynamic Low-Pass Filter for automatic cabin muffling!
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

      // Shared white noise buffer
      const bufSize = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;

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

      // Spatial AI companion LRT train bus (left parallel track!)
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
    // Automatic cabin acoustic muffling: warm muted exterior inside cab, open crisp audio outside!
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
      this.motorPanner.pan.setTargetAtTime(insideCabin ? 0 : Math.max(-0.85, Math.min(0.85, pan)), now, 0.1);
    }
  }

  public applySettings(s: AudioSettings): void {
    this.settings = { ...s };
    if (!this.ctx || !this.masterGain || !this.envGain || !this.exteriorBus) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(s.muted ? 0 : s.master, now, 0.05);
    this.exteriorBus.gain.setTargetAtTime((this.isInsideCabin ? 0.42 : 0.92) * s.train, now, 0.05);
    this.envGain.gain.setTargetAtTime(s.environment * 0.52, now, 0.05);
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

    // Distinct authentic VVVF Inverter modulation signatures!
    if (this.invFund && this.invHarm1 && this.invHarm2 && this.invGain && this.invFilter) {
      if (this.trainId === 'jabodebek_inka') {
        // Siemens-like multi-step gear switching harmonic progression
        let f = 140 + sr * 560;
        if (sr < 0.06) f = 92 + sr * 480;
        else if (sr < 0.18) f = 128 + (sr - 0.06) * 1650; // Async-to-sync rising whine
        else if (sr < 0.32) f = 326 + Math.floor((sr - 0.18) * 35) * 14; // Characteristic stepped pulses
        else f = 390 + (sr - 0.32) * 520;

        this.invFund.frequency.setTargetAtTime(f * 0.5, now, 0.04);
        this.invHarm1.frequency.setTargetAtTime(f, now, 0.04);
        this.invHarm2.frequency.setTargetAtTime(f * 1.498, now, 0.04);
        this.invFilter.frequency.setTargetAtTime(280 + sr * 1800, now, 0.06);
      } else {
        // Hyundai Rotem smooth melodic Korean traction sweep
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

    // Elevated concrete viaduct expansion joint rhythmic thumps (clack-thump!)
    if (speedKmh > 6) {
      this.jointAccum += (speedKmh / 3.6) * dt;
      if (this.jointAccum >= 18) {
        this.jointAccum = 0;
        this.playRailJointThump(sr);
      }
    }

    // Periodic brake air compressor hiss when stopped or slowing
    this.compressorTimer -= dt;
    if (this.compressorTimer <= 0) {
      this.compressorTimer = 11 + Math.random() * 14;
      if (speedKmh < 12) this.playAirRelease(0.06);
    }

    // Realistic disc brake squeal approaching stop
    if (this.brakeGain && this.brakeOsc) {
      const braking = (notch <= -2 || emergencyBrake) && speedKmh > 1.2 && speedKmh < 20;
      const jitter = Math.sin(now * 9.5) * 35;
      this.brakeOsc.frequency.setTargetAtTime(
        (this.trainId === 'jabodebek_inka' ? 1860 : 2280) + jitter,
        now,
        0.05,
      );
      this.brakeGain.gain.setTargetAtTime(braking ? 0.042 : 0, now, 0.08);
    }

    // Weather & urban ambience
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(rainIntensity * 0.26, now, 0.2);
    if (this.cityGain) this.cityGain.gain.setTargetAtTime(0.05 + trafficScale * 0.12, now, 0.3);

    // Multi-tone Indonesian door closing alert (authentic paired soft tone, not harsh single beep!)
    if (doorMoving && now - this.lastDoorWarn > 0.78) {
      this.lastDoorWarn = now;
      this.playTonePair(this.trainId === 'jabodebek_inka' ? [880, 698] : [784, 622], 0.11, 0.085);
    }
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

  /**
   * Realistic spatial audio for the companion LRT train moving on the left parallel track.
   * Includes inverse-distance rolloff, stereo panning, air absorption, & real Doppler pitch shift!
   */
  public updateAiTrainAudio(pan: number, distanceM: number, aiSpeedKmh: number, closingSpeedMs: number): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.aiGain || !this.aiFilter || !this.aiOsc || !this.aiRollFilter) return;

    const now = this.ctx.currentTime;
    const clampedDist = Math.max(4.5, distanceM);
    const atten = clampedDist > 165 ? 0 : Math.pow(Math.max(0, 1 - clampedDist / 165), 1.75);
    const sr = Math.min(1, Math.abs(aiSpeedKmh) / 80);

    // Classic acoustic Doppler shift: c = 343 m/s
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

  /**
   * Authentic multi-harmonic formant-filtered LRT air horn synthesis (no copyright recordings):
   * - PT INKA (LRT Jabodebek): heavy 3-chime pneumatic chord (C#4 / F4 / G#4) with air blast transient + echo
   * - Hyundai Rotem (LRT Jakarta): sharper 2-tone urban horn (A4 / C#5) with metallic horn-bell resonance
   */
  public playHorn(pan = 0, gainScale = 1.0, isDistant = false): void {
    this.unlock();
    if (!this.ctx || !this.exteriorBus || this.settings.muted) return;
    const now = this.ctx.currentTime;

    const hornBus = this.ctx.createGain();
    hornBus.gain.value = gainScale;

    let dest: AudioNode = this.exteriorBus;
    if (this.ctx.createStereoPanner) {
      const sp = this.ctx.createStereoPanner();
      sp.pan.value = THREE_CLAMP(pan, -0.92, 0.92);
      hornBus.connect(sp);
      sp.connect(dest);
    } else {
      hornBus.connect(dest);
    }

    // 1. Initial compressed-air valve burst transient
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

    // 2. Horn bell resonant chord synthesis with natural detuning
    const chord =
      this.trainId === 'jabodebek_inka'
        ? [
            { f: 277.2, g: 0.22 }, // C#4 heavy chime
            { f: 349.2, g: 0.19 }, // F4 mid chime
            { f: 415.3, g: 0.15 }, // G#4 bright chime
          ]
        : [
            { f: 440.0, g: 0.2 },  // A4 crisp urban tone
            { f: 554.4, g: 0.17 }, // C#5 bright upper tone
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

        // Two slightly detuned oscillators recreate real brass-reed air horn beating!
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

    // Main horn blast + soft elevated concrete viaduct urban echo tail!
    playBlast(now, 1.0, isDistant ? 1400 : 2400);
    if (!isDistant) {
      playBlast(now + 0.21, 0.22, 1150);
    }
  }

  public playDoorSlide(open: boolean): void {
    this.unlock();
    this.playAirRelease(open ? 0.11 : 0.09);
    this.playTonePair(open ? [659, 880] : [784, 523], 0.14, 0.095);
  }

  public playChimeAndAnnounce(text: string): void {
    this.unlock();
    if (this.settings.muted || this.settings.announcements <= 0.01) return;
    const notes: [number, number, number] =
      this.trainId === 'jabodebek_inka' ? [659, 523, 784] : [587, 740, 880];
    notes.forEach((f, idx) => {
      setTimeout(() => {
        if (!this.ctx || !this.interiorBus) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.12 * this.settings.announcements, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(g);
        g.connect(this.interiorBus);
        osc.start(t);
        osc.stop(t + 0.36);
      }, idx * 210);
    });

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setTimeout(() => {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = 'id-ID';
          utter.rate = 0.97;
          utter.pitch = 1.0;
          utter.volume = Math.min(1, this.settings.master * this.settings.announcements);
          const voices = window.speechSynthesis.getVoices();
          const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
          if (idVoice) utter.voice = idVoice;
          window.speechSynthesis.speak(utter);
        } catch {
          // SpeechSynthesis unavailable
        }
      }, 720);
    }
  }

  public playAlertTone(): void {
    this.unlock();
    this.playTonePair([1046, 880], 0.09, 0.085);
  }

  public dispose(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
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
