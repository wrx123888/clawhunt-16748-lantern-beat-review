# 设计改版记录（Design Changelog）

> 《灯影节拍》题包 · 2026-12-26 · 版本 v0.1 → v1.0
> 这是甲方原始需求里的**加分项：设计改版记录**。每条写清「为什么改 → 改成什么 → 结果证据」。

| 版本 | 主题 | 一句话结果 |
|---|---|---|
| v0.1 | 选题与约束 | 选定「灯影节拍」四轨节奏音游；Canvas 2D + 零依赖 |
| v0.2 | 规则定稿 | 判定窗口/计分/准确率/评级/长按写成 write-once 常量 |
| v0.3 | 纯逻辑引擎 | 可 headless、可确定性重放；先测试后 UI |
| v0.4 | 谱面生成器 | 3 曲 ×4 难度 × 12 张 = 476?（见下）音符，全过校验 |
| v0.5 | UI / 视觉 | 上元灯会视觉；4 张真实截图；无 console 异常 |
| v1.0 | 验收包与文档 | 24 条测试全绿 + 10 项 rubric + 来源授权 |

---

## v0.1 — 选题（为什么是它）

- **目标**：ClawHunt #15360 要求「节奏音游·浏览器原生 Canvas/WebGL·困难」的**完整题包**，
  不是普通外包成品。交付物必须可训练/评测：一道题 + 起始工程 + 环境 + 参考成品 + 验收材料。
- **选题**：《灯影节拍》— 原创国风「上元灯会」主题的四轨下落式节奏音游。
  选它是因为 (a) 完全离线、零素材，(b) 规则可数学化 → 自动测试可靠，(c) 画面信息密度高，
  适合同时检验 Canvas、输入、时序与状态管理，(d) 题面有「困难」天然档位。
- **否决**：WebGL/Three.js（多一个外部依赖，违背零依赖）；纯 Canvas 弹幕/平台跳跃
  （判定时序不如音游可复现）；商业曲目采买（成本/授权不可控）。

## v0.2 — 规则定稿

- 判定窗口 **45 / 90 / 135 ms（含边界）**；分数 **1000 / 700 / 400 / 0**。
- `accuracy = score / (totalNotes × 1000) × 100`，**用 totalNotes 而不是已判定数**
  ——防止中途截图显示 100% 误导；四舍五入 2 位。
- 评级阈值 **95→S、90→A、80→B、70→C、其余 D**；`fullCombo`/`allPerfect` 只在 `completed`
  后成立。
- 长按：**起手不立刻计分**（否则提前松手重复计分）；松手 `< end−135` 判 MISS，
  `≥ end−135` 按起手等级结算；`advance` 到期自动完成（不强制松手）。
- 这些数值写进 `reference/src/constants.js`（注释「修改必须同步文档与测试」）。

## v0.3 — 纯逻辑引擎（测试先行）

- `engine.js` 完全无 DOM / 时钟 / 随机：`RhythmEngine.advance / press / release / getResult`；
  `perfectEvents(chart)`；`simulateReplay(chart, events, {tickMs:1000/120})`。
- 决策：**先做引擎 + 测试，再做渲染** —— 时序的正确性不靠肉眼。
- 时间单调：`advance` 回退抛 `RangeError`；`press/release` 先 `advance(t)`。
- 到期事件按「到期时刻」排序结算（避免一帧推进跨多个音符时顺序错）。
- 空拍 → `null`；holding 中同轨再按被忽略；同刻双押各自判定。
- 结果：`engine.test.mjs` 12 条 + `replay.test.mjs` 4 条。

## v0.4 — 谱面：确定性生成 + 可验证

- 放弃手工编谱（难保证 12 张、约束不越界），写 `tools/build_charts.py`，**随机种子固定**
  （1101 / 2202 / 3303）；同一脚本重跑得到字节一致的 JSON。
- 3 首歌 / BPM：灯市初上 96、雨打青瓦 128、长街灯火 150；难度随 BPM、密度、双押、长按增加。
- 12 张谱面（等级 / 音符数 / 长按数 / 最大密度 / 双押数）：

| 曲目·难度 | 等级 | 音符 | hold | maxDensity | 双押 |
|---|---:|---:|---:|---:|---:|
| 灯市初上 入门 | 2 | 64 | 2 | 2 | 0 |
| 灯市初上 中等 | 5 | 96 | 8 | 4 | 0 |
| 灯市初上 困难 | 8 | 128 | 6 | 7 | 10 |
| 灯市初上 专家 | 11 | 176 | 15 | 6 | 13 |
| 雨打青瓦 入门 | 3 | 80 | 1 | 3 | 0 |
| 雨打青瓦 中等 | 6 | 112 | 9 | 4 | 0 |
| 雨打青瓦 困难 | 9 | 180 | 16 | 6 | 10 |
| 雨打青瓦 专家 | 12 | 240 | 25 | 8 | 28 |
| 长街灯火 入门 | 4 | 96 | 3 | 3 | 0 |
| 长街灯火 中等 | 7 | 150 | 5 | 6 | 0 |
| 长街灯火 困难 | 10 | 224 | 11 | 7 | 10 |
| 长街灯火 专家 | 13 | 300 | 20 | 8 | 26 |

  **合计 1846 个音符**（64+96+128+176+80+112+180+240+96+150+224+300），全部 `validateChart.ok`。
- **发现并修复**：首次生成后，`charts/index.json` 的 `file` 是 `opening/easy.json`（缺 `charts/`
  前缀），`tests` 读文件时报 `ENOENT ... lantern-beat\opening\easy.json`。
  → 修正生成器把 `file` 写成 `charts/opening/easy.json`，重生成后 **24/24 通过**。
- 生成器对每条约束「先造后验」：同轨 200ms 间隔、时间排序、hold ≥135、越界 ≤ durationMs。

## v0.5 — UI 与视觉

- 视觉方向：**墨蓝夜色 + 暖金灯火**，`#03050d` 深底、`#ffd166` 金、楷体标题 + Bahnschrift 数字；
  4 轨用金/青/蓝/粉四色；全 Canvas 程序化绘制（无图片）。
- 菜单：3 张曲卡紧排，每卡 4 个难度按钮（`Lv.x · N 音符`）、最佳成绩占位；底部键位提示。
- 游玩：960×640 画布内，轨道区 311→661、判定线 y=530、按键区 y=573；HUD 左右上角 +
  左中连击 + 左下计数 + 底部进度条；判定文字浮现在判定线附近。
- 决策：把「暂停按钮」放右上角，键鼠都可达；触屏 `#laneButtons` 的 4 个透明按钮覆盖轨道底部。
- 弹窗层：暂停层（继续/重开/返回）、结算页（评级大字、成绩、徽标、最佳）、loading/fatal。
- **回退**：曾考虑每帧全量重画 Canvas 背景星空（`drawBackground`）；最终用 `drawAmbient`
  只在菜单/暗层调用，游玩时缓存渐变，减少开销。
- 实测（Chrome 158 headless，1280×800 视口）：`screenshots/title.png`、`play.png`、
  `pause.png`、`result.png` 均成功——见 `docs/verification.md §3`。页面无 console 错误。
- **工具链修复（非游戏 bug）**：
  - `node --test tests/` 在 Windows 下报 `Cannot find module ...\tests` → 改用
    `node --test "tests/*.test.mjs"`（`package.json` 已同步）。
  - `os.tmpdir()` 的 `mkdtemp` 在沙箱 EPERM → capture 的 Chrome profile 改放项目下
    `.capture-profile-<pid>`。
  - 沙箱里 Node `child_process.spawn(Chrome)` 立即以 `0x80000003` 退出 →
    `capture.mjs` 支持 `CDP_EXTERNAL=1`，由 PowerShell `Start-Process` 起 Chrome（见 verification §3）。

## v1.0 — 验收包与文档

- 添加：`docs/task.md`（原始需求，阈值全写死）、`acceptance-matrix.md`（5 条 AC 逐条映射）、
  `playtest-rubric.md`（10 项 ×10 分）、`SOURCES.md` + `LICENSE.md`（来源授权）、
  `docs/design-changelog.md`（本文件）、`ai-dev-trace.md`、`playtest-feedback.md`、
  `verification.md`、`docs/file-manifest.sha256`。
- 添加 `starter/`（去掉所有解法逻辑的 TODO 脚手架，1 张示例谱面）；`tests.html` 零依赖浏览器测试页；
  `tools/verify_bundle.py` 一键结构+哈希+测试验证。
- 最终自检：`node --test "tests/*.test.mjs"` → tests 24 / pass 24 / fail 0；
  `node tools/replay.mjs tests/replays/all-perfect.json` → `{"accuracy":100,"maxCombo":128,"rank":"S"}`；
  `verify_bundle.py` → PASS。

## 被否决 / 未纳入（明确不做）

| 想法 | 否决原因 |
|---|---|
| 联网排行榜 / 账号 | 违反离线与隐私要求；超出范围 |
| 引入 Three.js 或 npm 包 | 违反「浏览器原生、零依赖」；且增加评测不确定性 |
| 外部音频/图片（含 CC0） | 增加来源与授权举证；程序化合成更干净 |
| 运行时随机谱面 | 「可复现」要求固定谱面；随机只留给生成器（seed 固定） |
| 多人/原生 App/商业曲目 | 与订单排除项一致，不做 |
