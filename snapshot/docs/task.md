# 《灯影节拍》— 浏览器原生 Canvas 节奏音游（困难）· 原始需求

> 题包版本：1.0　|　对应 ClawHunt 订单 #15360「B2 浏览器原生 Canvas/WebGL·节奏音游·困难·#06348」
> 本题包是一道**完整、可复现、可自动/人工验收**的 AI 代码智能体评测题。
> `docs/task.md`（本文件）是**原始需求**；`reference/` 是**参考成品**；`starter/` 是**起始工程**。

---

## 0. 一句话题目

只用浏览器原生的 HTML / CSS / ES Modules 与 Canvas 2D，从 `starter/` 出发完成一个四轨下落式
节奏音游《灯影节拍》：**选曲 → 游玩（tap + hold）→ 暂停 → 结算 → 最佳记录**全流程可运行，
判定与计分完全确定、可重放，达到「困难」难度可玩的完整程度。

## 1. 背景与目标

客户要一道「节奏音游·浏览器原生 Canvas/WebGL·困难」的**完整游戏开发题**，用于 AI 模型的
训练与评测。题包必须包含：原始需求、起始工程/素材、可复现运行环境、参考成品，以及至少
一种验收材料（可执行测试程序或含 rubric 的 Agent 试玩方案）。

**本题的难度口径**：浏览器原生 Canvas 节奏音游的**困难**档。参考成品给出一个可玩的高完成度
基准（3 首原创曲 × 4 档难度，共 12 张谱面）；答题者的作品须至少做到「困难」档可完整通关，
并满足本文件第 3–6 节的全部行为规范。

## 2. 技术约束（R1）

- 纯浏览器原生：HTML + CSS + 原生 ES Modules（`<script type="module">`）+ **Canvas 2D**。
  WebGL 可选，但参考成品只用 Canvas 2D。
- **零第三方库、零 CDN、零网络请求、零外部素材文件**：不得引入 npm 包、字体文件、图片、
  音频文件或后端服务。所有画面程序化绘制，音效用 Web Audio 实时合成。
- 页面内 canvas 的内部分辨率为 **960 × 640**；`index.html` 已写好页面骨架与全部 id。
- Node.js **≥ 20** 只用于跑自动测试（`node --test`），不是运行游戏的前置条件。
  运行游戏只需一个静态文件服务器：`python -m http.server 8000`（Python 3 标准库）。
- 不修改浏览器的全局对象；不使用外部网络。

## 3. 玩法与判定规则（R2–R5）

### 3.1 盘面与输入

- **4 条轨道**，编号 `0..3`（左→右）；默认键位 **D / F / J / K**，同时支持方向键
  `ArrowLeft / ArrowDown / ArrowUp / ArrowRight` 对应 `0..3`。
- 也支持**鼠标 / 触屏**按住轨道底部的按键区（`#laneButtons button[data-lane]`）击打。
- 音符从轨道上方自上而下接近判定线；`APPROACH_MS = 1600`（音符提前 1600ms 出现在顶端）。
- 两种音符：`tap`（单点）与 `hold`（长按，`durationMs ≥ 135`）。
- 逻辑固定步长 `TICK_MS = 1000 / 120`（120 Hz）；所有时间用毫秒整数表达。

### 3.2 判定窗口与计分（R3）

以输入时刻与音符 `timeMs` 的**绝对差**判定，**含边界**：

| 判定 | 偏差 `|Δ|` | 分值 |
|---|---:|---:|
| PERFECT | ≤ 45 ms | 1000 |
| GREAT | ≤ 90 ms | 700 |
| GOOD | ≤ 135 ms | 400 |
| MISS | > 135 ms | 0 |

- 音符超过 `timeMs + 135ms` 仍未被按 → 自动记 **MISS**（由 `advance` 结算）。
- **空拍**（没有可判定音符时按键）不扣分、不打断连击。
- 连击 `combo`：任何非 MISS 判定 +1；MISS 清零；记录 `maxCombo`。
- `score` = 所有已判定音符分值之和；每个音符满分 1000。
- `accuracy` = `score / (totalNotes * 1000) * 100`，四舍五入保留 **2 位小数**。
- 评级：`accuracy ≥ 95 → S`，`≥ 90 → A`，`≥ 80 → B`，`≥ 70 → C`，否则 `D`。
- `fullCombo` = 全部判定完成且 0 MISS；`allPerfect` = 全部判定完成且全部 PERFECT。
- 同一时刻不同轨道的两个音符（双押）**各自判定**，连击依次累计。

### 3.3 长按（R4）

- 在 GOOD 窗口内按下长按头：记下起手等级 `holdGrade`，状态进入 `holding`，
  **此时不立即计分 / 不计入 counts**，连击也不变。
- `advance(t)` 到达 `endMs = timeMs + durationMs` 时，按 `holdGrade` 自动完成
  （`reason:'hold-complete'`）——**不强制要求松手**。
- `release(lane, t)`：
  - `t >= endMs − 135` → 正常完成，按 `holdGrade` 结算（`reason:'hold-release'`）；
  - `t < endMs − 135` → **MISS**（`reason:'early-release'`）。
- `holding` 期间同轨再次 `press` 被忽略（不消耗后续音符）。
- 长按完成后的判定、计分与普通音符相同。

### 3.4 引擎 API 契约（R11，测试依赖）

`reference/src/engine.js` 必须导出（starter 保留了同名签名）：

```js
export class RhythmEngine {
  constructor(chart)
  advance(timeMs)          // 时间不得回退（回退抛 RangeError）；自动结算到期 MISS / 长按完成
  press(lane, timeMs)      // 返回判定条目 / 长按起手对象 / 未命中 null
  release(lane, timeMs)    // 返回结算条目，或 null
  getResult()              // 见下
  // 可读字段：timeMs, counts{PERFECT,GREAT,GOOD,MISS}, score, combo, maxCombo,
  //           judged, history, done, notes, states
}
export function perfectEvents(chart)            // 全 PERFECT 事件序列
export function simulateReplay(chart, events, options = { tickMs, untilMs })
```

- `press(lane, t)`：`t` 必须 ≥ 当前 `timeMs`。在该轨 earliest pending 音符的
  `|t − note.timeMs| ≤ 135` 时受理。
  - tap → 直接结算并返回 history entry：`{ noteIndex, noteId, judgement, deltaMs, reason:'press', timeMs }`；
  - hold → 返回 `{ hold:true, noteIndex, noteId, judgement:<起手等级>, deltaMs }`；
  - 空拍 → 返回 `null`，不改变任何计数。
- `release(lane, t)` 同上推进时间；只处理该轨 `holding` 的长按。
- `advance(timeMs)` 按到期时间的先后结算：`holding` 期满 → 按 `holdGrade` 完成；
  `pending` 且 `timeMs > note.timeMs+135` → MISS（`reason:'miss'`）。
- `getResult()` 返回
  `{ totalNotes, judged, perfect, great, good, miss, score, maxCombo, accuracy, rank, fullCombo, allPerfect, completed }`。
  `accuracy` 为 0..100 的两位小数数字（可整数）。
- `perfectEvents(chart)` 返回按 `timeMs` 排序的事件数组（同刻 **release 先于 press**，再按 lane）：
  `{ timeMs, lane, type:'press'|'release' }`；每个 tap 一个 press，hold 在 `timeMs` press、在
  `timeMs + durationMs` release。`events.length = 音符数 + hold 数`。
- `simulateReplay(chart, events, options)`：**不修改入参**；从 0 以 `tickMs`（默认
  `TICK_MS=1000/120`）步进到 `untilMs`（默认 `chart.durationMs`），按事件时间顺序喂入，
  返回 `getResult()` 的结果。相同输入两次结果必须 `deepEqual`。
- 引擎必须**不依赖 DOM / Canvas / 系统时钟 / 随机数**，可在 Node 直接导入。

### 3.5 界面与流程（R8–R10）

- 启动：加载 3 首曲 × 4 档难度（12 张谱面）→ 菜单显示 3 张曲目卡（曲名、BPM、难度×4、
  音符数、该曲最佳成绩）。点击难度按钮选中并开始（有 3 秒倒计时）。
- 游玩 HUD：得分、准确率、连击、PERFECT/GREAT/GOOD/MISS 计数、歌曲名 + 难度、进度条。
  判定处显示 `PERFECT / GREAT / GOOD / MISS` 反馈。
- **暂停**：`P` 或右上角 `#btnPause`；暂停时时间冻结、音乐停止，显示 `#pauseOverlay`
  （继续/重开/返回）。继续后倒计时/时钟从原处接续。
- **重开**：`R`；**返回选曲**：`Esc`。`Enter` / `Space` 在菜单/结算可确认。
- **结算**：`#result` 显示评级（S–D）、歌曲与难度、得分、准确率、最大连击、四类判定计数、
  `ALL PERFECT` / `FULL COMBO` 徽标、最佳记录（新纪录标记）。
- **最佳记录**：用 `localStorage` 按谱面 `id` 保存最佳（至少得到分数/准确率/最高连击）；
  新成绩更好时更新并显示「新纪录」，否则显示历史最佳；刷新后仍在。
- 视觉与音效：自绘夜色灯会风格；命中/长按/判定音效由 Web Audio 合成；不得引用外部资源。

## 4. 曲目、难度与谱面（R6–R7）

参考成品共 **3 首原创曲 × 4 档难度 = 12 张谱面**（`charts/`）：

| 曲目 | key | BPM | 入门 | 中等 | 困难 | 专家 |
|---|---|---:|---|---|---|---|
| 灯市初上 | opening | 96 | Lv.2 · 64 | Lv.5 · 96 | **Lv.8 · 128** | Lv.11 · 176 |
| 雨打青瓦 | rain | 128 | Lv.3 · 80 | Lv.6 · 112 | **Lv.9 · 180** | Lv.12 · 240 |
| 长街灯火 | longstreet | 150 | Lv.4 · 96 | Lv.7 · 150 | **Lv.10 · 224** | Lv.13 · 300 |

（数字为「等级 · 音符数」。十二张谱面全部通过 `validateChart`；全部含长按。）

### 4.1 谱面 JSON 格式

```json
{
  "id": "opening-hard", "title": "灯市初上", "subtitle": "Lanterns Rising",
  "artist": "灯影节拍 · 原创曲目", "bpm": 96, "difficulty": "困难",
  "level": 8, "durationMs": 93000,
  "notes": [
    { "id": 1, "timeMs": 2625, "lane": 0, "type": "tap" },
    { "id": 2, "timeMs": 5000, "lane": 2, "type": "hold", "durationMs": 625 }
  ]
}
```

`charts/index.json` 给出 3 首曲及其 4 张谱面的 `difficulty / level / file / noteCount /
durationMs`（`file` 相对仓库根目录）。`charts/` 下还应有相同信息。

### 4.2 `validateChart(raw)` 的校验规则与稳定错误码（R7）

返回 `{ ok, errors: [{code, detail}], chart }`；不合法时 `chart:null`。
`errors[i].code` 是测试直接断言的稳定契约：

| code | 触发条件 |
|---|---|
| `CHART_NOT_OBJECT` | 顶层不是普通对象 |
| `CHART_ID` / `CHART_TITLE` | `id` / `title` 不是非空字符串（纯空白也拒绝） |
| `CHART_BPM` | `bpm` 不是有限数或不在 `[40, 240]`（40、240 合法） |
| `CHART_DIFFICULTY` | 不在 `入门 / 中等 / 困难 / 专家` 中 |
| `CHART_LEVEL` | `level` 不是 `[1,15]` 的整数 |
| `CHART_DURATION` | `durationMs` 不是 ≥ 1000 的整数 |
| `CHART_NOTES_EMPTY` | `notes` 不是非空数组 |
| `NOTE_NOT_OBJECT` | notes 的元素不是对象 |
| `NOTE_ID` | `id` 不是正整数，或出现重复 `id` |
| `NOTE_TIME` | `timeMs` 不是 ≥0 的整数 |
| `NOTE_LANE` | `lane` 不是 `0..3` 的整数 |
| `NOTE_TYPE` | `type` 不是 `tap` 或 `hold` |
| `NOTE_HOLD_DURATION` | hold 的 `durationMs` 不是 ≥135 的整数 |
| `NOTE_OUT_OF_RANGE` | 音符结束时刻（hold 为 timeMs+durationMs）> `durationMs` |
| `NOTE_ORDER` | 未按 `(timeMs, lane)` 升序（同 timeMs 时 lane 小者在前） |
| `NOTE_OVERLAP` | 同轨下一音符的 `timeMs` − 前一音符结束时刻 < 200ms |

`chartStats(chart)` 返回：`total, taps, holds, maxDensity, durationMs, bpm, firstNoteMs,
lastNoteMs`。其中 `maxDensity` = 任一 1000ms 时间窗内音符数的最大值（窗口按
`notes[right].timeMs − notes[left].timeMs ≤ 1000` 计，含端点）。

## 5. 验收材料（R12–R14）

1. **可执行测试程序**：`tests/`（Node ≥20 内置 `node:test`；`node --test "tests/*.test.mjs"`）
   —— 24 条断言，覆盖谱面校验、判定窗口边界、Combo、长按、漏击、准确率、评级与回放一致性。
   另有零依赖的浏览器测试页 `tests.html`（无需 Node）。
2. **Agent 试玩方案**：`docs/playtest-rubric.md` —— 操作说明、目标、10 项满分 100 的评分
   rubric，以及可执行的 headless 试玩步骤；`tools/replay.mjs` 可重复回放输入。
3. **验收对照表**：`docs/acceptance-matrix.md` 把甲方 5 条 AC 与每一条需求对应到具体
   交付物、达标条件与取证命令。
4. **来源与授权**：`docs/SOURCES.md` 说明 100% 原创、无第三方依赖/素材，并给出授权。
5. **加分材料**：`docs/design-changelog.md`（设计改版记录）、`docs/ai-dev-trace.md`
   （AI 开发轨迹）、`docs/playtest-feedback.md`（试玩反馈）、`docs/verification.md`
   （可复现验证记录 + 原始输出）。

## 6. 答题方式

```powershell
# 在仓库根目录
python -m http.server 8000     # 打开 http://localhost:8000/starter/ 查看起始工程
node --test "tests/*.test.mjs"  # 24 条测试（当前指向 reference/ 的参考实现）
```

- 从 `starter/` 出发实现；把完成后的 `src/*.js` 放进 `reference/src/`（或调整 tests 的
  import 路径）再跑测试即可判分。
- 不要直接提交 `reference/` 原样（它是评分答案）。
- 对照 `docs/playtest-rubric.md` 自评，≥ 80/100 且无红线项为通过。

## 7. 原始验收标准（甲方原文，逐条可核）

> 1. 一道完整的「节奏音游·浏览器原生 Canvas/WebGL」题：原始需求、起始工程/素材、
>    运行环境、参考成品齐全。
> 2. 参考工程能在所述环境运行，游戏可玩、任务可验收。
> 3. 至少一种验收材料（可执行测试或 Agent 试玩含 rubric），两种更佳。
> 4. 每项验收对应原始需求，有明确达标条件。
> 5. 附工程与素材来源及授权说明。

逐条对照见 `docs/acceptance-matrix.md`。
