/**
 * 纯逻辑节奏引擎 — STARTER 骨架（TODO）。
 * 要求：不依赖 DOM / 系统时钟 / 随机数；同一谱面 + 同一输入事件必须得到同一结果。
 * 细节见 docs/task.md §3「判定规则」与 §3.5「引擎 API」。
 */

export class RhythmEngine {
  /** @param {object} chart 已校验的谱面 */
  constructor(chart) {
    this.chart = chart;
    throw new Error('TODO: implement RhythmEngine (see docs/task.md §3)');
  }

  /** 把逻辑时间推进到 timeMs（不得回退），并自动结算已经过期的音符。 */
  advance(timeMs) {
    throw new Error('TODO: advance');
  }

  /** @returns 命中释义对象；空拍返回 null。 */
  press(lane, timeMs) {
    throw new Error('TODO: press');
  }

  /** @returns 结算释义对象（若此次松手完成长按）或 null。 */
  release(lane, timeMs) {
    throw new Error('TODO: release');
  }

  /** @returns {{totalNotes:number, judged:number, perfect:number, great:number,
   *   good:number, miss:number, score:number, maxCombo:number, accuracy:number,
   *   rank:string, fullCombo:boolean, allPerfect:boolean, completed:boolean}} */
  getResult() {
    throw new Error('TODO: getResult');
  }
}

/**
 * 生成一遍全 PERFECT 的按键事件列表（tap: 一次 press；hold: press + 在 endMs 处 release）。
 * @returns {Array<{type:'press'|'release', lane:number, timeMs:number}>}
 */
export function perfectEvents(chart) {
  throw new Error('TODO: perfectEvents');
}

/**
 * 固定逻辑步长的输入回放模拟（确定性）。
 * @param {object} chart
 * @param {Array<{type:'press'|'release', lane:number, timeMs:number}>} events
 * @param {{tickMs?: number, untilMs?: number}} [options]
 */
export function simulateReplay(chart, events, options = {}) {
  throw new Error('TODO: simulateReplay');
}
