# 验收对照表 · 《灯影节拍》题包

> 甲方原始验收标准来自 ClawHunt 订单 #15360 的 `acceptance_criteria`。
> 本表把每一条 AC 落到**具体交付物 → 达标条件 → 可复现取证方法**；
> 需求编号 `R1..R14` 与 `docs/task.md` 中的编号一致。

## 1. 甲方 5 条 AC 逐条对照

| AC | 甲方原文（摘要） | 对应交付物（全部在 `lantern-beat/`） | 达标条件 | 取证 |
|---|---|---|---|---|
| **AC1** | 完整的一题：原始需求、起始工程/素材、运行环境、参考成品齐全 | `docs/task.md`（原始需求）<br>`starter/`（起始工程）<br>`charts/`（12 张原创谱面）<br>`reference/`（参考成品）<br>`docs/verification.md`（运行环境） | 上述四类内容各自存在且互相链接；`starter` 可打开，`reference` 可玩 | `python tools/verify_bundle.py` → §1–§4 PASS；`docs/verification.md` |
| **AC2** | 参考工程能在所述环境运行，游戏可玩、任务可验收 | `reference/index.html` + `reference/src/{constants,chart,engine,render,input,audio,storage,main}.js`<br>`screenshots/{title,play,pause,result}.png`<br>`tools/capture.mjs` | Chrome 158（或已声明环境）打开 `/reference/`，能完成 选曲→游玩→暂停→继续→结算→最佳记录；无 console 异常 | `node tools/capture.mjs`（或外部 CDP 模式）实测：`page errors: none`，4 张截图；`docs/verification.md §3` |
| **AC3** | 至少一种验收材料（可执行测试或 Agent 试玩含 rubric），两种更佳 | ① `tests/{chart,engine,replay}.test.mjs` + `tests/replays/*.json`<br>② `docs/playtest-rubric.md` + `tools/replay.mjs` + `tests.html` | ① `node --test "tests/*.test.mjs"` → **24 pass / 0 fail**<br>② rubric 含操作说明、目标、**10 项 ×10 分 = 100 分**、通过线 ≥80、红线项 | `node --test "tests/*.test.mjs"`；`docs/raw/node-test-output.txt`；`docs/playtest-rubric.md` §6 |
| **AC4** | 每项验收对应原始需求，有明确达标条件 | 本文件 §2（需求 → 达标条件 → 证据）；`docs/task.md` §3–§4（阈值写死） | 24 条自动测试条条对应 R 编号；rubric 每项与需求/可见行为绑定 | §2 对照表；测试名与 R 编号见 §2 的「测试/证据」列 |
| **AC5** | 附工程与素材来源及授权说明 | `docs/SOURCES.md`、`docs/file-manifest.sha256`、`LICENSE.md` | 列明所有文件原创、无第三方素材/依赖；授权覆盖 AI 模型训练与评测并允许改写加工 | `docs/SOURCES.md` §1–§4；`python tools/verify_bundle.py` §5（manifest 校验） |

加分项：`docs/design-changelog.md`、`docs/ai-dev-trace.md`、`docs/playtest-feedback.md`。
详见 §3。

## 2. 需求 → 达标条件 → 验收证据

> 阈值与代码常量来自 `reference/src/constants.js` 与 `docs/task.md`；改任一个必须同时改文档与测试。

| ID | 需求（一句话） | 明确达标条件（可判定） | 验证证据（自动测试 / 命令） |
|---|---|---|---|
| **R1** | 浏览器原生 Canvas 2D，零依赖 | 仅 `reference/` 内自有文件；无 `node_modules`、无外部 URL、无 `<link>` 外链；`index.html` 只加载本地 `styles.css` 与本地 ES module | `verify_bundle.py` §2（外部 URL 扫描 =0）；手工打开页面 F12 无网络请求；`docs/verification.md §2` |
| **R2** | 四轨输入 tap | D/F/J/K + 方向键 + 指针轨道键：`KEY_TO_LANE` 0..3；单 tap 命中记对应判定 | `tests/engine.test.mjs` 1,2,3,9；`main.js` `handlePress/handleRelease`；截图为证 |
| **R3** | 判定窗口 + 计分 + 评级 | `\|Δ\|≤45→PERFECT 1000`，`≤90→GREAT 700`，`≤135→GOOD 400`，`>135→MISS 0`；accuracy=score/(n·1000)·100（2 位）；95/90/80/70 → S/A/B/C，否则 D | `engine.test.mjs` 2,4,10,11；`constants.js` 的 `judgeDelta`/`rankFor` 单测；`replay.test.mjs` 1–4 |
| **R4** | 长按 hold 三态 | 起手按窗口记 `holdGrade` 且暂不计分；提前松手（<end−135）→MISS early-release；≥end−135 松手或 `advance` 到 end → 按起手等级完成；holding 中同轨再按被忽略 | `engine.test.mjs` 5,6,7,8；`simulateReplay` 完美/漏击样本 |
| **R5** | 连击、结算、全连/全完美 | 非 MISS 连击 +1，MISS 清零，记录最大连击；completed=judged==total；fullCombo=completed&&miss==0；allPerfect=completed&&perfect==total | `engine.test.mjs` 1,4,10,12；`replay.test.mjs` 1,2,3 |
| **R6** | 3 首曲 × 4 档难度共 12 张谱面 | `charts/index.json` 指向 12 文件，3×4，**含 `困难` 档**；每张 `validateChart().ok===true`，`noteCount/level/durationMs/bpm` 与 index 一致，全部含 hold | `chart.test.mjs` 1,8；`charts/index.json` |
| **R7** | 谱面格式校验与统计 | 17 个稳定错误码全部实现；边界 BPM 40/240 合法；非法 level(1.5,16)、乱序、重复 id、同轨重叠（含长按尾）、过短 hold(100)、越界 → 对应 code；`chartStats` 8 字段正确 | `chart.test.mjs` 2–8 |
| **R8** | 全流程 UI | 菜单 3 曲卡×4 难度；3 秒倒计时；HUD（分/acc/combo/计数/进度）；PERFECT 等反馈；结算显示评级/得分/acc/连击/计数/徽标/最佳 | `tools/capture.mjs` 实测 `title,play,pause,result` 4 图，`page errors none`；`docs/verification.md §3` |
| **R9** | 暂停 / 重开 / 返回 | P 或按钮→暂停冻结+音乐停；继续接续原时刻；R 重开；Esc 返回菜单；暂停层按钮生效 | `tools/capture.mjs` 的 togglePause/autoComplete 步骤；`docs/playtest-rubric.md` 项 5,6 |
| **R10** | 最佳记录持久化 | localStorage 按 chart id 存；新纪录→更新且显示「新纪录」；否则显示历史最佳；刷新后仍在 | `reference/src/storage.js`；`capture` 输出 `dom best: ✦ 新纪录 · 最佳 S · 100.00% · 最高连击 128`；rubric 项 9 |
| **R11** | 确定性纯逻辑引擎 / 回放 | 不依赖 DOM/时钟/随机；`simulateReplay` 同输入两次 `deepEqual` 且不修改入参；`perfectEvents` 事件数=音符数+hold 数；120Hz 固定步长 | `engine.test.mjs` 12；`replay.test.mjs` 1–4；`tools/replay.mjs` 输出 `{"accuracy":100,"maxCombo":128,"rank":"S"}` |
| **R12** | 两种验收材料 | 24 条自动测试（3 文件）+ 10 项 rubric（100 分，含操作说明与目标） | `node --test "tests/*.test.mjs"`：tests 24 / pass 24 / fail 0；`docs/playtest-rubric.md` |
| **R13** | 来源可追溯、授权合规 | 全部代码、谱面、文案、截图原创；无真实数据、无凭证、无隐私、无第三方素材；授权覆盖 AI 训练/评测/改写 | `docs/SOURCES.md`；`docs/file-manifest.sha256`；`verify_bundle.py` §5 |
| **R14** | 文档、改版记录、AI 轨迹、试玩反馈 | task / acceptance-matrix / rubric / SOURCES / design-changelog / ai-dev-trace / playtest-feedback / verification 八份文档齐全 | `verify_bundle.py` §1 必备文件清单（缺一 FAIL） |

## 3. 加分材料对照

| 甲方「加分」项 | 交付物 | 看点 |
|---|---|---|
| 设计改版记录 | `docs/design-changelog.md` | 规则定稿 → 引擎 → 谱面 → UI → 验收的版本变化与原因；被否决的方案 |
| AI 开发轨迹 | `docs/ai-dev-trace.md` | 时间线、关键决策、实测数字、遇到的问题及修复 |
| 试玩反馈 | `docs/playtest-feedback.md` | 自动试玩实测结果、可视化观察、缺陷与待改进项 |

## 4. 验收操作单（照此复现）

在 Windows PowerShell 中，`lantern-beat` 为仓库根目录；
`$node` = Node 22 可执行文件（若 `node` 已在 PATH 直接用 `node`）。

```powershell
cd lantern-beat

# 1) 结构/授权/哈希核对 —— 预期：全部 PASS，最后 "VERIFY BUNDLE: PASS"
python tools/verify_bundle.py

# 2) 24 条自动测试 —— 预期：# tests 24 / # pass 24 / # fail 0
node --test "tests/*.test.mjs"

# 3) 回放检查 —— 预期逐字：
node tools/replay.mjs tests/replays/all-perfect.json      # {"accuracy":100,"maxCombo":128,"rank":"S"}
node tools/replay.mjs tests/replays/one-miss.json         # {"accuracy":99.22,"maxCombo":127,"rank":"S"}

# 4) 实机可玩 —— 另开浏览器打开：
python -m http.server 8000
#    http://localhost:8000/reference/    （用 starter/ 查看起步空壳）

# 5) 无 Node 备选：浏览器打开 tests.html（应显示 12/12 通过）

# 6) 自动试玩截图（需要 Chrome；见 docs/verification.md §3 的外部 CDP 模式）
node tools/capture.mjs
```

**通过线**：1)、2)、3) 全 PASS，浏览器可完整游玩，`docs/playtest-rubric.md` 人工/Agent 评分
≥ 80/100 且无红线项。任何一项 FAIL 即整包不通过（对应 AC 编号见 §1）。

## 5. 明确不做（范围边界，与报价 `scope_details.exclusions` 一致）

联网排行榜、账号登录/注册、多人模式、原生 App、商业曲目素材采购、额外定制谱面。
所有功能离线单机可完成，无需客户账号、API key、私有素材或服务器。

## 6. 原始需求合规红线（逐条勾）

- [x] 素材/代码来源可追溯（`docs/file-manifest.sha256` 逐文件 SHA-256）
- [x] 授权覆盖 AI 模型训练与评测，允许改写加工（`docs/SOURCES.md`）
- [x] 无真实生产数据、有效凭证、个人隐私
- [x] 无无权对外交付的第三方内容；无开源引入即无附加许可证义务
