/**
 * Pure Web Audio API sound synthesizer — zero external audio URLs.
 * Generates tactile wooden dice rattles, horse hop clops, dramatic knockout impacts,
 * deploy chimes, staircase climb arpeggios, and victory fanfares.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.65;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.001) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  /** Wooden dice cup rattle & tumble */
  public playDiceRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clicks = 6;
    for (let i = 0; i < clicks; i++) {
      const t = now + i * 0.055 + Math.random() * 0.015;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'triangle';
      const baseFreq = 260 + Math.random() * 240;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.04);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950 + Math.random() * 600, t);
      filter.Q.setValueAtTime(2.5, t);

      const amp = this.volume * (0.18 + (i / clicks) * 0.14);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + 0.05);
    }
  }

  /** Physics-synchronized 3D dice impact clack scaled by collision velocity & surface */
  public playDiceBounce(
    intensity = 0.65,
    kind: 'floor' | 'wall' | 'die' = 'floor'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clamped = Math.max(0.15, Math.min(1, intensity));

    // Crisp transient wood/ivory impact body
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    const baseFreq =
      kind === 'die'
        ? 1120 + Math.random() * 260
        : kind === 'wall'
        ? 640 + Math.random() * 190
        : 390 + Math.random() * 160;

    osc.type = kind === 'die' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.36, now + 0.036);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      kind === 'die' ? 2100 : kind === 'wall' ? 1450 : 980,
      now
    );
    filter.Q.setValueAtTime(2.2, now);

    const amp = this.volume * (0.14 + clamped * 0.34);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.046);
  }

  /** Crisp wooden horse hop clop (pitch rises gently with stepIndex) */
  public playHop(stepIndex = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const pitchFactor = 1 + Math.min(stepIndex, 10) * 0.055;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310 * pitchFactor, now);
    osc.frequency.exponentialRampToValueAtTime(145 * pitchFactor, now + 0.065);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.volume * 0.28, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Bright trumpet-like two-note chime when deploying a horse out of stable */
  public playDeploy(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [440, 587.33, 659.25];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(this.volume * 0.24, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  /** Dramatic powerful knockout / kick impact (sub bass punch + crack + descending whistle) */
  public playKick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Sub-bass impact punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.28);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(this.volume * 0.65, now + 0.01);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.34);

    // 2. Percussive noise burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.32));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(this.volume * 0.42, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // 3. Dramatic brass accent sting
    const sting = ctx.createOscillator();
    const stingGain = ctx.createGain();
    sting.type = 'sawtooth';
    sting.frequency.setValueAtTime(523.25, now + 0.03);
    sting.frequency.exponentialRampToValueAtTime(220, now + 0.34);

    const stingFilter = ctx.createBiquadFilter();
    stingFilter.type = 'lowpass';
    stingFilter.frequency.setValueAtTime(1600, now + 0.03);

    stingGain.gain.setValueAtTime(0.0001, now + 0.03);
    stingGain.gain.linearRampToValueAtTime(this.volume * 0.22, now + 0.05);
    stingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    sting.connect(stingFilter);
    stingFilter.connect(stingGain);
    stingGain.connect(ctx.destination);
    sting.start(now + 0.03);
    sting.stop(now + 0.38);
  }

  /** Ascending harmonic arpeggio when entering or climbing the home staircase */
  public playHomeClimb(step = 6): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const scale = [523.25, 659.25, 783.99, 1046.5];
    const count = step >= 5 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(scale[i], t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(this.volume * 0.25, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  /** Soft muted double-tap when a turn has no legal moves */
  public playSkip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [220, 175].forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(this.volume * 0.16, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  /** Royal victory fanfare chord progression */
  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const melody = [
      { f: 523.25, t: 0.0, d: 0.16 },
      { f: 659.25, t: 0.14, d: 0.16 },
      { f: 783.99, t: 0.28, d: 0.18 },
      { f: 1046.5, t: 0.44, d: 0.65 },
      { f: 783.99, t: 0.44, d: 0.65 },
      { f: 659.25, t: 0.44, d: 0.65 },
    ];

    for (const note of melody) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, now + note.t);

      gain.gain.setValueAtTime(0.0001, now + note.t);
      gain.gain.linearRampToValueAtTime(this.volume * 0.22, now + note.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.t + note.d);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.t);
      osc.stop(now + note.t + note.d + 0.02);
    }
  }
}

export const soundEngine = new SoundEngine();
