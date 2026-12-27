/**
 * Canvas 2D 渲染 — STARTER 骨架（TODO）。
 * 只允许程序化绘制：无图片、无字体资源、无第三方库。
 * 目标分辨率为 960×640（index.html 中的 canvas 已设好）。
 */

export const LAYOUT = Object.freeze({
  width: 960, height: 640,
  // TODO: 定义轨道区 / 判定线 / 按键区的几何布局
});

/** 轨道中心 x 坐标。 */
export function laneCenter(lane) {
  throw new Error('TODO: laneCenter');
}

export class Renderer {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  drawBackground(now) { /* TODO: 选曲界面的氛围背景 */ }
  drawAmbient(now) { /* TODO: 选曲界面的氛围背景 */ }

  /**
   * 绘制一帧游玩画面（含 HUD、轨道、音符、长按、判定线、判定文字）。
   * @param {{chart:object, engine:object, timeMs:number, auto:boolean}} g
   */
  drawPlay(g, now) { throw new Error('TODO: drawPlay'); }

  drawCountdown(seconds, chart) { /* TODO */ }
  drawDim(alpha) { /* TODO */ }
}
