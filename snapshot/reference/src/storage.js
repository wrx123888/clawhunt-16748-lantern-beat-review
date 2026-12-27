/**
 * storage.js — localStorage 最高分存档（纯可选；不可用时静默降级）。
 * 数据结构: { "opening-hard": {score, accuracy, maxCombo, rank, fullCombo, at}, ... }
 */
const KEY = 'lanternBeat.best.v1';

export class BestStore {
  constructor(storage) {
    try {
      this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch {
      this.storage = null;
    }
    this.cache = this._read();
  }

  _read() {
    if (!this.storage) return {};
    try {
      const raw = this.storage.getItem(KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch {
      return {};
    }
  }

  get(chartId) {
    return this.cache[chartId] || null;
  }

  /** 用新结果更新最好成绩；返回 { record, isNewBest }。只在分数更高时覆盖。 */
  update(chartId, result) {
    const prev = this.cache[chartId] || null;
    const isNewBest = !prev || result.score > prev.score;
    if (isNewBest) {
      this.cache[chartId] = {
        score: result.score,
        accuracy: result.accuracy,
        maxCombo: result.maxCombo,
        rank: result.rank,
        fullCombo: !!result.fullCombo,
        at: Date.now(),
      };
      try {
        if (this.storage) this.storage.setItem(KEY, JSON.stringify(this.cache));
      } catch { /* quota / privacy mode: keep in-memory cache only */ }
    }
    return { record: this.cache[chartId], isNewBest };
  }
}
