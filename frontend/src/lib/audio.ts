/**
 * Synthesised sound design (Web Audio, no audio files needed for the prototype).
 * Every sound respects the global sound switch and the volume settings.
 * Final mastered assets are listed in ASSET_MANIFEST.md (assets/audio).
 */
export type Sfx =
  | 'spin'
  | 'land'
  | 'win'
  | 'track'
  | 'bigwin'
  | 'tumble'
  | 'scatter'
  | 'trigger'
  | 'levelup'
  | 'crate'
  | 'glitch'
  | 'surge'
  | 'energy'
  | 'mult'
  | 'click'
  | 'tension'
  | 'maxwin';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private drone: OscillatorNode[] = [];
  enabled = true;
  sfxVolume = 0.7;
  musicVolume = 0.4;

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0;
    this.musicGain.connect(this.master);
    this.apply();
  }

  apply() {
    if (!this.ctx || !this.master || !this.musicGain) return;
    this.master.gain.value = this.enabled ? 1 : 0;
    this.musicGain.gain.setTargetAtTime(this.enabled ? this.musicVolume * 0.08 : 0, this.ctx.currentTime, 0.3);
  }

  /** Ambient pad whose root note follows the level. */
  music(level: string) {
    if (!this.ctx || !this.musicGain) return;
    for (const o of this.drone) o.stop();
    this.drone = [];
    const root = { base: 55, breach: 61.7, overclock: 65.4, collapse: 49, protocol: 41.2 }[level] ?? 55;
    for (const [mult, type] of [[1, 'sawtooth'], [1.5, 'triangle'], [2.01, 'sine']] as const) {
      const o = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 420;
      o.type = type;
      o.frequency.value = root * mult;
      o.connect(f).connect(this.musicGain);
      o.start();
      this.drone.push(o);
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol * this.sfxVolume, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  play(s: Sfx, intensity = 1) {
    switch (s) {
      case 'click': return this.tone(880, 0.05, 'square', 0.05);
      case 'spin': return this.tone(180, 0.25, 'sawtooth', 0.08, 2.5);
      case 'land': return this.tone(120, 0.07, 'triangle', 0.07);
      case 'tumble': return this.tone(320, 0.12, 'sine', 0.08, 0.5);
      case 'track': return this.tone(270, 0.09, 'sine', 0.045);
      case 'win': {
        const base = 440 * Math.min(2, 1 + intensity * 0.1);
        [0, 4, 7].forEach((st, i) => this.tone(base * Math.pow(2, st / 12), 0.18, 'triangle', 0.1, 1, i * 0.05));
        return;
      }
      case 'bigwin':
        [0, 4, 7, 12, 16].forEach((st, i) => this.tone(330 * Math.pow(2, st / 12), 0.4, 'sawtooth', 0.07, 1, i * 0.09));
        return;
      case 'maxwin':
        [0, 7, 12, 19, 24].forEach((st, i) => this.tone(220 * Math.pow(2, st / 12), 0.9, 'square', 0.06, 1, i * 0.12));
        return;
      case 'scatter': return this.tone(1320, 0.3, 'sine', 0.1, 0.7);
      case 'trigger':
        [0, 5, 10, 15].forEach((st, i) => this.tone(262 * Math.pow(2, st / 12), 0.5, 'sawtooth', 0.06, 1, i * 0.1));
        return;
      case 'levelup': return this.tone(200, 0.9, 'sawtooth', 0.09, 6);
      case 'crate': return this.tone(600, 0.25, 'square', 0.06, 1.8);
      case 'glitch':
        for (let i = 0; i < 5; i++) this.tone(200 + Math.random() * 1600, 0.04, 'square', 0.05, 1, i * 0.04);
        return;
      case 'surge': return this.tone(90, 0.7, 'sawtooth', 0.12, 4);
      case 'energy': return this.tone(990, 0.1, 'sine', 0.06, 1.5);
      case 'mult': return this.tone(523, 0.3, 'triangle', 0.1, 2);
      case 'tension':
        this.tone(196, 1.8, 'sawtooth', 0.045, 2);
        return this.tone(294, 1.8, 'sine', 0.05, 2);
    }
  }
}

export const audio = new AudioEngine();
