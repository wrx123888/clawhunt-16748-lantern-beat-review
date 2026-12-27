/**
 * 谱面校验与统计 — STARTER 骨架（TODO）。
 * 规范见仓库根目录 docs/task.md 的 §5「谱面格式与约束」。
 */

/**
 * 校验一张谱面。
 * @param {unknown} raw
 * @returns {{ ok: boolean, errors: Array<{code: string, detail: string}>, chart: object | null }}
 *   errors 的 code 必须使用 docs/task.md §5.2 规定的稳定错误码。
 */
export function validateChart(raw) {
  throw new Error('TODO: implement validateChart (see docs/task.md §5)');
}

/**
 * 谱面统计。
 * @param {object} chart 已校验的谱面
 * @returns {{total:number, taps:number, holds:number, maxDensity:number,
 *            durationMs:number, bpm:number, firstNoteMs:number, lastNoteMs:number}}
 */
export function chartStats(chart) {
  throw new Error('TODO: implement chartStats (see docs/task.md §5.3)');
}
