/**
 * 键盘 / 鼠标 / 触屏输入 — STARTER 骨架（TODO）。
 * D F J K（以及方向键）对应 4 条轨道；P 暂停、R 重开、Esc 返回、Enter/Space 确认。
 */

export class InputController {
  /**
   * @param {{onPress:(lane:number)=>void, onRelease:(lane:number)=>void,
   *          onKey:(action:string)=>void}} handlers
   */
  constructor(handlers) {
    this.handlers = handlers;
  }
  attach(target = window) { throw new Error('TODO: attach'); }
  detach() {}
}
