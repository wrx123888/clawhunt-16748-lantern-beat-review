/**
 * 入口 — STARTER 骨架（TODO）。
 *
 * 结构提示（index.html 的 id 已全部就位）：
 *   #menu #songList #playUI #laneButtons #btnPause #pauseOverlay #btnResume
 *   #btnRestart #btnQuit #result #resRank #resSong #resBadge #resScore #resAcc
 *   #resCombo #resPerfect #resGreat #resGood #resMiss #resBest #btnRetry #btnMenu
 *   #loading #fatal
 *
 * 流程：loading → menu（3 首曲 × 4 档难度）→ play（3 秒倒计时，rAF 驱动）
 *       → pause（P / 按钮）→ result（得分、准确率、连击、评级、最佳记录）
 *
 * 只需要保证最终行为符合 docs/task.md。你完全可以重写这个文件与所有模块的 API，
 * 但请为可复现验证保留 docs/task.md §3.5 的引擎导出（RhythmEngine、perfectEvents、
 * simulateReplay）以及 chart.js 的 validateChart / chartStats。
 */

const loading = document.getElementById('loading');
const fatal = document.getElementById('fatal');

// TODO: 把这里替换成真正的实现。
if (loading) loading.textContent = '《灯影节拍》Starter 尚未实现 — 请先阅读 docs/task.md 与 starter/README.md';
if (fatal) fatal.classList.add('hidden');

export {};
