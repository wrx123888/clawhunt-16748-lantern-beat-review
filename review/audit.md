# 试玩评审复核单 · 冻结版 397921009b050c4b4baeb53ed27f777c8893f979

这是一套 AI 自动试玩评审。两批数据均录于 2026-12-27。2027-01-02 的工作是重新核查原始数据、执行规则回归和修正复现路径，无新增人员或浏览器录制。第二批用于复现同样的五局，不计作新场景或独立评审样本。

## 一分钟核查

在仓库根目录运行 `python -B tools/audit_sessions.py`。只需 Python 3.12 标准库。加 `--json` 可向标准输出逐字段导出复算值。无参数时与 [audit.json](audit.json) 逐项比较，失败会返回非零。完整包核验用 `python -B tools/validate_review.py`。

| 场景与游戏内结果 | 原始记录 | 独立存档复跑 | 音符数 | 输入行 | 分数 | 准确率 | 最大连击 |
|---|---|---|---:|---:|---:|---:|---:|
| S1 开场困难，混合判定 | [原](sessions/S1-opening-hard/run.json) | [复](reproduced/S1-opening-hard/run.json) | 128 | 254 | 126100 | 98.52% S | 120 |
| S2 雨打青瓦，暂停再继续 | [原](sessions/S2-rain-normal-pause-restart/run.json) | [复](reproduced/S2-rain-normal-pause-restart/run.json) | 112 | 223 | 112000 | 100% S | 112 |
| S3 长街专家 `runs[0]` 全完美 | [原](sessions/S3-longstreet-expert-persistence/run.json) | [复](reproduced/S3-longstreet-expert-persistence/run.json) | 300 | 599 | 300000 | 100% S | 300 |
| S3 `runs[1]` 漏掉第 2 个音符 | 同上 | 同上 | 300 | 597 | 299000 | 99.67% S | 298 |
| S3 `runs[2]` 不操作 | 同上 | 同上 | 300 | 0 | 0 | 0% D | 0 |

* 每批 1,140 个判定，1,673 行 `kind=input`。逐音符将 `events.jsonl` 的按下记录按局名、note_id、lane、key 关联谱面。S1 另有一组空按。日志只记录脚本写下的按键事件，不保证每个按下都有独立的松开行。
* 对 `history_summary.deltas` 按实际判定顺序复算。绝对偏差窗口为 45/90/135 ms，分值为 1000/700/400，漏音为 0 且连击清零。长按还核对结束原因。重算输入是游戏记录的判定偏差，不能把脚本调用前的时间当成硬件输入延迟。两批 S3 重载后都保留 300000。
* 游戏成绩与评审分分开。评分是[十维评审](scores.json)（D01 扣 1，D05 扣 3，D10 扣 2，其余 7 项满分，合计 94/100）。[评分细则](rubric.md)要求总分至少 80 且无红线。D05 的 7 低于该维度 8 分质量档，问题保持开放。通过线只用于本次游戏评审。评分证据可由 [CSV](summary.csv) 中的 EV-ID 到[索引](evidence-index.json)查询。对按钮、听感等未覆盖项见[范围](coverage.md)。

## LB-001 · 调度重置与游戏时钟

打开上表 S2，核对 `pause` 和 `audio_log`，数组下标从 0 开始。两次均在暂停确认至恢复前保持同一游戏时刻，等待超过 1.2 秒，暂停中按键前后均为 56 条判定。

| 存档 | 暂停确认/恢复前 ms | 恢复后首采样 ms | 实际暂停 s | 标记起点间隔 ms | 相邻音频事件间隔 ms |
|---|---:|---:|---:|---:|---:|
| sessions | 44026 | 44026 | 1.735 | 1960.2 | 1798.1 |
| reproduced | 44016 | 44018 | 1.719 | 1928.7 | 1774.8 |

恢复后的 2 ms 变化发生在重新运行之后。程序对暂停中的三个采样严格要求相等，另以最窄判定窗 45 ms 作为恢复后首次采样偏移的审查上限。该上限是本次核验口径。

两列间隔分别取 `perf_ms[490] − perf_ms[485]` 与 `perf_ms[490] − perf_ms[489]`。485 和 490 后均紧跟两条节拍标记，488、489 是夹在中间的音效。不能由这些间隔推断听到的静音时长。两次恢复后 13 个连续频率事件与开局对应项相等，再对照 [main.js](../snapshot/reference/src/main.js) 的恢复分支和 [audio.js](../snapshot/reference/src/audio.js) 的 `startMusic`，可以确认恢复会把步进重置为零。修复后可在相同步骤测试步进连续性并保留时钟冻结断言。

## LB-002 · 控制台错误

`run.json → console[]` 含完整 URL、类型和 UTC 时间。第一批 S1/S2/S3 各 2 条，复跑为 2/1/1 条，均指向 `/favicon.ico` 的 HTTP 404。六组 `page_errors` 均为空。问题的 `timecode_ms=0` 表示页面加载阶段，不是谱面第零毫秒。缓存会影响次数。复测时清空站点缓存，核对资源路径和返回状态，无需以固定报错次数作为通过条件。

## 本次回归

在 `snapshot/` 下执行 `node --test tests/chart.test.mjs tests/engine.test.mjs tests/replay.test.mjs`，24 项通过。按 `node tools/replay.mjs tests/replays/all-perfect.json` 运行，另换 `one-miss.json` 和 `all-miss.json`，结果依次为 100/S、99.22/S、0/D。这里的 128 音符测试夹具与 S3 的 300 音符实测区分使用。浏览器录像或日志均沿用已交付存档。两条问题未宣称已修复。
