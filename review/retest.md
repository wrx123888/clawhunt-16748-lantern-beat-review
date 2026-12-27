# 复测与问题状态记录

## 1. 最终状态（以本包冻结版本为准）

| 问题 | 初测 | 修复后复测 | 最终状态 |
|---|---|---|---|
| LB-001 暂停继续后 BGM 从第0步重启 | S2 第一次完整跑（2026-12-27T05:11Z）在 audio_log 抓到：暂停前序列 …880,587.33,392；暂停→继续后从 587.33,392,261.63,... 重来，间隔1960.2ms | 只读评审，**不修改源码**，没有修复版可复测 | open / not_retested_after_fix |
| LB-002 favicon.ico 404 | S1 首次加载→console2条404 | 同冻结版 pointer、browser tests 仍复现；交付前最终 wrapper 复跑 40/40 checks 通过，S1 console 2 条、S2/S3 各 1 条（同源 favicon 404、缓存时机影响计数） | open / reproduced_not_fixed |

**无修复后复测**不是漏测：本单是评审不是修复开发；提出的修改建议仅供被评审方使用。若收到同版本的改动，可按 `README` 的复现入口重测并另立预算。

## 2. 已排除的假阳性（计时口径）

S2 第一次临时测量曾把「按 P 之前读到的 timeMs」与「P 已生效的 ack 后 timeMs」相比（44006 vs 44026 = 20ms），看起来像暂停没有立即冻结。重测脚本改为：
- 等 `game.paused===true` 后再读 `time_after_pause_ack`；
- 等 1.2 秒再读 `time_after_wait_1200`；
- 恢复前 `time_before_resume`、恢复后 `time_just_after_resume` 都比对；
- 并分别记录 `pauseOverlayVisibleWhilePaused` 与暂停中按键是否改 history。

最终 run.json：`time_after_pause_ack=44026`、`time_after_wait_1200=44026`、`time_before_resume=44026`、`time_just_after_resume=44026`；`ignored_key_had_no_effect=true`（history_count_before/after 56/56）；`wall_paused_seconds=1.735`。**因此「暂停 timeMs 冻结」判通过**；LB-001 只是音频相位，不是时钟问题。

## 3. 复测/回归项目

- 重跑原包 Node tests：24 pass / 0 fail；浏览器测试页：12/12 PASS；replay fixtures 3/3，结果见 review/evidence/。
- 对同一冻结快照重跑 S1/S2/S3，run.json 的 checks 分别 17/19/4 全 pass（checks 是程序断言，不是验收决定）。
- verify_bundle.py：49项 PASS；MANIFEST sha-256 校验由 tools/validate_review.py 再做。
- 评审者只读快照；没有提交代码修复、没有改原包 reference/ 或 docs/；本包中 `snapshot/` 是冻结原样拷入。

## 4. 复现建议

1. 在解压的交付根运行 `python tools/validate_review.py` → 应 PASS（结构、hash、证据引用）。
2. 运行 `node tools/repro_playtest.mjs`（默认把三场景复跑证据写到 `review/reproduced/`，不改已发布的 `review/sessions/`）——交付前实测 489.9 秒，约 8–10 分钟；wrapper 读新 `run.json`，三场景共 40 checks、0 失败，`lastResult` 与发布值完全一致。console favicon 计数可能因缓存而少 1 条，但缺陷仍在。
3. 不要在复跑后直接覆盖 review/sessions/ 的已发布证据；重跑结果用于对照，原证据保持不可变。
