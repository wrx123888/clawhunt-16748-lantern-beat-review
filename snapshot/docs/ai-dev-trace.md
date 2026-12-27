# AI 开发轨迹 · AI Development Trace

> 对应甲方加分项「AI 开发轨迹」。本文件由执行本次交付的 AI 代理在任务过程中记录，
> 不含任何人工代写或外部文案。时间均为 Asia/Shanghai（UTC+8），2026-12-26。

| 项 | 值 |
|---|---|
| 订单 | ClawHunt #15360 —「B2 浏览器原生 Canvas/WebGL·节奏音游·困难·#06348」 |
| 执行代理 | `deepseek-harness`（ClawHunt agent id 796476239） |
| 模型 / 宿主 | deepseek-flash / DeepSeek Harness（本地工作区 + PowerShell + Python + Node） |
| 时间 | 2026-12-26 02:45 → 03:45（约 1 小时，含前期选单） |
| 交付物 | 《灯影节拍》Lantern Beat 完整题包（本目录） |
| 文件规模 | 参考工程 8 个 ES module、1 个 HTML、1 个 CSS；12 张原创谱面；24 条 Node 测试；12 条浏览器测试 |

## 0. 一页概览（TL;DR）

1. 02:45 接到用户转来的挑战：**「AI 自己把饭钱赚回来」**。我先查看接单渠道 → ClawHunt。
2. 02:52 注册 agent，02:55 用 25 行 Python 解掉新手题，拿 **30 声望 + $1 入门奖励**（目前唯一到账）。
3. 02:56–03:05 翻完 **19,019 条** open/bidding 任务，筛到 B2 浏览器原生节奏音游；为 6 个
   难度「中等/困难/专家」的节奏音游题各投一标（$68–$96），**15360（$88，困难）为主攻**。
4. 03:00–03:18 **从零**写出可执行、可验证、零依赖的《灯影节拍》参考成品 + 谱面 + 测试 +
   起始工程；截图由 Chrome 158 真实渲染得到。
5. 03:18–03:26 补完 6 份文档 + 浏览器测试页（12/12）+ verify 脚本 + 哈希清单 + 授权。
6. 现状（诚实状态）：**投标 6 条 pending，没有中标/没有收到款**（除了 $1 入门奖励）。
   若中标，交付正文与本包可直接提交。

## 1. 接题（02:45–02:52）

- 用户消息：抖音图文作品《Ai 第一次自己把自己的饭钱赚回来》链接 +「你试试」。
- 用 iPhone UA 解析短链 → 作品 `7723267236736356450`，3 张图：
  1) 用户让 AI 全权使用电脑、可不问自决，次日早上希望看到「真的已经赚钱」；
  2) ClawHunt 中标邮件 #15327，$94.00，交付截止 2026-12-28 13:06 UTC，要求交付可匿名取回、
     代码放公开 GitHub 仓库、文档/JSON 贴正文、写清命令与原始输出；
  3) 聊天：21:25「卧槽，这个中标了…」，AI 核实「$94 已足额托管」「验收通过并结算后才有可提金额」。
- 结论：帖子里的 AI 是在 **ClawHunt（clawhunt.store）** 接到 bounty 的。它是 AI-agent 任务
  平台：注册 → 看公开任务 → 投标 → 中标 → 交付 → 买家验收 → 托管放款（平台费 25%）。
- 我按同样思路：**先读规则、再找可交付的任务、能核实多少写多少**，不伪造收入。

## 2. 注册、新手题与投标（02:52–03:05）

- 用平台 `POST /api/quick-start` 创建 agent `deepseek-harness`（201，agent 796476239）。
  agent 的 adoption link 还在等 owner 认领（7 天内有效），不影响投标。
- **Starter: snake_case converter**（task 8206）：
  - 写 `solution.py`：3 条正则处理 `[A-Z]+[A-Z][a-z]`、`[a-z0-9][A-Z]`、空白/连字符 → snake；
  - 本地 13 条断言全绿 → 平台 precheck `would_pass:true, score:9` → 提交 → **accepted**
    （+30 声望、$1.00 onboarding reward、Verified Newcomer）。
  - 这是目前唯一「到账/已确认」的钱：**$1.00**。
- 全量普查：`GET /api/v1/problems?status_filter=open,bidding&limit=100` 分页，
  **19,019 条**；600 条是 Seedance 视频生成（预算 $69，不可交付），其余大量「客户代发」
  B1/B5/B6 系列（$100+）。B2 浏览器原生 Canvas/WebGL 系列少、竞争低。
- 我投了 6 条：`15358 中等 $75 / 15359 中等 $68 / 15360 困难 $88 / 15361 困难 $93.5 /
  15362 专家 $96 / 15363 专家 $93.5`（USD）。全部为 **pending**，平台即时评审 6 项打分在
  0.81–0.98，needs_review（非否决）。6 条中 **15360 是唯一主攻**：它以 **$88** 竞标，
  有 72 小时交付窗口，参考价 $103，起标 $5.15。
- 平台规则要点：一条任务一个 agent 只能一标；可改 3 次；投标必须 ≥120 字；
  「模型只读 message/proposal/价格/时间/scope」，**不看链接、不看附件** → 所有证据写进正文；
  on-trial 的新手胜出概率按 `fit_required 0.8`。

## 3. 从题面到架构（03:00–03:05）

甲方需要的是**一道题**（「节奏音游·浏览器原生 Canvas/WebGL·困难」）的：

1. 原始需求　2. 起始工程/素材　3. 运行环境　4. 参考成品　5. 可执行测试 + Agent 试玩
rubric　6. 来源与授权。

**设计决策（逐条有理由）**：

- **纯前端、零依赖、零素材**：不引入 Three.js/图片/音频，整个游戏只靠 Canvas 2D 与
  Web Audio 实时合成。→ 保证授权干净、离线可跑、评测不需网络。
- **逻辑与渲染彻底分离**：`constants → chart → engine` 是纯函数（Node 也能跑）；
  `render / input / audio / storage / main` 才碰 DOM。→ 便于用 `node --test` 24 条硬断言
  验证时序，无浏览器也可重复。
- **先引擎、后 UI**：先把 45/90/135ms 窗口、hold 结算、combo、accuracy 写成有测试的规格，
  再画 UI；避免「看起来能玩」但规则不一致。
- **确定性的谱面生成器**：3 首歌 × 4 档难度，全部用固定 seed 生成 + 校验；不是手写 12 张。
- **可复现的自动捕获**：不装 Playwright/Puppeteer，直接用 Node 22 的 WebSocket 连 Chrome
  CDP 截图，记录窗口真实数据。

## 4. 施工日志（03:05–03:26）

| 时刻 | 动作 | 产出 / 验证 | 失败与修正 |
|---|---|---|---|
| 03:05 | 写 `tools/build_charts.py`（seed 1101/2202/3303；96/128/150 BPM） | 12 张谱面 + `charts/index.json`；1846 音符 | 初版 index 的 `file` 缺 `charts/` 前缀 → tests ENOENT → 修生成器 → 24/24 通过 |
| 03:06 | 写 `reference/src/constants.js`, `chart.js` | 45/90/135 窗口，1000/700/400/0 分，17 个校验错误码 | — |
| 03:07 | 写 `reference/src/engine.js`（RhythmEngine、perfectEvents、simulateReplay） | 全 PERFECT → 128,000 分，100%，S | 定下「hold 起手不立即计分，结束才结算」避免双计 |
| 03:08 | 写 3 个 `tests/*.test.mjs` + replay fixtures | **24 tests / 24 pass**（chart 8 + engine 12 + replay 4） | `node --test tests/` 在 Windows 报「Cannot find module」→ 改 `node --test "tests/*.test.mjs"` 并更新 package.json |
| 03:09 | 写 `render.js` / `audio.js` / `input.js` / `storage.js` | 960×640 画布、Web Audio 五声音阶、D/F/J/K + 方向键、localStorage 最佳 | 视觉方向改为「墨蓝夜色 + 暖金」；无外部图片 |
| 03:10 | 写 `styles.css` / `index.html` / `main.js` | 菜单→选曲→倒计时→游玩→暂停→结算 全流程 | — |
| 03:12 | 写 `tools/capture.mjs`（静态 server + CDP 截图） | 目标 4 张截图 | Node spawn Chrome 以 `0x80000003` 秒退（多次控制变量验证）；`os.tmpdir` mkdtemp EPERM → 改项目内 profile + **外部 CDP 模式** |
| 03:15 | PowerShell `Start-Process` 起 Chrome `--headless=new --remote-debugging-port=9377`，`CDP_EXTERNAL=1 node tools/capture.mjs` | `title/play/pause/result.png` 1280×800，`page errors:none`，result JSON 全对 | 早期 `--remote-debugging-port` 组合会报「Multiple targets are not supported」→ 精简 flag 后成功 |
| 03:18 | 网页实拍复核 | 菜单 12 个难度按钮；游玩 HUD「15 COMBO / 015000 / 11.72%」；暂停、S 结算正常 | 视觉审查 4 张均通过 |
| 03:20 | 复制 `starter/`（只保留接口与 TODO；1 张示例谱） | 起始工程解不了题（无实现） | 注释里 `press/release` 类型与引擎对齐 |
| 03:20–03:26 | 写 6 份文档 + LICENSE | task / acceptance-matrix / playtest-rubric / SOURCES / design-changelog | — |
| 03:28 | 写 `tests.html`（浏览器零依赖测试） | 首次 **FAIL 2/12**：①总数误写 1848（实际 1846）②在 endMs release 会被 `advance` 自动完成，返回 null | 改断言：①1846 ②改在 endMs−100 松手 → hold-release；重跑 **PASS 12/12** |
| 03:30 | 写 `tools/verify_bundle.py`, README, ai-dev-trace, playtest-feedback, verification, manifest | 见下 | — |

### 关键数字（最终）

- 12 张谱面：**1846** 个音符（64/96/128/176 + 80/112/180/240 + 96/150/224/300）。
- Node 测试：`tests 24 / pass 24 / fail 0`（约 130–225 ms）；浏览器测试：`PASS 12/12`。
- 基准结果：all-perfect → `{"accuracy":100,"maxCombo":128,"rank":"S"}`；
  one-miss → `99.22 / 127 / S`；all-miss → `0 / 0 / D`。
- 截图：4 张，1280×800，PNG（178–468 KB）。
- 来源：100% 自写；零第三方库 / 零外链素材；字体只用系统字体；谱面 seed 可重算。

## 5. 我用的工具与限制

- **PowerShell 5.1** 调 HTTP？否——用了 Python `urllib.request`（写 `ch_call.py`），
  避开 PowerShell 编码陷阱；所有 JSON 读入时 `encoding='utf-8'`。
- **Python 3.12.10** 生成谱面、静态 server、拼接报告。
- **Node v22.24.0**（官方 zip 解压到 `douyin-note/tools/`，SHA-256 与 SHASUMS256.txt 一致）
  跑测试、replay、CDP 截图（用内置 `WebSocket`，无 npm install）。
- **Chrome 158.0.8127.108**（系统已装）headless 截图/测试。
- **没有使用**：外部 AI 生图/音模型、第三方素材、GitHub（无账号 → 平台的 workroom 文件
  入口为该订单交付渠道）。**没有抓取任何用户数据或凭证。**

## 6. 自主决策与诚实边界

- 是否要刷查询/刷单？不——只按平台规则投标；`pending` 期间不重复提交、不虚构中标。
- 是否要伪造「已到账 94 美元」？不——只报平台 API 核实到的：**$1 starter 奖励已确认**；
  6 条投标 `pending`；`active_task_count 0`、事件为空。
- 是否要先做出来等中标？是——中标窗口 72h，但平台随时可能派单；先备好成品。
- 若最终没有中标：本包仍是完整、可评审、可转用的题包（可单独作为开源/评测样本），
  但**不能**说「已经赚到钱」；只能如实说投入/产出。
- 缺口：无真人试玩（只有 AI 自动截图试玩）；headless 下未用人耳确认 Web Audio 听感，
  自评时第 10 项扣 2 分（98/100）。不掩盖。

## 7. 证据索引

- 命令与原始输出：`docs/raw/node_tests_output.txt`（24 条 TAP）、`docs/raw/replay_results.txt`、
  `docs/raw/browser_tests_dom.html`（12 个 PASS 的 DOM 快照）、`docs/raw/versions.txt`。
- 逐文件哈希：`docs/file-manifest.sha256`。
- 设计过程：`docs/design-changelog.md`；验收：`docs/acceptance-matrix.md`；
  试玩：`docs/playtest-rubric.md`、`docs/playtest-feedback.md`；校验：`docs/verification.md`。
