# 覆盖矩阵与未验证边界

版本：`397921009b050c4b4baeb53ed27f777c8893f979` · 评审：deepseek-harness（AI 自动化，非真人）
证据编号见 `review/evidence-index.json`；原始 run 见 `review/sessions/`。

## 1. 实测覆盖（有运行证据）

| 范围 / 要求 | 覆盖方式与证据 | 结果 |
|---|---|---|
| R1 技术约束 / 自包含 | verify_bundle.py 49 项 PASS（EV-VERIFY）；三场景 `http_errors=[]`、`failed_requests=[]`；外链 host=0；实拍 Canvas 1280×800 | 通过（但 favicon 同源 404 见 LB-002） |
| 菜单：3 曲×4 档、等级/音符数/BPM/最佳位 | S1/S2/S3 初始菜单快照、`EV-BROWSER`；S3 reload 菜单 | 通过；favicon404 扣 D01 |
| R8 选曲→倒计时→开局 | S1 `01-menu.png`→`02-countdown.png`→`03-play-start.png` 与 started_clock | 通过 |
| R2 盘面/输入：D/F/J/K 键盘；pointer | 真实 page.keyboard 事件在 S1/S2/S3 驱动整局（EV-S1/S2/S3-RUN）；真实 page.mouse pointerdown/up lane0（EV-POINTER） | 键盘全场景；pointer 只覆盖一次 tap（非触屏） |
| R3 tap 判定、空拍、连击、计分、准确率、评级 | S1 真实延迟/漏击/空拍：125P 1G 1Good 1M，126100/98.52/S/120；EV-NODE 24/24；EV-REPLAY 3 fixtures | 通过 |
| R4 长按 | S1 hold 完整；S2 112 音符全 perfect 含 hold；Node 24/24 | 通过（边界由原包测试覆盖） |
| R5 / D07 引擎公式、阈值 | EV-NODE 24 条；三场景所有结果与 DOM 一致；`run.json` checks | 通过 |
| R6/R7 谱面与数据 | EV-VERIFY：12 张谱面/1846 音符/bundle 49 项 PASS；三张被评谱面 sha256 写入 run.json | 通过 |
| R9 暂停：时间冻结、遮罩、无效键、继续 | S2 pause 协议：44006→44026→等1.2s仍44026；遮罩可见；D无效；继续后时钟接续 | 时间/遮罩/输入通过；音频相位缺陷 LB-001 |
| R9 重开 R / 返回 Esc / Enter / Space | S2 R restart；S3 两次 R；EV-KEYBOARD 真实按键全路径 | 通过（autoComplete 用于进入结算，不是人工通关成绩） |
| R10 最佳记录与持久化 | S3 三次：300000 新纪录→299000 不回退→0；reload 后 best 仍 300000；S1/S2 各写自己的 id | 通过 |
| R11 API 契约 | EV-NODE（原包 24/24）；S1/S2/S3 用同一个 `window.__lanternBeat` 调试口；没有改源码 | 原包测试覆盖，非逐条手调 |
| D01–D10 全部 10 维评分 | `review/scores.json`、`review/summary.csv`、`review/report.md` | 10 项齐全、和 94 一致 |
| 10 项 rubric 红线 R-1..R-4 | `review/scores.json.redline_checks` | 全部 false |
| 可访问性静态 / 对比度 | EV-A11Y：4 组对比度 9.11–17.25:1；lang、aria-label、focus-visible 存在；无 reduced-motion | 仅静态审计 |
| 来源/授权/哈希 | EV-VERIFY 49 PASS；本包 MANIFEST、SOURCES.md、LICENSE.md | 通过 |

## 2. 未验证（明确不写成通过）

- 真人听感、音色/跟手体感、音量舒适度：本环境 `--mute-audio`；仅记录 AudioContext 频率调度（`audio_log`），不是录音或人耳结论。
- 真实触屏/手机、不同 DPR/输入法、跨浏览器（Edge/Firefox/Safari）、低端机、性能帧率/延迟分布：未测。
- 屏幕阅读器、全键盘焦点遍历、缩放/高对比度模式、`prefers-reduced-motion` 行为：仅静态检查，未做可用性测试。
- 用鼠标单独点击右上角 #btnPause 按钮：未单独走；P 键暂停/暂停遮罩已验证。鼠标 pointer 仅测了 lane0 一个 tap。
- 物理音频是否在暂停瞬间立即停止、已预调度的短音符是否仍可听见：仅从音频调度/源码判断，未作真实听感或音频流测量。
- 所有 12 张谱面的逐张肉眼试玩：实际完整跑了指定 3 张（5 局）；其余以原包自动化（24 Node+12 browser+replay）及 verify_bundle 覆盖。
- 原包历史自评 98/100 是旧基线；本报告 94/100 是这次重新实测后独立给出，未把旧基线当作本轮分数。

## 3. 数据质量说明

- 三场景均 `version_commit` 指向同一冻结 commit；`chart_sha256` 各不同。
- 所有截图为 Chrome 1280×800 实拍；console 原样记录，发布 sessions 各包含两条 favicon 404，没有删除或过滤；交付前最终复跑时 S2/S3 只捕获到 1 条同源 favicon 404（缓存时机），缺陷仍复现。
- `review/evidence/browser-tests-summary.json` 的 console_errors 仅 1 条（因为测试页只加载一次）；三场景各 2 条。
- `review/evidence-index.json` 逐项给 EV-ID 映射，scores 的每个 evidence_id 都可在索引中找到且文件存在。
