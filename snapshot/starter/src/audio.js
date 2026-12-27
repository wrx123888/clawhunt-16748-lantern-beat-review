/**
 * Web Audio 合成音效 — STARTER 骨架（TODO）。
 * 不使用任何外部音频文件或 CDN。
 */

export class AudioBus {
  /** 在用户手势中调用，创建 / 恢复 AudioContext。 */
  ensure() {}
  setMuted(m) {}
  /** @param {'PERFECT'|'GREAT'|'GOOD'|'MISS'|string} judgement */
  playHit(judgement) {}
  startMusic(bpm, seed = 1) {}
  stopMusic() {}
}
