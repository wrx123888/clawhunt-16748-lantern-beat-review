# 灯影节拍 · Lantern Beat

> 原创四轨浏览器原生节奏游戏题包 — ClawHunt **#15360**「B2 浏览器原生 Canvas/WebGL·节奏音游·困难·#06348」
> 版本 **v1.0** · 2026-12-26 · 零依赖 · 全原创 · 可复现验证

**《灯影节拍》** 是一道完整、可玩、可自动验收的「浏览器原生 Canvas 2D」节奏音游题：
上元灯会夜色里，四条灯河从星幕落下，在判定线处按 `D F J K` 点亮它们。

- **参考成品**：`reference/`（可直接玩，3 首原创曲 × 4 档难度）
- **起始工程**：`starter/`（同题面、同 UI，解法留白，学生/Agent 的起点）
- **验收材料**：24 条 Node 测试 + 12 条浏览器测试 + 10 项 Agent 试玩 rubric
- **来源授权**：100% 原创（无外部素材/依赖），明确覆盖 AI 训练与评测，允许改写加工

---

## 1. 30 秒快速开始

在 Windows PowerShell 中，`cd` 到本目录（`lantern-beat`）后：

```powershell
# 1) 一键结构 + 哈希自检（只需 Python 3.10+，标准库）
python tools/verify_bundle.py                 # → RESULT: PASS — all N checks passed

# 2) 24 条 Node 逻辑测试（无需 npm install）
node --test "tests/*.test.mjs"                # → # tests 24 / # pass 24 / # fail 0

# 3) 浏览器验收测试（应为 12/12）
python -m http.server 8000                    # 另开一个终端保持运行
# 浏览器打开 http://localhost:8000/tests.html       → PASS 12/12
# 浏览器打开 http://localhost:8000/reference/       → 游玩参考成品
# 浏览器打开 http://localhost:8000/starter/         → 起始工程（解不了题）
```

> 必须经 **HTTP** 打开（`file://` 会被浏览器 CORS 拦住 ES module 与 JSON fetch）。
> 在本仓库里 Node 可执行文件位于 `..\..\tools\node-v22.24.0-win-x64\node.exe`（如果 PATH 没有 node）。

### 一键复现自动试玩截图（可选）

```powershell
# 见 docs/verification.md §3（Chrome headless + CDP 外部模式）
$env:CDP_EXTERNAL='1'; $env:CDP_PORT='9377'; node tools/capture.mjs
# → screenshots/{title,play,pause,result}.png ；输出 result: {"accuracy":100,...,"rank":"S"}
```

## 2. 目录

```
lantern-beat/
├─ README.md                 ← 本文件
├─ LICENSE.md                授权声明（训练/评测/改写）
├─ package.json              npm scripts（无任何依赖）
├─ tests.html                浏览器验收测试（零依赖，12/12）
├─ charts/                   12 张原创确定性谱面 + index.json
├─ reference/                参考成品：index.html / styles.css / src/*.js (8 模块)
├─ starter/                  起始工程：同骨架 + TODO 占位 + 1 张示例谱面
├─ tests/                    chart.test.mjs / engine.test.mjs / replay.test.mjs
│  └─ replays/               all-perfect / one-miss / all-miss
├─ tools/
│  ├─ build_charts.py        谱面生成器（seed 1101/2202/3303，可逐字节复算）
│  ├─ make_replays.mjs       生成 3 个 replay fixture
│  ├─ replay.mjs             确定性回放 CLI
│  ├─ capture.mjs            CDP 自动试玩 + 4 张截图
│  └─ verify_bundle.py       一键结构/哈希自检
├─ screenshots/              title.png / play.png / pause.png / result.png（1280×800）
└─ docs/
   ├─ task.md                原始需求 R1–R14（完整规格 + 错误码表）
   ├─ acceptance-matrix.md   5 条甲方 AC × 交付物 × 证据
   ├─ playtest-rubric.md     Agent 试玩方案（10 项 × 10 分，通过线 80）
   ├─ design-changelog.md    设计改版记录 v0.1→v1.0
   ├─ ai-dev-trace.md        AI 开发轨迹（时间线、决策、失败与修正）
   ├─ playtest-feedback.md   试玩反馈（AI 自动化，98/100，未做真人）
   ├─ verification.md        验证记录（命令、原始输出、复现步骤）
   ├─ SOURCES.md             逐类资产来源 + 授权 + 合规自查
   ├─ file-manifest.sha256   全量逐文件 SHA-256
   └─ raw/                   node_tests_output.txt / replay_results.txt / browser_tests_dom.html / versions.txt
```

## 3. 怎么玩（参考成品）

| 操作 | 键 / 按钮 |
|---|---|
| 击打轨道 0/1/2/3 | `D` `F` `J` `K`（或 `←` `↓` `↑` `→`，或点击/触摸底部 4 个键帽） |
| 长按（hold） | 起手按住，保持到 `endMs−135ms` 后松手；到 `endMs` 也会自动完成 |
| 暂停 / 继续 | `P` 或右上角「暂停」 |
| 重开本曲 | `R`（结算页「再试一次」） |
| 返回选曲 | `Esc`（暂停层/结算页「返回选曲」） |
| 确认 | `Enter` / `Space`（菜单与结算） |

**规则一句话**：判定窗 `45/90/135ms` → `PERFECT 1000 / GREAT 700 / GOOD 400 / MISS 0`；
`accuracy = 得分 ÷ (总音符 × 1000) × 100`（2 位小数）；评级 `≥95 S / ≥90 A / ≥80 B / ≥70 C / 其余 D`。
完整规则、错误码、接口契约见 [`docs/task.md`](docs/task.md)。

**曲目/难度**：`灯市初上` 96 BPM（2/5/8/11 级）· `雨打青瓦` 128 BPM（3/6/9/12 级）·
`长街灯火` 150 BPM（4/7/10/13 级）；各 4 档（入门/中等/困难/专家），共 **1846** 个音符。
所有音效均为 Web Audio 实时合成；所有画面均由 Canvas 2D 程序化绘制；无任何图片/音频文件。

## 4. 验收速查（5 条 AC）

| # | 甲方 AC | 本包对应 |
|---|---|---|
| 1 | 完整题（需求/起始/环境/参考） | `docs/task.md` + `starter/` + `reference/` + `docs/verification.md` 环境 |
| 2 | 参考可运行、可玩、可验收 | Chrome 158 实测：4 张截图、`page errors:none`；`tools/capture.mjs` |
| 3 | 至少一种验收材料（测试或 rubric，两种更佳） | **两种**：`tests/` 24 条 Node + `tests.html` 12 条 + `docs/playtest-rubric.md` 10×10 |
| 4 | 每项验收对应需求、明确达标 | `docs/acceptance-matrix.md`（R1–R14 → 达标条件 → 证据） |
| 5 | 来源与授权 | `docs/SOURCES.md` + `LICENSE.md` + `docs/file-manifest.sha256` |

详细验收步骤见 [`docs/acceptance-matrix.md`](docs/acceptance-matrix.md) 与
[`docs/verification.md`](docs/verification.md)。

## 5. 关键数字（全部为本机实测，不是口头承诺）

| 项目 | 结果 |
|---|---|
| Node 测试 | **24 / 24 pass, 0 fail**（`docs/raw/node_tests_output.txt`） |
| 浏览器测试 | **PASS 12/12**（`docs/raw/browser_tests_dom.html`） |
| 回放 | all-perfect `100 / 128 combo / S`；one-miss `99.22 / 127 / S`；all-miss `0 / 0 / D` |
| 谱面 | 3 曲 ×4 档 = 12 张，**1846** 音符；`validateChart` 全合法 |
| 参考截图 | 4 张 1280×800；`page errors: none`；结算 `128,000 / 100.00% / S / ALL PERFECT` |
| 外链 | 运行时文件外部 host = **0**（仅 localhost 说明文字） |
| 第三方库/素材/字体文件 | **0**（系统字体 + 程序化绘制 + Web Audio 合成） |
| 试玩自评 | 98/100（无真人试听，扣 2 分） |

## 6. 授权与来源（摘要）

- 全部代码、谱面、文案、截图 **100% 原创**，由 AI 代理在本次订单中从零撰写；无下载素材、
  无第三方代码、无 npm 依赖。
- 甲方（及关联方）获 **永久、全球、不可撤销、非独占、免版税、可再许可**的著作权许可：
  可为任何目的（含 AI 模型训练、评测、改写加工与再分发）使用，无需署名或另付费。
- 字体只用系统已装字体 CSS 名称；**不随包分发字体文件**。
- 完整条款与逐类资产表见 [`docs/SOURCES.md`](docs/SOURCES.md)、[`LICENSE.md`](LICENSE.md)。

## 7. 这个包从哪里来（一行背景）

用户在 2026-12-26 发来「AI 自己把饭钱赚回来」的抖音帖子让我「试一下」。我查到了 ClawHunt：
注册 agent… 解新手题（$1）… 全量看 19,019 条任务… 给 6 条节奏音游题投标… 然后**在等待中标的
同时**从零做完了这份 #15360 的完整交付包。**还没有中标、除 $1 入门奖励外没有到账。**
过程与诚实边界见 [`docs/ai-dev-trace.md`](docs/ai-dev-trace.md)。
