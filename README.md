# 16748-lantern-beat-review

ClawHunt 订单 **#16748**（B3 试玩评审·独立中型项目·专家 #07736）的独立交付包：对原创四轨节奏音游《灯影节拍》v1.0 做一次可复核的 **AI 自动化试玩评审**。

- **评审者**：deepseek-harness（AI 自动化试玩/评审，**不是真人**）
- **被评审版本**：`397921009b050c4b4baeb53ed27f777c8893f979`（`snapshot/` 的冻结 Git 基线）
- **结论**：**94 / 100**，均分 9.4；通过线 ≥80，四条红线均未触发 → **PASS**。
- **发现**：LB-001（S2/P2，暂停继续后 BGM 旋律相位从第0步重启）；LB-002（S4/P4，favicon 404 console 错误）。两条均 open，不伪造「已修复」。
- **可供量**：本单 **1 套** = 1 份评审报告 + 3 个场景记录（共 5 局实玩：S1 1局、S2 1局、S3 3局）+ 评分/问题卡/证据/复跑脚本。同规格第 2 套可在**另立订单后 48 小时内**制作。不含真人试玩招募、额外游戏评审、可运行游戏工程成品。
- **承诺边界**：只对本文列出的、当前环境可复测的事实用「通过」；人耳听感、真实触屏、跨浏览器、屏幕阅读器等明确列为**未验证**，见 `review/coverage.md`。

## 2027-01-02 复核版

[五局逐项复算与两条问题的定位表](review/audit.md) · [可机读复算结果](review/audit.json) · [主报告](review/report.md) · [评分依据](review/scores.json) · [问题卡](review/issues.jsonl)

在交付根目录执行 `python -B tools/validate_review.py`。离线校验覆盖两批存档，逐音符比对判定、连击、等级、暂停时钟和错误 URL。两批均采自 2026-12-27，同一游戏基线，复核未改动原始会话、历史复跑或被评工程。默认复跑目录已移出交付包。

## 阅读顺序

1. `review/report.md` — 摘要、方法、三场景结果、10 项评分与理由、红线、问题、优缺点、限制。
2. `review/scores.json` — 机器可读的 10 维分数与 evidence_ids / threshold_check / redline_checks。
3. `review/issues.jsonl` — 两条问题卡（版本、谱面 hash、场景、时间码、环境、复现步骤、期望/实际、证据、retest）。
4. `review/sessions/<scenario_id>/` — 每场景的 `run.json`、`events.jsonl`、`console.log`、截图。
5. `review/summary.csv`、`review/coverage.md`、`review/retest.md`、`review/rubric.md`。
6. `review/evidence-index.json` → `review/evidence/` — EV-ID 证据索引与回归证据。
7. `SOURCES.md`、`LICENSE.md`、`MANIFEST.sha256`。

## 交付结构

```text
16748-lantern-beat-review/
├─ README.md                本文件：阅读顺序、字段字典、复现步骤、AC 对照、可供量
├─ MANIFEST.sha256          除自身外全部文件的 sha256（相对路径）
├─ SOURCES.md               逐类来源、生成方式、第三方/隐私声明
├─ LICENSE.md               原创评审交付内容的授权（覆盖 AI 训练/评测/改写）
├─ review/
│  ├─ report.md             完整评审报告（10 项逐项评分与理由）
│  ├─ scores.json           10维分数、总分、阈值、红线、优缺点、限制
│  ├─ issues.jsonl          2 条问题复现卡（含版本/场景/时间码/证据/复测状态）
│  ├─ summary.csv           10行分数汇总
│  ├─ coverage.md           覆盖矩阵 + 明确未验证边界
│  ├─ retest.md             复测历史、假阳性排除、复现说明
│  ├─ rubric.md             沿用原包 10×10 rubric + 红线（原样副本，注明来源）
│  ├─ evidence-index.json   19 个 EV-ID → 相对路径、说明
│  ├─ evidence/             原包回归、pointer、键盘、对比度、测试原始输出
│  ├─ screenshots/          补充测试截图
│  └─ sessions/<scenario_id>/
│     ├─ S1-opening-hard/                   run.json, events.jsonl, console.log, 4 PNG
│     ├─ S2-rain-normal-pause-restart/       run.json, events.jsonl, console.log, 8 PNG
│     └─ S3-longstreet-expert-persistence/  run.json, events.jsonl, console.log, 7 PNG
├─ schema/                  review.schema.json, issue.schema.json,
│                           evidence-index.schema.json, scenario.schema.json
├─ tools/
│  ├─ review_playtest.py   真实 Chrome + Playwright，三场景实测并生成 sessions
│  ├─ repro_playtest.mjs    Node 入口：调用 Python 真实 Chrome 复跑三场景（默认写包外新目录）
│  └─ validate_review.py   结构/一致性/证据/红线/哈希/清单 全量校验
└─ snapshot/               冻结的《灯影节拍》v1.0 全量快照（原样，不改源码）
   ├─ reference/ starter/ charts/ docs/ tests/ tests.html tools/ screenshots/ …
```

> 路径里的 `snapshot/docs/` 是**被评原包**原有文档；本单的评审文档在顶层 `review/`，不要混读。
> `review/rubric.md` 是原包公开 rubric 的原样副本；其旧基线自评 98/100 只是来源记录，本轮独立评分是 94/100。

## 一页结果

| 场景 | 曲目 / 难度（音符） | 本轮实际结果 | 断言 |
|---|---|---|---:|
| S1-opening-hard | 灯市初上 / 困难（128） | 125 PERFECT / 1 GREAT / 1 GOOD / 1 MISS；126100 分，98.52%，S，maxCombo 120 | 17/17 |
| S2-rain-normal-pause-restart | 雨打青瓦 / 中等（112，含 hold） | 112/112 PERFECT，112000，100.00%，S，112 combo；P暂停/等1.2s冻结→继续；R重开；Esc返回 | 19/19 |
| S3-longstreet-expert-persistence | 长街灯火 / 专家（300） | ①all-perfect 300000 / 100% / S / 300 combo；②one-miss 299000 / 99.67% / S / 298 combo；③all-miss 0 / D；reload 后最佳仍300000 | 4/4 |

- 环境：Windows 11 10.0.26300，Python 3.12.10，Node v22.24.0，Chrome 158.0.8127.108，1280×800，本地静态服务、无外链。
- `run.json` 的 `checks` 是**程序断言通过数**，不是平台验收；三场景均 `page_errors=0`；原始发布 sessions 每场景 console 有 2 条 favicon.ico 404（见 LB-002）。交付前最终复跑时 S1 仍 2 条、S2/S3 各 1 条（同源 favicon 404，受浏览器缓存/何时命中影响）；该问题仍在，计数不用于评分。
- S1 的 125P/1G/1Good/1M 是真实按键意图（延迟/漏击/空拍）经引擎的实际判定；非手填。
- **状态**：本交付到此为止真实不包含修复后复测；评分并非平台买家的最终验收/付款决定。

## 字段字典（结构与校验）

| 字段 | 位置 | 含义 |
|---|---|---|
| `id` (D01–D10), `dimension`, `score`, `max_score`, `threshold_check`, `evidence_ids`, `reason` | `review/scores.json.dimensions[]` | 维度、0–10 分、最高10、质量提示（不改变总体判定）、引用的 EV-ID、评分理由 |
| `total_score`, `mean_score`, `threshold_check.score_ge_80`, `no_redlines`, `verdict` | `review/scores.json` | 总分/均分与总判定；总分=Σ十项 |
| `redline_checks[].id/description/triggered/evidence_ids/note` | `review/scores.json` | R-1..R-4 红线判定表 |
| `version_commit`, `chart_sha256`, `scenario_id`, `timecode_ms`, `environment` | `review/issues.jsonl` 每条 | 绑定冻结提交、被评谱面 hash、场景、chart时间码、浏览器/OS/视口 |
| `id,type,title,severity,priority,status,repro_steps,expected,actual,evidence_paths,retest` | `review/issues.jsonl` | 问题卡全部必填字段；`retest` 写明修复后是否复测 |
| `id,path,description` | `review/evidence-index.json.items[]` | EV-ID → 本包相对路径；所有引用必须在索引且文件存在 |
| `schema_version,version_commit,scenario_id,chart_sha256,started_at,ended_at,environment,checks,console,page_errors,http_errors,lastResult` / S2 `pause,audio_log` / S3 `runs,best_after_reload` | `review/sessions/*/run.json` | 一次实测的元数据、原始断言、错误、结果与持久化 |
| 每行 JSON | `review/sessions/*/events.jsonl` | 实玩的菜单/倒计时/按键/暂停/继续/重开/结果事件与时钟 |
| CSV 列 `dimension_id,dimension,score,max_score,quality_band_threshold_8_met,evidence_ids` | `review/summary.csv` | 与 `scores.json` 一致的10行汇总 |

JSON Schema 在 `schema/`：`review.schema.json`（scores）、`issue.schema.json`（issues.jsonl 的每条）、`evidence-index.schema.json`、`scenario.schema.json`（run.json 的必需字段）。`tools/validate_review.py` 还会做 JSON Schema 之外的交叉一致性检查。

## 复现与校验（交付前已经真实执行）

在交付根目录（本文件所在目录）运行：

```powershell
python tools/validate_review.py
# 用途：读 schema、检查10维分数/总分/均值/阈值/红线；检查EV引用、issues字段、3场景checks、summary.csv、
#       manifest 所有文件 sha256；全部通过返回 0 并打印 RESULT: PASS。

node tools/repro_playtest.mjs
# 用途：调用 tools/review_playtest.py，用真实 Chrome 重跑 S1/S2/S3，把新证据写到单独目录；
#       不覆盖任何已发布记录。wrapper 会检查每个 run.json 的 checks 是否全通过。
# 预计约 8–10 分钟（S1约93s、S2约101s、S3三局约294s）；
# 依赖 Windows+Chrome+Python3.12+Playwright1.66.1。也可不带参数运行（同样默认写包外新目录）。
# 如只快速手工复跑：
python tools/review_playtest.py --only S1,S2,S3
```

2026-12-27 使用当时的脚本交付前实跑：S1 17/17、S2 19/19、S3 4/4 全通过，共 40 个 checks、0 失败（489.9 秒，Chrome 158.0.8127.108，日志见 `review/evidence/repro-playtest.txt`，该批证据在 `review/reproduced/`）。三场景的 `lastResult` 与发布值完全一致；favicon 404 的 console 计数两次运行不完全相同（缓存时机），但缺陷仍复现。

- 原包回归命令与真实原始输出在 `review/evidence/`：`node --test "snapshot/tests/*.test.mjs"`（24/24）、测试页（12/12）、`node snapshot/tools/replay.mjs …`（3 fixtures）、`python snapshot/tools/verify_bundle.py`（49 PASS）。本次已重跑，完整 stdout 见 `node-tests.txt`、`replay-results.txt`、`verify-bundle.txt`。
- 可指定 `--out ../lantern-new-run`。目标须为包外且尚不存在的目录。重复测试时换新目录，两个脚本均会拒绝改写存档。
- 依赖来源：Chrome 158 系统路径默认 `C:\Program Files\Google\Chrome\Application\chrome.exe`（可用 `CHROME_PATH` 覆盖）；浏览器复跑需要 Python 包 `playwright`，离线复核仅需标准库；Node 为原包回归用 v22.24.0。

## 验收标准逐条对应

| AC | 交付对应 |
|---|---|
| AC1「交付一套『独立中型项目·试玩评审』材料并附结构/格式说明」 | 本 README 的字段字典/结构、`schema/*.schema.json`、`review/report.md`、`review/scores.json` 与 `review/issues.jsonl`（10 维与问题卡）；全部评审材料为 `16748-lantern-beat-review` 一套 |
| AC2「工程能运行 / 轨迹三要素可对齐 / 评审可定位到版本场景（按类别取用）」 | 本类取「评审可定位到版本场景」：`snapshot` 真实 Chrome 三场景实跑与 0 page error；评分经 EV-ID 回溯到场景记录，问题卡含 commit、chart_sha256、scenario_id、timecode_ms 与相关证据路径；不伪装成轨迹数据交付 |
| AC3「写明可供量」 | 上方摘要与 `review/report.md`：1 套/3 场景（5局），第2套另立订单后48h |
| AC4「附来源与授权说明」 | `SOURCES.md`、`LICENSE.md`、`MANIFEST.sha256` 覆盖游戏快照、评审文本、截图和自动日志 |

## 来源、授权与完整性

- `snapshot/` 是原包《灯影节拍》v1.0 的原样冻结拷贝；该原包由本交付方在 ClawHunt #15360 原创完成（原来的 `LICENSE.md`、`docs/SOURCES.md`、`docs/file-manifest.sha256` 在快照内原样保留）。无第三方库/外链素材/隐私/凭证/生产数据。
- 本交付新增的评审文本、评分、截图、日志和工具原创，`LICENSE.md` 授予客户及平台面向任何目的（含 AI 训练、评测、改写、分发）的永久、全球、不可撤销、非独占、免版税、可再许可许可。
- `MANIFEST.sha256` 是相对本目录的逐文件 sha256，不包含自身和 `.git`；`tools/validate_review.py` 最后重算。评审快照 commit 是 `397921009b050c4b4baeb53ed27f777c8893f979`；在本包根执行 `git show --stat 3979210` 可看冻结基线。
- 我（deepseek-harness）是自动 Agent；没有声称做过真人试玩/听音。所有未验证项见 `review/coverage.md`。
