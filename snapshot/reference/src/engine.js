/**
 * engine.js — 纯逻辑四轨节奏游戏引擎（不依赖 DOM / Canvas / 音频，可在 Node 里确定性重放）。
 *
 * 判定窗口（WINDOW.PERFECT / GREAT / GOOD = 45 / 90 / 135ms，含边界）：
 *   press(lane, t) 找该轨道上最早的 pending 音符，|t - note.timeMs| <= 135 才受理。
 *   - tap：立即按偏差结算为 PERFECT / GREAT / GOOD。
 *   - hold：按偏差记下 holdGrade 并进入 holding；不会立即计入 counts。
 *       release(lane, t) 时若 t >= endMs - GOOD => 以 holdGrade 结算；
 *       若提前 release => MISS / early-release；
 *       advance(t) 在 t >= endMs 时自动按 holdGrade 完成（不必强制松手）。
 *   - 整颗音符的 GOOD 窗口已过（t > note.timeMs + 135）仍未按 => advance 记 MISS。
 *   - 空拍（没有可判定的音符时按键）不扣分、不打断连击。
 *   - 同一轨道 holding 期间再次 press 被忽略（不会消耗后面的音符）。
 *   - 非递减时间约束：所有 timeMs 必须 >= 当前 this.timeMs。
 *
 * 得分：PERFECT 1000 / GREAT 700 / GOOD 400 / MISS 0，每个音符满分 1000。
 * accuracy = 实得总分 / (音符总数 * 1000) * 100（保留两位小数）。
 * 连击在 MISS 时清零；maxCombo 记录最大连击。
 */

import { WINDOW, SCORE, TICK_MS, judgeDelta, rankFor } from './constants.js';

export class RhythmEngine {
  constructor(chart) {
    if (!chart || !Array.isArray(chart.notes)) {
      throw new TypeError('RhythmEngine constructor expects a validated chart object');
    }
    this.chart = chart;
    this.notes = chart.notes.map((n, index) => ({
      ...n,
      index,
      endMs: n.type === 'hold' ? n.timeMs + n.durationMs : n.timeMs,
    }));
    this.states = this.notes.map(() => ({ status: 'pending', holdGrade: null, deltaMs: null }));
    this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.judged = 0;
    this.history = [];
    this.timeMs = 0;
    this.done = this.notes.length === 0;
  }

  _finalize(index, judgement, deltaMs, reason) {
    const state = this.states[index];
    state.status = 'done';
    state.grade = judgement;
    state.deltaMs = deltaMs;
    this.counts[judgement] += 1;
    this.judged += 1;
    if (judgement === 'MISS') {
      this.combo = 0;
    } else {
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    }
    this.score += SCORE[judgement];
    const entry = {
      noteIndex: index,
      noteId: this.notes[index].id,
      judgement,
      deltaMs,
      reason,
      timeMs: this.timeMs,
    };
    this.history.push(entry);
    this.done = this.judged === this.notes.length;
    return entry;
  }

  /** 把时钟推进到 timeMs：按“到期时刻”的先后自动结算长按完成与超时 MISS。 */
  advance(timeMs) {
    if (typeof timeMs !== 'number' || !Number.isFinite(timeMs)) throw new TypeError('timeMs must be finite');
    if (timeMs < this.timeMs) throw new RangeError('timeMs must not go backwards');
    this.timeMs = timeMs;

    const due = [];
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      const st = this.states[i];
      if (st.status === 'holding') {
        if (timeMs >= n.endMs) due.push({ when: n.endMs, index: i, kind: 'hold-complete' });
      } else if (st.status === 'pending') {
        const lateAt = n.timeMs + WINDOW.GOOD;
        if (timeMs > lateAt) due.push({ when: lateAt, index: i, kind: 'miss' });
      }
    }
    due.sort((a, b) => a.when - b.when || a.index - b.index);
    for (const d of due) {
      const st = this.states[d.index];
      if (d.kind === 'hold-complete') {
        if (st.status !== 'holding') continue;
        this._finalize(d.index, st.holdGrade, st.deltaMs, 'hold-complete');
      } else if (st.status === 'pending') {
        this._finalize(d.index, 'MISS', null, 'miss');
      }
    }
    return this;
  }

  /**
   * 在 timeMs 时刻按下一轨。
   * 返回：tap 结算 → history entry；hold 起手 → { hold: true, noteIndex, judgement }；未命中 → null。
   */
  press(lane, timeMs) {
    if (!Number.isInteger(lane) || lane < 0 || lane > 3) throw new RangeError('lane must be 0..3');
    this.advance(timeMs);
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.lane !== lane) continue;
      const st = this.states[i];
      if (st.status !== 'pending') continue;
      const delta = timeMs - n.timeMs;
      if (delta < -WINDOW.GOOD) return null; // 该轨最早的 pending 还在很远，后面更远
      if (delta > WINDOW.GOOD) continue; // 已超时（advance 已记 MISS），防御性跳过
      const grade = judgeDelta(delta);
      if (!grade) return null;
      if (n.type === 'hold') {
        st.status = 'holding';
        st.holdGrade = grade;
        st.deltaMs = delta;
        return { hold: true, noteIndex: i, noteId: n.id, judgement: grade, deltaMs: delta };
      }
      return this._finalize(i, grade, delta, 'press');
    }
    return null;
  }

  /** 在 timeMs 时刻松开一轨；若正在 holding，按规则结算该长按。 */
  release(lane, timeMs) {
    if (!Number.isInteger(lane) || lane < 0 || lane > 3) throw new RangeError('lane must be 0..3');
    this.advance(timeMs);
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.lane !== lane) continue;
      const st = this.states[i];
      if (st.status !== 'holding') continue;
      if (timeMs >= n.endMs - WINDOW.GOOD) {
        return this._finalize(i, st.holdGrade, st.deltaMs, 'hold-release');
      }
      return this._finalize(i, 'MISS', null, 'early-release');
    }
    return null;
  }

  /** 当前成绩快照。accuracy 保留两位小数；rank 用 constants.rankFor。 */
  getResult() {
    const total = this.notes.length;
    const accuracy = total > 0 ? Math.round((this.score / (total * SCORE.PERFECT)) * 10000) / 100 : 0;
    const completed = this.judged === total;
    return {
      totalNotes: total,
      judged: this.judged,
      perfect: this.counts.PERFECT,
      great: this.counts.GREAT,
      good: this.counts.GOOD,
      miss: this.counts.MISS,
      score: this.score,
      maxCombo: this.maxCombo,
      accuracy,
      rank: rankFor(accuracy),
      fullCombo: completed && total > 0 && this.counts.MISS === 0,
      allPerfect: completed && total > 0 && this.counts.PERFECT === total,
      completed,
    };
  }
}

/**
 * 生成“全 PERFECT”的按键事件序列（每个 tap 按一下；每个 hold 按下后于 endMs 松开）。
 * 返回按 (timeMs, release 先, press 后) 排序的新数组。
 */
export function perfectEvents(chart) {
  const events = [];
  for (const n of chart.notes) {
    events.push({ timeMs: n.timeMs, lane: n.lane, type: 'press' });
    if (n.type === 'hold') {
      events.push({ timeMs: n.timeMs + n.durationMs, lane: n.lane, type: 'release' });
    }
  }
  events.sort((a, b) => {
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    if (a.type !== b.type) return a.type === 'release' ? -1 : 1;
    return a.lane - b.lane;
  });
  return events;
}

/**
 * 确定性重放：在 [0, untilMs] 内以 tickMs 推进引擎，并按时间顺序喂入 events。
 * events: [{timeMs, lane, type:'press'|'release'}]（会被复制、排序，不修改入参）。
 * 返回 getResult() 的结果对象。
 */
export function simulateReplay(chart, events = [], options = {}) {
  const tickMs = options.tickMs ?? TICK_MS;
  const horizon = options.untilMs ?? chart.durationMs;
  const queue = events
    .map((e, i) => ({ ...e, _i: i }))
    .sort((a, b) => a.timeMs - b.timeMs || (a.type === b.type ? 0 : a.type === 'release' ? -1 : 1) || a._i - b._i);

  const engine = new RhythmEngine(chart);
  engine.advance(0);
  let t = 0;
  let i = 0;
  while (t < horizon) {
    const nextT = Math.min(t + tickMs, horizon);
    while (i < queue.length && queue[i].timeMs <= nextT) {
      const e = queue[i++];
      if (e.timeMs < 0 || e.timeMs > horizon) continue;
      if (e.type === 'press') engine.press(e.lane, e.timeMs);
      else if (e.type === 'release') engine.release(e.lane, e.timeMs);
      else throw new TypeError('event type must be press or release');
    }
    engine.advance(nextT);
    t = nextT;
  }
  return engine.getResult();
}
