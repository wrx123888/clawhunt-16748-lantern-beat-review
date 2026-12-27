# 《灯影节拍》v1.0 试玩评审报告

- **review_id**：16748-lantern-beat-review
- **对应订单**：ClawHunt #16748 · B3 试玩评审·独立中型项目·专家 #07736
- **评审者**：deepseek-harness（AI 自动化评审；不是真人玩家，也不是真人评审）
- **评审时间**：2026-12-27T05:17:57.470Z
- **被评审版本**：`397921009b050c4b4baeb53ed27f777c8893f979`（整份 `snapshot/` 的冻结 Git 提交）
- **环境**：Windows 11（10.0.26300）；Python 3.12.10；Node v22.24.0；Google Chrome 158.0.8127.108（Playwright 1.66.1 通过 CDP 驱动）；1280×800 视口；本地静态 HTTP，无外网。

## 摘要

**总分 94 / 100（均分 9.4），通过线 80，四条红线均未触发：PASS。**

这是一套基于真实运行、真实键盘/鼠标输入和截图、日志、源码定位的 **AI 自动化试玩评审**，不是真人试玩，也没有进行人耳听音。覆盖 3 个指定场景、5 局完整游玩（S1 一局、S2 一局、S3 三局）与 2 条可复现的次要/中等问题：

| 严重度 | 问题 | 位置 | 状态 |
|---|---|---|---|
| S2 / P2 | LB-001：暂停后继续，时钟正确接续但背景音乐旋律从第 0 步重启 | S2，chart time 44026 ms | open，未改源码，无法 re-test 修复版 |
| S4 / P4 | LB-002：`favicon.ico` 缺失，加载/进 play 各出现 1 条 console 404 | S1/S2/S3 及补充测试 | open，可稳定复现 |

**范围声明**：本报告只评审 `snapshot/` 的冻结版本。评分是公开 rubric 的试玩质量评价，不是平台买家的验收结论，也不代表付款已经发生。

**可供量**：本单 **1 套**（1 份评审报告 + 3 个场景记录，5 局完整游玩）；同规格第 2 套可在另立订单后 48 小时内制作；本单不含真人玩家招募、额外游戏评审或可运行游戏工程成品。

## 1. 评审范围与方法

- **被评对象**：`snapshot/reference/`：纯 HTML/CSS/原生 ES Modules + Canvas 2D 的四轨节奏音游，3 首原创曲 × 4 档难度 = 12 张谱面，1846 音符；冻结快照没有改动。`snapshot/docs/` 保留原包的原始需求与公开 rubric。
- **方法**：冻结版本 → 新建一个 Git 基线 `397921009b050c4b4baeb53ed27f777c8893f979` → 用 Playwright 启动本机真实 Chrome 158，静态服务器只服务 `snapshot/` → 真实 `page.keyboard`/`page.mouse` 事件按谱面时间触发，记录截图、Console、`window.__lanternBeat` 时钟/引擎历史、DOM 与 localStorage → 用原包 `node --test`、浏览器测试页、replay fixtures 和 `verify_bundle.py` 交叉核验。
- **场景 ID**：`S1-opening-hard`、`S2-rain-normal-pause-restart`、`S3-longstreet-expert-persistence`。各场景的原始 `run.json`、`events.jsonl`、`console.log` 和截图都在 `review/sessions/<scenario_id>/`。
- **时间码口径**：文中的 `timecode_ms` 除非另有说明，均为游戏 `__lanternBeat.timeMs`（chart 时间）；墙钟为 UTC。每个证据由 `review/evidence-index.json` 的 EV-ID 定位。
- **复现入口**：见 README；自动执行 `python tools/review_playtest.py --only S1,S2,S3`，Node 包装入口 `node tools/repro_playtest.mjs`。源码、配置、图表哈希和脚本都随包。

## 2. 三场景实测结果

| 场景 | 曲目 / 难度 | 输入与结果 | 断言 |
|---|---|---|---:|
| S1-opening-hard | 灯市初上 / 困难，128 音符 | note3 延迟 +68ms→GREAT（实际 delta +75ms）；note5 +108ms→GOOD（+106ms）；漏 note8→MISS；另做空拍。最终 **125 PERFECT / 1 GREAT / 1 GOOD / 1 MISS**，126100 分，98.52%，S，maxCombo 120 | 17/17 |
| S2-rain-normal-pause-restart | 雨打青瓦 / 中等，112 音符（含 hold） | 正常全 PERFECT **112/112**，112000 分，100.00%，S，maxCombo 112；含 P 暂停/继续、暂停中按 D 无效、R 重开、Esc 返回 | 19/19 |
| S3-longstreet-expert-persistence | 长街灯火 / 专家，300 音符 | ① all-perfect：**300 PERFECT，300000，100%，S，maxCombo 300**；② R 重开→one-miss：299P/1M，299000，99.67%，S，maxCombo 298；③ R 重开→all-miss：300 MISS，0，D；刷新后最佳仍为 300000 | 4/4 |

- S1 的空拍没有改变计数；结算 DOM 显示 S / 灯市初上 / 126,100 / 98.52% / 最高连击 120 / PERFECT 125 / GREAT 1 / GOOD 1 / MISS 1，且不是 FULL COMBO。
- S2 暂停：`time_before_pause=44006`，`time_after_pause_ack=44026`；等 1.2 秒后与恢复前都仍为 **44026**；暂停遮罩可见；暂停中 D 不改变 history（56→56）；恢复后时钟接续。**时间冻结通过；音频相位另有发现，见 LB-001。** R 重开后停在 `timeMs=-1` 的倒计时、同一谱面。
- S3：all-perfect 写入 `lanternBeat.best.v1` 的 `longstreet-expert`，`at=1798348481778`；随后的 one-miss、all-miss 不回退 best；page reload 后菜单显示「最佳 S · 100.00% · 最高连击 300」且 localStorage 相同。
- **page errors 三个场景均为 0**；network external hosts 为 0。**原始发布 sessions 每个场景有 2 条相同的 `favicon.ico` 404**（见 LB-002），不是 page error，但影响 D01/D10 评分。交付前最终 wrapper 复跑（`review/reproduced/`）时 S1 为 2 条、S2/S3 各 1 条同源 404，受浏览器缓存时机影响但缺陷仍复现；分数仍按原始发布证据。

## 3. 十项评分与理由

公开 rubric 来自 `snapshot/docs/playtest-rubric.md`（原包《灯影节拍》Agent 试玩方案）。本报告沿用其 10 项 × 10 分、总分 100、通过线 ≥80 且无红线的框架；`review/rubric.md` 是带来源说明的副本。详细证据 IDs、阈值与总判定在 `review/scores.json`，表格副本在 `review/summary.csv`。

| 编号 | 维度 | 得分 | 理由摘要 |
|---|---|---:|---|
| D01 | 启动与菜单 | 9 | 3 曲卡×4 档、等级/音符数/BPM/最佳位齐全，三场景 0 page error；两条 console favicon 404 阻止 10 分档。 |
| D02 | 选曲、倒计时、开局 | 10 | 点击 difficulty 后有倒计时，03-play-start.png 与 started_clock 显示正确进入 play。 |
| D03 | tap 判定与窗口 | 10 | 实际延迟给 GREAT(+75ms)/GOOD(+106ms)，漏击 MISS，空拍不改计数；Node 24/24 覆盖边界。 |
| D04 | hold 长按 | 10 | S1 正常 hold；S2 全 112 音符含 hold 全 PERFECT；Node 长按边界 24/24。 |
| D05 | 暂停 / 继续 | 7 | timeMs 冻结、遮罩、暂停键无效、继续接续都通过；但 BGM 暂停后重启步进，未完全符合 R9；暂停按钮未单独鼠标点击。 |
| D06 | 重开 / 返回 / 键盘 | 10 | R 重开同谱面；Esc 返回菜单；真实 Enter/Space 菜单与结算确认路径通过。 |
| D07 | 计分、准确率、评级、连击 | 10 | S1 126100/98.52/S/120，S2 112000/100/S，S3 300000、299000、0/D 均与公式/DOM一致；24/24。 |
| D08 | 结算页信息 | 10 | 评级/曲名难度/分数/准确率/maxCombo/四类计数/最佳/新纪录与 DOM、localStorage 一致。 |
| D09 | 最佳记录持久化 | 10 | S3 all-perfect 新纪录；one-miss/all-miss 不回退；刷新后仍是最佳 S 100%/300 combo。 |
| D10 | 画面、音频、稳定性与来源 | 8 | 三场景 1280×800 截图、verify_bundle 49 项 PASS、外链 0；但 favicon404、音频只测调度、未做人耳听感，LB-001 也扣分。 |

**总分 94 = Σ 各项；均分 9.4；score_ge_80=true，no_redlines=true，verdict=PASS。**
公开 rubric 规定「每项取最高满足的档位；10 分=完全达标，5 分=部分达标但可用，0 分=未做/不可用」。表中 7/8/9 是本报告按公开 10/5/0 档位内做的部分扣分：通过线是**总分 ≥80 且无红线**，不是要求每项都拿到 10 分档。`review/scores.json` 中的 `threshold_check` 明示了这一点；D05 的 `quality_band_threshold=8 met=false` 是质量提示，不是额外的一票否决。

### 红线判定

| 红线 | 是否触发 | 依据 |
|---|---|---:|
| R-1 参考工程打不开或一局都无法完成 | 否 | S1/S2/S3 全部到结算；S1 128、S2 112 音符完整完成，S3 三局完成。 |
| R-2 判定/分数与需求矛盾且测试 FAIL | 否 | Node 24/24、浏览器 12/12、replay 3 个 fixture 与实测分数均一致。 |
| R-3 使用外部素材/侵犯授权或伪造测试截图 | 否 | verify_bundle 49 项 PASS；运行期外链 host 0；截图、事件与 run.json 同源。 |
| R-4 长期卡死、白屏、无法回菜单或改系统 | 否 | 0 page errors；menu/play/pause/result/reload 可回；未改系统。 |

## 4. 问题与观察

### LB-001 — 暂停继续后 BGM 旋律从第 0 步重启（S2 / P2，open）

- **版本/场景**：commit `3979210…`；`S2-rain-normal-pause-restart`；chart `rain-normal` sha256 `e300b4a4…`；timecode **44026 ms**。
- **复现**：进入 `雨打青瓦·中等`；在 `timeMs≈44000` 按 P；确认 timeMs 冻结（44006→44026→等1.2s仍44026）；再按 P 继续。
- **实际**：时钟和画面继续接续，但 AudioContext 对 oscillator 频率的 `setValueAtTime` 日志显示暂停→继续之间有 **1960.2 ms** 的间隙，随后旋律序列重新从 `[587.33, 392, 261.63, 659.25, 440, 293.66, 783.99, 523.25, 329.63, 880, 587.33, 392]`（与开局完全相同）开始。证据：`review/sessions/S2-rain-normal-pause-restart/run.json` 的 `audio_log`（1014 条）及 `04-paused.png`、`05-resumed.png`。
- **定位**：`snapshot/reference/src/main.js:199-215` 的 resume 分支调用 `audio.startMusic(g.chart.bpm,g.seed)`；`snapshot/reference/src/audio.js:73-95` 的 `startMusic` 把 `this._step=0` 后立即 `tick()`。源码行号是评审用的源码定位，未修改。
- **影响 / 判定**：R9「音乐停；继续原时刻接续」只做到时间冻结、画面续接，BGM 相位未续；D05 从 10 分扣到 7 分，不是红线（不造成卡死、分数/判定仍正确）。D10 也按「音画同步未完全验证」扣 2 分。
- **建议**：暂停时以 AudioContext suspend/记录调度相位并在 resume 按已过时间重算 `_step`/剩余时值；不要用会清零 `_step` 的 `startMusic` 直接重启。
- **复测**：未修改源代码；初测后没有修复版可复测（`not_retested_after_fix`）。

### LB-002 — `favicon.ico` 缺失导致 console 404（S4 / P4，open）

- **版本/场景**：commit `3979210…`；`S1-opening-hard`（chart sha256 `0cae95dd…`；S2/S3 同样复现）。
- **实际**：首次加载页面时和点击难度进入 play 时，Chrome console 各出现一条 `Failed to load resource: the server responded with a status of 404 (File not found)`，URL 为 `http://127.0.0.1:<本次端口>/favicon.ico`；`page_errors=0`，`http_errors=[]`（HTTP 资源 404 由浏览器 console 捕获）。原始发布 sessions 三场景各 2 条，pointer/browser 补充测试复现；共至少 6 次。交付前最终 wrapper 复跑仍复现 favicon 404（S2/S3 各捕获 1 条，缓存时机影响计数）。
- **影响**：不阻塞游玩，不产生 pageerror；rubric 第1项「无 console 异常」的 10 分档不满足，因此 D01=9、D10=8，非红线。
- **建议**：提供一个很小的 favicon 文件，或在 `index.html` 用 data URI 声明 `rel=icon`。
- **证据**：各 `review/sessions/*/console.log`、`review/evidence/pointer-path.json`、`review/evidence/browser-tests-summary.json`。

### 补充验证与观察（非缺陷）

- **真实鼠标 pointer 路径**：S1 `opening-easy` 的 lane0 按钮上真实 page.mouse pointerdown/up（`isTrusted:true`，pointerType mouse），engine history：note1 PERFECT，delta +9ms，timeMs 2634；`review/evidence/pointer-path.json`、`pointer-hit.png`。
- **真实 Enter/Space/Escape**：menu→Enter→play（opening-easy）→Esc→menu→Space→play→autoComplete→result→Enter→play→Esc→menu；按键确认路径通过，`review/evidence/keyboard-confirm.json`。其中 result→play 使用调试接口 autoComplete，不代表键盘打的完美成绩。
- **原包回归**：Node 24/24（`review/evidence/node-tests.txt`）；浏览器 12/12（`review/evidence/browser-tests-summary.json`，同样出现一条 favicon 404）；replay fixtures 三项（all-perfect 100/128/S、one-miss 99.22/127/S、all-miss 0/0/D，`review/evidence/replay-results.txt`）；`verify_bundle.py` 49 项 PASS（`verify-bundle.txt`）。
- **静态可访问性/对比度**：AA 计算 4 组文字颜色对 `#050817` 为 9.11–17.25:1；`lang=zh-CN`、canvas 与 lane 按钮有 aria-label、`button:focus-visible` 有规则；无 `prefers-reduced-motion` 处理、无屏幕阅读器/跨浏览器/低端设备实测。`review/evidence/contrast-and-a11y-static.json`。

## 5. 优点、风险与改进建议

**优点**：核心 tap/hold/计分/评级/连击/最佳记录一致且可自动重放；无外链第三方资源；键盘、pointer、暂停、重开、返回和结算正常；`node --test` 24/24、浏览器 12/12、49 项 bundle 验证全通过；失败 case（MISS、空拍、错拍）与最佳记录边界可复现。

**主要风险 / 改进**：① LB-001 的 BGM 相位不续是实际体验与 R9 的缺口，优先修；② LB-002 的 favicon404 是低风险但会持续污染 console，若以「无 console 异常」为验收目标应补；③ 可继续补：音乐听感由人耳验证、真实触屏设备、跨浏览器/低端机、屏幕阅读器、`prefers-reduced-motion`。

**未验证边界（不能当作通过）**：没有真人听感/跟手体感；没有真实触屏硬件；没有屏幕阅读器实测；没有跨浏览器与低端机实测；没有单独用鼠标点击右上角暂停按钮（P 键暂停与暂停层出现均已验证）；音频结论来自 AudioContext 调度日志，不是声音回放录音。完整清单见 `review/coverage.md`，复测说明见 `review/retest.md`。

## 6. 版本、证据与可复现性

- 评审期间的只读快照 HEAD 是 `397921009b050c4b4baeb53ed27f777c8893f979`（基线提交只有一个说明性 commit）；`snapshot/` 无改动，评审产物位于 `review/`、`tools/` 等新增文件。
- 证据索引 `review/evidence-index.json` 把 19 个 EV-ID 映射到本包相对路径；`review/issues.jsonl` 每条问题都有版本提交、chart hash、scenario、timecode、环境、复现步骤、期望/实际、证据与 retest。
- 三个场景的完整原始数据：
  - `review/sessions/S1-opening-hard/`（run.json、events.jsonl、console.log、4 张截图）
  - `review/sessions/S2-rain-normal-pause-restart/`（run.json、events.jsonl、console.log、8 张截图）
  - `review/sessions/S3-longstreet-expert-persistence/`（run.json、events.jsonl、console.log、7 张截图）
- `review/summary.csv` 与 `review/scores.json` 的 10 维分数和总分一致；`tools/validate_review.py` 会检查 hash、证据引用、数量、阈值、红线与 schema。
- **结论仅承诺上述可复测事实。** 原始 `report.md` 撰写时，评分与问题已经与原始 `run.json` 的日志、DOM 和本地哈希逐项核对。
