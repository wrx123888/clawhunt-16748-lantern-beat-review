/**
 * input.js — 键盘输入控制器。D/F/J/K（以及 ← ↓ ↑ →）四轨，P 暂停，R 重开，Esc 返回选曲。
 * 只在 keydown/keyup 时回调；不读取、不阻断输入框（本游戏无输入框）。
 */
import { KEY_TO_LANE } from './constants.js';

const ARROW_TO_LANE = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };

export class InputController {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.down = new Set();
    this._kd = (e) => this._onKeyDown(e);
    this._ku = (e) => this._onKeyUp(e);
    this._blur = () => this._releaseAll();
    this._target = null;
  }

  attach(target = window) {
    this._target = target;
    target.addEventListener('keydown', this._kd);
    target.addEventListener('keyup', this._ku);
    target.addEventListener('blur', this._blur);
    return this;
  }

  detach() {
    if (!this._target) return;
    this._target.removeEventListener('keydown', this._kd);
    this._target.removeEventListener('keyup', this._ku);
    this._target.removeEventListener('blur', this._blur);
    this._target = null;
  }

  _laneOf(e) {
    return KEY_TO_LANE[e.code] ?? ARROW_TO_LANE[e.code];
  }

  _onKeyDown(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const lane = this._laneOf(e);
    if (lane !== undefined) {
      e.preventDefault();
      if (e.repeat || this.down.has(lane)) return;
      this.down.add(lane);
      this.handlers.onPress?.(lane);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyP') { e.preventDefault(); this.handlers.onKey?.('pause'); }
    else if (e.code === 'KeyR') { e.preventDefault(); this.handlers.onKey?.('restart'); }
    else if (e.code === 'Escape') { this.handlers.onKey?.('escape'); }
    else if (e.code === 'Space' || e.code === 'Enter') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      e.preventDefault();
      this.handlers.onKey?.('confirm');
    }
  }

  _onKeyUp(e) {
    const lane = this._laneOf(e);
    if (lane === undefined) return;
    e.preventDefault();
    if (!this.down.has(lane)) return;
    this.down.delete(lane);
    this.handlers.onRelease?.(lane);
  }

  _releaseAll() {
    for (const lane of Array.from(this.down)) this.handlers.onRelease?.(lane);
    this.down.clear();
  }
}
