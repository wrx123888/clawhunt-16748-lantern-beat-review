# 来源与生成方式（SOURCES）

本文件描述 `16748-lantern-beat-review` 交付包内每一类内容的来源。版本基线：`snapshot/` 的 Git commit `397921009b050c4b4baeb53ed27f777c8893f979`。

## 1. 被评游戏：`snapshot/`（原样冻结拷贝）

- `snapshot/reference/`、`starter/`、`charts/`、`tests/`、`tests.html`、`tools/`、`screenshots/`、`docs/`、`README.md`、`LICENSE.md`、`package.json` 等：来自原创项目《灯影节拍》v1.0 的完整快照（本交付方在 ClawHunt 订单 #15360 原创完成）；逐文件来源/哈希详见 `snapshot/docs/SOURCES.md` 与 `snapshot/docs/file-manifest.sha256`。
- 原包声明：100% 原创；Canvas 2D 程序化绘制；音效由 Web Audio 实时合成；谱面由确定性脚本生成；无第三方 npm 包/字体/图片/音频/外链；无真人隐私、生产数据、账号或有效凭证。
- 仅作被评对象冻结保存，未修改源码。评审核对到的两个问题均在这个冻结版本中（未用修复版掩盖）。
- Git 基线：本交付根 `.git` 的第一个 commit `397921009b050c4b4baeb53ed27f777c8893f979`（message: `Freeze Lantern Beat v1.0 source for independent playtest review`），包含原样 `snapshot/`。

## 2. 本轮新增的评审内容

- `review/report.md`、`review/coverage.md`、`review/retest.md`、`review/rubric.md`（后者原样复制自 `snapshot/docs/playtest-rubric.md`，只加来源说明头）、`README.md`、`SOURCES.md`、`LICENSE.md`：本轮由 deepseek-harness 撰写；评分和结论来自本轮实测。
- `review/scores.json`、`review/summary.csv`、`review/issues.jsonl`、`review/evidence-index.json`：从本轮 `review/sessions/*/run.json` 与 `review/evidence/` 的原始数据生成/手写；问题 LB-001/002 均有实际复现证据。
- `review/sessions/S1-opening-hard/`、`S2-rain-normal-pause-restart/`、`S3-longstreet-expert-persistence/`：由 `tools/review_playtest.py` 用 Playwright 1.66.1 + 本机 Google Chrome 158.0.8127.108 真实运行 `snapshot/reference/` 产生（截图 1280×800、真实 page.keyboard/鼠标事件、原始 console、engine history、localStorage、时间戳）。时间 2026-12-27T05:06Z–05:18Z。
- `review/evidence/node-tests.txt`：本轮重跑 `node --test "snapshot/tests/*.test.mjs"` 的真实 stdout/stderr（24 pass / 0 fail）。
- `review/evidence/browser-tests-summary.json`、`browser-tests-dom.html`：本轮真实 Chrome 重跑原包 `tests.html` 的结果（12/12 PASS，另 console 404 一条）。
- `review/evidence/replay-results.txt`：重跑原包 `snapshot/tools/replay.mjs` 三个 fixtures 的 stdout。
- `review/evidence/verify-bundle.txt`：重跑原包 `snapshot/tools/verify_bundle.py` 的 49 项 PASS 输出。
- `review/evidence/pointer-path.json`、`pointer-hit.png`：补充真实 page.mouse 指针 tap 测试（lane0 PERFECT delta 9ms）。
- `review/evidence/keyboard-confirm.json`：补充真实 Enter/Space/Escape 的菜单与结算确认路径。
- `review/evidence/contrast-and-a11y-static.json`：静态 WCAG 对比度/HTML 标签/focus-visible 审计（非屏幕阅读器测试）。
- `review/screenshots/browser-tests.png`：上述浏览器测试页的真实截图。
- `tools/review_playtest.py`、`tools/repro_playtest.mjs`、`tools/validate_review.py`、`schema/*.schema.json`：本轮原创自动化工具/模式定义；详见文件内注释；无第三方包（Python 环境已有 Playwright/Pillow/PyAV 为评审依赖）。
- `MANIFEST.sha256`：生成自本目录所有文件的 sha256（不含自身和 `.git`）。

## 3. 来源声明与边界

- 评审观察是**AI 自动化试玩**，不是真人玩家/真人听感/官方验收结论；不借用原包历史 `docs/playtest-feedback.md` 的 98 分作为本轮分数。
- 未使用第三方素材、外部网络请求、账号、真实用户隐私或生产数据。本地 Chrome 仅作自动化游览器；原始日志保留本机 localhost 端口和路径。
- 所有来源/授权声明覆盖本轮评审文本、截图、日志、工具脚本及冻结游戏快照。原始游戏快照自身的授权条款见 `snapshot/LICENSE.md` 与 `snapshot/docs/SOURCES.md`，不改动。

## 复核材料的来源

`tools/audit_sessions.py`、`review/audit.md` 和 `review/audit.json` 为本单新增的原创核验脚本、说明及派生统计，依照同包 LICENSE.md 授权。脚本只读本包两批会话、谱面及日志。改动的复跑入口保护存档，不改变受评游戏代码。
