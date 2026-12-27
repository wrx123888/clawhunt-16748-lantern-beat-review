/**
 * render.js — 纯 Canvas 2D 程序化渲染器（无图片、无外部字体、无第三方库）。
 * 固定 960×640 的逻辑分辨率，CSS 负责等比缩放。
 */
import { LANES, LANE_COLORS, LANE_LABELS, WINDOW, APPROACH_MS } from './constants.js';

export const LAYOUT = Object.freeze({
  W: 960,
  H: 640,
  fieldLeft: 311,
  laneW: 80,
  laneGap: 6,
  fieldTop: 76,
  hitY: 530,
  keyY: 573,
});

export function laneCenter(i) {
  return LAYOUT.fieldLeft + LAYOUT.laneW / 2 + i * (LAYOUT.laneW + LAYOUT.laneGap);
}

const UI_FONT = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";
const NUM_FONT = "Consolas, 'Cascadia Mono', 'Courier New', monospace";

const JCOL = {
  PERFECT: '#ffd166',
  GREAT: '#4be3a1',
  GOOD: '#5ab8ff',
  MISS: '#ff607a',
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = LAYOUT.W;
    canvas.height = LAYOUT.H;
    this.ctx = canvas.getContext('2d');

    const rnd = mulberry32(20261225);
    this.lanterns = [
      { x: 62, y: 126, r: 25, c: '#ffb454', p: 0.3 },
      { x: 120, y: 308, r: 15, c: '#ff8f5a', p: 1.7 },
      { x: 46, y: 470, r: 18, c: '#ffd166', p: 2.4 },
      { x: 894, y: 102, r: 28, c: '#ffb454', p: 1.1 },
      { x: 856, y: 292, r: 16, c: '#ff79d1', p: 2.2 },
      { x: 916, y: 444, r: 17, c: '#ffd166', p: 0.8 },
      { x: 196, y: 82, r: 11, c: '#ff8f5a', p: 3.2 },
      { x: 716, y: 84, r: 9, c: '#5ab8ff', p: 2.9 },
    ];
    this.stars = Array.from({ length: 70 }, () => ({
      x: 24 + rnd() * 912,
      y: 18 + rnd() * 330,
      r: 0.6 + rnd() * 1.5,
      a: 0.15 + rnd() * 0.4,
      p: rnd() * 6.28,
    }));
  }

  // ---------- backdrop ----------
  drawBackground(now = 0, dark = 1) {
    const { ctx } = this;
    const W = LAYOUT.W, H = LAYOUT.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#060a1b');
    g.addColorStop(0.55, '#0b1130');
    g.addColorStop(1, '#190b24');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 远处月亮 / 暖色天光
    const moon = ctx.createRadialGradient(760, 124, 8, 760, 124, 190);
    moon.addColorStop(0, 'rgba(255, 214, 150, 0.26)');
    moon.addColorStop(0.28, 'rgba(255, 190, 110, 0.10)');
    moon.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = moon;
    ctx.fillRect(520, 0, 440, 380);
    ctx.beginPath();
    ctx.arc(760, 124, 47, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 230, 180, 0.18)';
    ctx.fill();

    // 星屑
    for (const s of this.stars) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 236, 200, ${s.a * (0.65 + 0.35 * Math.sin(now / 900 + s.p))})`;
      ctx.fill();
    }

    // 灯笼
    for (const l of this.lanterns) {
      const bob = Math.sin(now / 1100 + l.p) * 5;
      const y = l.y + bob;
      ctx.strokeStyle = `rgba(255, 190, 120, ${0.16 * dark})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(l.x, -10);
      ctx.lineTo(l.x, y - l.r - 8);
      ctx.stroke();

      const glow = ctx.createRadialGradient(l.x, y, 2, l.x, y, l.r * 4.4);
      glow.addColorStop(0, `rgba(255, 190, 110, ${0.28 * dark})`);
      glow.addColorStop(0.45, `rgba(255, 160, 80, ${0.10 * dark})`);
      glow.addColorStop(1, 'rgba(255, 160, 80, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(l.x, y, l.r * 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = l.c;
      ctx.globalAlpha = 0.68 * dark;
      ctx.beginPath();
      ctx.roundRect(l.x - l.r * 0.62, y - l.r, l.r * 1.24, l.r * 2, l.r * 0.45);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.roundRect(l.x - l.r * 0.32, y - l.r * 0.7, l.r * 0.25, l.r * 1.4, l.r * 0.12);
      ctx.fill();
      ctx.fillStyle = '#2a1a10';
      ctx.fillRect(l.x - l.r * 0.5, y - l.r - 3, l.r, 4);
      ctx.fillRect(l.x - l.r * 0.5, y + l.r - 1, l.r, 4);
    }

    // 顶部/底部压暗，增强 DOM 文本对比
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(3,5,15,0.35)');
    shade.addColorStop(0.4, 'rgba(3,5,15,0)');
    shade.addColorStop(1, 'rgba(3,5,15,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
  }

  drawAmbient(now) {
    this.drawBackground(now, 1);
  }

  // ---------- playfield ----------
  _drawField(now, g) {
    const { ctx } = this;
    const play = this._playActive;
    const x0 = LAYOUT.fieldLeft;
    const laneSpan = LAYOUT.laneW + LAYOUT.laneGap;
    const totalW = LANES * laneSpan - LAYOUT.laneGap;
    const top = 62, bottom = 596;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0 - 12, top, totalW + 24, bottom - top, 18);
    ctx.fillStyle = 'rgba(6, 9, 26, 0.66)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 216, 150, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 每条轨道：自下而上的同色微光
    for (let i = 0; i < LANES; i++) {
      const lx = x0 + i * laneSpan;
      const lg = ctx.createLinearGradient(0, LAYOUT.hitY, 0, top);
      lg.addColorStop(0, this._rgba(LANE_COLORS[i], 0.16));
      lg.addColorStop(1, this._rgba(LANE_COLORS[i], 0.01));
      ctx.fillStyle = lg;
      ctx.fillRect(lx, top + 2, LAYOUT.laneW, bottom - top - 4);
      if (i > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.moveTo(lx - LAYOUT.laneGap / 2, top + 8);
        ctx.lineTo(lx - LAYOUT.laneGap / 2, bottom - 14);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 判定线
    const grad = ctx.createLinearGradient(x0 - 12, 0, x0 + totalW + 12, 0);
    LANE_COLORS.forEach((c, i) => grad.addColorStop(i / (LANES - 1), c));
    ctx.save();
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 14;
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.roundRect(x0 - 12, LAYOUT.hitY - 2, totalW + 24, 4, 2);
    ctx.fill();
    ctx.restore();

    // 键位提示
    for (let i = 0; i < LANES; i++) {
      const cx = laneCenter(i);
      const recent = g && g.engine ? this._recentHit(g, i) : 0;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx - 19, LAYOUT.keyY - 17, 38, 34, 9);
      ctx.fillStyle = recent ? this._rgba(LANE_COLORS[i], 0.28) : 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.strokeStyle = this._rgba(LANE_COLORS[i], recent ? 0.95 : 0.45);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = recent ? '#ffffff' : this._rgba(LANE_COLORS[i], 0.95);
      ctx.font = `700 18px ${NUM_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(LANE_LABELS[i], cx, LAYOUT.keyY + 1);
      ctx.restore();
    }
  }

  _rgba(hex, a) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const gch = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${gch}, ${b}, ${a})`;
  }

  _recentHit(g, lane) {
    const h = g.engine.history;
    for (let i = h.length - 1; i >= 0; i--) {
      const e = h[i];
      if (e.timeMs < g.timeMs - 160) break;
      if (e.judgement !== 'MISS' && e.noteIndex >= 0) {
        const n = g.engine.notes[e.noteIndex];
        if (n && n.lane === lane) return 1;
      }
    }
    return 0;
  }

  _drawNotes(g, now) {
    const { ctx } = this;
    const { chart, engine, timeMs } = g;
    const span = LAYOUT.hitY - LAYOUT.fieldTop;

    ctx.save();
    ctx.beginPath();
    ctx.rect(LAYOUT.fieldLeft - 6, 60, LANES * (LAYOUT.laneW + LAYOUT.laneGap) - LAYOUT.laneGap + 12, LAYOUT.hitY - 60 + 8);
    ctx.clip();

    for (let i = 0; i < engine.notes.length; i++) {
      const n = engine.notes[i];
      const st = engine.states[i];
      if (st.status === 'done') continue;
      const delta = n.timeMs - timeMs;
      if (delta > APPROACH_MS) break; // notes 按 timeMs 排序
      if (delta < -WINDOW.GOOD) continue;

      const cx = laneCenter(n.lane);
      const w = LAYOUT.laneW - 14;
      const yHead = LAYOUT.hitY - (delta / APPROACH_MS) * span;
      const color = LANE_COLORS[n.lane];

      if (n.type === 'hold') {
        const dEnd = n.endMs - timeMs;
        let yTail = LAYOUT.hitY - (dEnd / APPROACH_MS) * span;
        let yBody = yHead;
        if (st.status === 'holding') {
          yBody = LAYOUT.hitY;
          yTail = Math.min(yTail, LAYOUT.hitY);
        }
        if (yTail < yBody) {
          ctx.save();
          ctx.globalAlpha = 0.30;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(cx - w / 2 + 12, yTail, w - 24, yBody - yTail, 12);
          ctx.fill();
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(cx - w / 2 + 12, yTail, w - 24, yBody - yTail, 12);
          ctx.stroke();
          ctx.restore();
        }
        if (st.status !== 'holding') {
          this._drawNoteCap(ctx, cx, yHead, w, 30, color, true);
        } else {
          // 按住时判定线上闪烁
          ctx.save();
          ctx.fillStyle = this._rgba(color, 0.8);
          ctx.shadowColor = color;
          ctx.shadowBlur = 22;
          ctx.beginPath();
          ctx.roundRect(cx - w / 2, LAYOUT.hitY - 8, w, 16, 8);
          ctx.fill();
          ctx.restore();
        }
      } else {
        this._drawNoteCap(ctx, cx, yHead, w, 28, color, false);
      }
    }
    ctx.restore();
  }

  _drawNoteCap(ctx, cx, cy, w, h, color, hold) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    const lg = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    lg.addColorStop(0, '#fff8e8');
    lg.addColorStop(0.22, color);
    lg.addColorStop(1, this._rgba(color, 0.8));
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (hold) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawEffects(g) {
    const { ctx } = this;
    const h = g.engine.history;
    const timeMs = g.timeMs;

    // 每个轨道的最近判定文字
    const latest = new Map();
    for (let i = 0; i < h.length; i++) {
      const e = h[i];
      const age = timeMs - e.timeMs;
      if (age > 520) continue;
      const n = g.engine.notes[e.noteIndex];
      if (n) latest.set(n.lane, e);
    }
    for (const [lane, e] of latest) {
      const age = timeMs - e.timeMs;
      const a = Math.max(0, 1 - age / 520);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = JCOL[e.judgement] || '#fff';
      ctx.font = `800 18px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(e.judgement, laneCenter(lane), LAYOUT.hitY - 42 - age * 0.03);
      ctx.restore();
    }

    // 命中时在判定线上打一圈光
    for (let i = h.length - 1; i >= 0; i--) {
      const e = h[i];
      const age = timeMs - e.timeMs;
      if (age > 220) break;
      if (e.judgement === 'MISS') continue;
      const n = g.engine.notes[e.noteIndex];
      if (!n) continue;
      const cx = laneCenter(n.lane);
      const r = 26 + age * 0.22;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 220) * 0.55;
      ctx.strokeStyle = JCOL[e.judgement];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, LAYOUT.hitY, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawHud(g, now) {
    const { ctx } = this;
    const r = g.engine.getResult();

    // 左上：曲名与难度
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff5dc';
    ctx.font = `700 20px ${UI_FONT}`;
    ctx.fillText(g.chart.title, 30, 38);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = `500 13px ${UI_FONT}`;
    ctx.fillText(`${g.chart.difficulty} · Lv.${g.chart.level} · ${g.chart.bpm} BPM`, 30, 56);

    // 右上：分数与准确率
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb0d0';
    ctx.font = `500 12px ${UI_FONT}`;
    ctx.fillText('SCORE', 930, 25);
    ctx.fillStyle = '#fff5dc';
    ctx.font = `700 26px ${NUM_FONT}`;
    ctx.fillText(String(r.score).padStart(6, '0'), 930, 52);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = `500 13px ${UI_FONT}`;
    ctx.fillText(`${r.accuracy.toFixed(2)}%`, 930, 74);

    // 左侧：连击
    ctx.textAlign = 'center';
    if (g.engine.combo >= 2) {
      ctx.fillStyle = 'rgba(255, 240, 200, 0.92)';
      ctx.font = `800 68px ${NUM_FONT}`;
      ctx.fillText(String(g.engine.combo), 150, 332);
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 15px ${UI_FONT}`;
      ctx.fillText('C O M B O', 150, 358);
    }
    if (r.fullCombo && r.completed) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 16px ${UI_FONT}`;
      ctx.fillText('FULL COMBO', 150, 390);
    }

    // 左下：判定计数
    const y0 = 470;
    const cnts = [['PERFECT', r.perfect, JCOL.PERFECT], ['GREAT', r.great, JCOL.GREAT]];
    const cnts2 = [['GOOD', r.good, JCOL.GOOD], ['MISS', r.miss, JCOL.MISS]];
    ctx.textAlign = 'left';
    ctx.font = `600 12px ${UI_FONT}`;
    cnts.forEach(([lab, val, c], i) => {
      ctx.fillStyle = c;
      ctx.fillText(lab, 32, y0 + i * 22);
      ctx.textAlign = 'right';
      ctx.fillText(String(val), 142, y0 + i * 22);
      ctx.textAlign = 'left';
    });
    cnts2.forEach(([lab, val, c], i) => {
      ctx.fillStyle = c;
      ctx.fillText(lab, 32, y0 + 50 + i * 22);
      ctx.textAlign = 'right';
      ctx.fillText(String(val), 142, y0 + 50 + i * 22);
      ctx.textAlign = 'left';
    });

    // 播放进度
    const p = Math.max(0, Math.min(1, g.timeMs / g.chart.durationMs));
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(28, 616, 904, 6, 3);
    ctx.fill();
    const pg = ctx.createLinearGradient(28, 0, 932, 0);
    pg.addColorStop(0, '#ffd166');
    pg.addColorStop(1, '#ff79d1');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.roundRect(28, 616, Math.max(6, 904 * p), 6, 3);
    ctx.fill();

    if (g.auto) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(75, 227, 161, 0.9)';
      ctx.font = `700 12px ${NUM_FONT}`;
      ctx.fillText('AUTO PLAY', 480, 26);
    }
    ctx.restore();
  }

  drawPlay(g, now) {
    this.drawBackground(now, 0.85);
    this._drawField(now, g);
    this._drawNotes(g, now);
    this._drawEffects(g);
    this._drawHud(g, now);
  }

  drawCountdown(seconds, chart) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,18,0.52)';
    ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 120px ${NUM_FONT}`;
    ctx.shadowColor = '#ffb454';
    ctx.shadowBlur = 38;
    ctx.fillText(String(seconds), LAYOUT.W / 2, LAYOUT.H / 2 - 22);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e7dcc0';
    ctx.font = `600 20px ${UI_FONT}`;
    ctx.fillText(chart ? `${chart.title} · ${chart.difficulty} Lv.${chart.level}` : '', LAYOUT.W / 2, LAYOUT.H / 2 + 96);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = `500 14px ${UI_FONT}`;
    ctx.fillText('D · F · J · K 对应四轨 — 准备好，灯要亮了', LAYOUT.W / 2, LAYOUT.H / 2 + 132);
    ctx.restore();
  }

  drawDim(alpha = 0.5) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = `rgba(3,6,18,${alpha})`;
    ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
    ctx.restore();
  }
}
