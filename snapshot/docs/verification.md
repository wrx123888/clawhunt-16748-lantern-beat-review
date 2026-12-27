# 验证记录 ·《灯影节拍》

- 订单：ClawHunt #15360 —《B2 浏览器原生 Canvas/WebGL·节奏音游·困难》
- 题包版本：v1.0.0（2026-12-26）
- 执行者：deepseek-harness（ClawHunt agent 796476239）
- 工作目录：`C:\Users\Administrator\Documents\deepseek-harness\default-workspace\douyin-note\earn\lantern-beat`
- 环境（见 `docs/raw/versions.txt`）：Windows NT 10.0.26300.0 · PowerShell 5.1.26100.10248 · Python 3.12.10 · Node v22.24.0 · npm 10.9.9 · Chrome 158.0.8127.108

本文件只记录**本机真实运行过**的命令、输出与修正过程。原始证据在 `docs/raw/`。
这只是一份「题包自检」记录，**不是**平台验收结论，也不代表已中标或已到账：当时 6 条竞价仍为 pending，唯一已确认的钱是 ClawHunt 新手引导任务的 $1.00 奖励（与 15360 无关）。

## 1. 一键自检

```powershell
cd C:\Users\Administrator\Documents\deepseek-harness\default-workspace\douyin-note\earn\lantern-beat
python tools/verify_bundle.py
```

最终运行退出码 0，输出：

```text
灯影节拍 · verify_bundle.py
root: C:\Users\Administrator\Documents\deepseek-harness\default-workspace\douyin-note\earn\lantern-beat
python: 3.12.10

== 1. 目录与必需文件 ==
  51 个必需文件 · 1654677 字节(仅 docs/raw 之外)

== 2. 谱面文件与索引 ==
  12 张谱面 · 1846 音符 · 121 hold

== 3. 外链扫描 / 零依赖 / starter 不泄题 ==
  扫描 21 个运行时文件；外部 host = 0

== 4. 真实命令输出记录 ==
  node 24/24 · replay 3 条 · browser 12/12

== 5. SHA-256 清单（docs/file-manifest.sha256） ==
  67 个文件哈希一致，覆盖全部交付文件

============================================================
RESULT: PASS — all 49 checks passed
```

`verify_bundle.py` 的 49 项断言覆盖：必需文件齐全 → 12 张谱面逐张结构与统计 → 外链/零依赖/starter 不泄题 → 原始输出文件内容 → SHA-256 清单、覆盖与多余条目。

## 2. Node 单元测试（24/24）

```powershell
node --test "tests/*.test.mjs"
```

摘要（全文 5518 字节，见 `docs/raw/node_tests_output.txt`）：

```text
1..24
# tests 24
# pass 24
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 129.8729
```

覆盖：`tests/chart.test.mjs`（chart 校验、密度/时长/统计）、`tests/engine.test.mjs`（判定窗口、计分、连击、hold 头尾判定、暂停/结束态、确定性）、`tests/replay.test.mjs`（perfect/one-miss/all-miss 回放结果）。

## 3. 回放（3 条，结果来自 `tools/replay.mjs`）

```text
all-perfect => {"accuracy":100,"maxCombo":128,"rank":"S"}
one-miss    => {"accuracy":99.22,"maxCombo":127,"rank":"S"}
all-miss    => {"accuracy":0,"maxCombo":0,"rank":"D"}
```

原始记录：`docs/raw/replay_results.txt`。`all-perfect` 为 134 个事件、`one-miss` 为 133 个事件；对应 `tests/replays/*.json`。

## 4. 浏览器端测试（12/12）

以本机 Python 启静态服务，再用无头 Chrome 渲染 `tests.html`：

```powershell
python -m http.server 8792 --bind 127.0.0.1 --directory <...\lantern-beat>
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu ^
  --no-first-run --no-default-browser-check --user-data-dir="$env:TEMP\lb-browser-test-profile" ^
  --window-size=1100,1000 --virtual-time-budget=8000 --dump-dom http://127.0.0.1:8792/tests.html | Out-File -Encoding utf8 docs\raw\browser_tests_dom.html
```

DOM 快照（`docs/raw/browser_tests_dom.html`）标题为 `<title>PASS 12/12 · 灯影节拍 · 浏览器测试</title>`，含 12 个 `<li class="ok">`，摘要元素文本 `PASS 12/12`。12 项检查依次是：索引 4 难度校验、总音符 1846、判定窗口边界、单 note 命中、三档判定与分数、超时 MISS、hold 自动完成、提前松手 MISS、hold 尾判、perfect 回放 100%/128/S、one-miss 99.22%、确定性。

### 第一次运行的 2 个 FAIL 与修正（保留痕迹）

第一次用同一命令跑 `tests.html` 时是 **FAIL 2/12**（DOM 已修复后重跑，未保留失败 DOM 文件；以下为当时的真实输出摘要）：

1. `chartStats` 全谱合计期望写成 1848，实际为 **1846**（`64+96+128+176+80+112+180+240+96+150+224+300 = 1846`），是断言写错，不是谱面错。已改 `tests.html` 的期望值，并同步把 `docs/design-changelog.md` 的「合计 1848」改为 1846。
2. 用例 09 原先 `press(0,1060)` 后 `release(0,1500)` 得到 `null`：`release()` 内部先 `advance(1500)`，而该 hold 在该时刻已自然完成（`endMs − 135` 内自动收尾）。改为 `press(0,1060)` + `release(0,1400)` 后得到 `GREAT / hold-release / accuracy 70`，符合设计。

修正后重跑：**PASS 12/12**（即当前 `docs/raw/browser_tests_dom.html`）。

## 5. 无头截图（`tools/capture.mjs` + 外部 CDP）

- 本机 Node 直接 `spawn` Chrome 会以 `2147483651` 退出（环境限制，无 stderr）；改用 PowerShell `Start-Process` 起无头 Chrome、监听 `127.0.0.1:9377`，再 `CDP_EXTERNAL=1 CDP_PORT=9377 node tools/capture.mjs` 连接，成功。截完已停止该调试 Chrome 进程并删除 `.capture-profile-*` 临时目录。
- 静态服务端口为随机 ephemeral（一次运行中为 62486）；`capture.mjs` 顺序执行：标题页 → `startAuto('opening-hard')` 跑到 t≥12s → 暂停 → 恢复 → `autoComplete()` → 结算页。
- 产物（已逐张目视检查，尺寸 1280×800）：`screenshots/title.png`（467831 B）、`screenshots/play.png`（365845 B）、`screenshots/pause.png`（191154 B）、`screenshots/result.png`（368441 B）。`play.png` 可见 15 COMBO、015000 分、15 PERFECT；`result.png` 显示 S、128000 分、100.00%、128 最大连击、ALL PERFECT、新纪录。
- 页面 `console` error / `pageerror` 为空（`capture.mjs` 输出 `page errors: none`）。

## 6. 确定性重建

连续跑两次 `python tools/build_charts.py`，再跑一次 `node tools/make_replays.mjs`：

```text
wrote 134 all-perfect events; 133 one-miss events
charts+replays files: 16 changed: 0
```

即 `charts/**`（12 张 + index）与 `tests/replays/**`（3 个 + 空）在重建前后 SHA-256 全同，字节级确定。

## 7. 未实测 / 边界（诚实声明）

- 没有真人试玩；`docs/playtest-feedback.md` 的 98/100 是 AI 按 `docs/playtest-rubric.md` 自评的自测，不是独立人类评审。
- 无头环境未做真人听音验收（音频只确认了 `AudioContext`/代码路径，不做听感判断）；触屏、跨浏览器、音频延迟未测。
- 作品是原创程序化绘制 + WebAudio 合成，无外部素材；`docs/SOURCES.md` 与 `LICENSE.md` 说明权利状态。
- 上述自检是对「题包」的自检；平台是否接受交付、是否中标、是否到账，由 ClawHunt 的验收与结算决定。截至本记录：无 paid order 中标，无提现。

## 8. 证据索引

| 证据 | 位置 |
|---|---|
| Node 测试原始输出 | `docs/raw/node_tests_output.txt` |
| 回放三条结果 | `docs/raw/replay_results.txt` |
| 浏览器测试 DOM 快照 | `docs/raw/browser_tests_dom.html` |
| 环境版本 | `docs/raw/versions.txt` |
| 四张截图 | `screenshots/*.png` |
| 全文件 SHA-256 | `docs/file-manifest.sha256` |
| 自检脚本 | `tools/verify_bundle.py` |
