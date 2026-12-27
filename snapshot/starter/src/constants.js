/**
 * 《灯影节拍》共享常量。
 * 这些数值同时是 task.md 中写死的验收阈值：修改任何一项都必须同步修改文档与测试。
 */

export const LANES = 4;
export const LANE_LABELS = Object.freeze(['D', 'F', 'J', 'K']);
export const KEY_TO_LANE = Object.freeze({ KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 });
export const LANE_COLORS = Object.freeze(['#ffd166', '#4be3a1', '#5ab8ff', '#ff79d1']);

/** 判定窗口（鼠标/键盘输入时刻与音符判定时刻之差的绝对值，单位毫秒，含边界）。 */
export const WINDOW = Object.freeze({ PERFECT: 45, GREAT: 90, GOOD: 135 });

/** 每个音符满分 1000。准确率 = 实得总分 ÷ (音符数 × 1000) × 100。 */
export const SCORE = Object.freeze({ PERFECT: 1000, GREAT: 700, GOOD: 400, MISS: 0 });

/** 从高到低的第一档满足即所得评级。 */
export const RANK_THRESHOLDS = Object.freeze([[95, 'S'], [90, 'A'], [80, 'B'], [70, 'C'], [0, 'D']]);

/** 固定逻辑步长：120 Hz。 */
export const TICK_MS = 1000 / 120;

/** 音符从屏幕顶端落到判定线所用的毫秒数。 */
export const APPROACH_MS = 1600;

/** 同一轨道相邻两个音符之间：后一个的 timeMs 必须 ≥ 前一个结束时刻 + 200ms。 */
export const MIN_SAME_LANE_GAP_MS = 200;

export const DIFFICULTIES = Object.freeze(['入门', '中等', '困难', '专家']);

/** 按绝对偏差返回判定；超出 GOOD 窗口返回 null。 */
export function judgeDelta(deltaMs) {
  const a = Math.abs(deltaMs);
  if (a <= WINDOW.PERFECT) return 'PERFECT';
  if (a <= WINDOW.GREAT) return 'GREAT';
  if (a <= WINDOW.GOOD) return 'GOOD';
  return null;
}

/** 准确率（0..100 的原始值）→ 评级。 */
export function rankFor(accuracy) {
  for (const [min, rank] of RANK_THRESHOLDS) {
    if (accuracy >= min) return rank;
  }
  return 'D';
}
