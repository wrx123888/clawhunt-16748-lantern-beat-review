/**
 * audio.js — 只用 Web Audio API 合成音效与背景律动（零音频素材、零网络）。
 * 若环境不支持 AudioContext（或自动播放策略未解锁），所有方法都安全地 no-op。
 */
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class AudioBus {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._musicTimer = null;
    this._step = 0;
    this._s = 1;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.3;
      this.master.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.3;
  }

  _tone(freq, dur = 0.12, type = 'triangle', vol = 0.2, when = 0) {
    if (!this.ensure()) return;
    try {
      const c = this.ctx;
      const t = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    } catch { /* no-op */ }
  }

  /** 击打音：PERFECT 清亮、GREAT 稍低、GOOD 更闷、MISS 向下滑。 */
  playHit(judgement) {
    switch (judgement) {
      case 'PERFECT': this._tone(1320, 0.09, 'triangle', 0.2); this._tone(1760, 0.06, 'sine', 0.1); break;
      case 'GREAT': this._tone(990, 0.09, 'triangle', 0.16); break;
      case 'GOOD': this._tone(660, 0.08, 'sine', 0.13); break;
      case 'MISS': this._tone(190, 0.16, 'sawtooth', 0.09); break;
      default: break;
    }
  }

  /** 背景律动：程序化的五声音阶琶音 + 底鼓 + 轻拍，BPM 跟曲目一致。 */
  startMusic(bpm, seed = 1) {
    this.stopMusic();
    if (!this.ensure()) return;
    this._s = seed;
    this._step = 0;
    const stepMs = 60000 / bpm / 2; // 八分音符
    const tick = () => {
      if (!this.ctx || this.muted) return;
      const s = this._step++;
      const base = (s * 7 + this._s * 3) % SCALE.length;
      this._tone(SCALE[base], 0.22, 'triangle', 0.055);
      if (s % 4 === 0) {
        this._tone(90, 0.16, 'sine', 0.2);
        this._tone(50, 0.18, 'sine', 0.18);
      }
      if (s % 4 === 2) {
        this._tone(SCALE[(base + 4) % SCALE.length] / 2, 0.16, 'sine', 0.06);
      }
      if (s % 8 === 5) this._tone(8800, 0.03, 'square', 0.02);
    };
    tick();
    this._musicTimer = setInterval(tick, stepMs);
  }

  stopMusic() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }
}
