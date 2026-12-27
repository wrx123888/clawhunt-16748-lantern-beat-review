/**
 * 最佳成绩持久化（localStorage）— STARTER 骨架（TODO）。
 * 建议 key：lanternBeat.best.v1；以谱面 id 为键。
 */

export class BestStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
  }
  /** @returns 该谱面的历史最佳（没有则返回 null） */
  get(chartId) { throw new Error('TODO: get'); }

  /**
   * 若 result 更好则更新最佳并写入存储。
   * @returns {{record: object, isNewBest: boolean}}
   */
  update(chartId, result) { throw new Error('TODO: update'); }
}
