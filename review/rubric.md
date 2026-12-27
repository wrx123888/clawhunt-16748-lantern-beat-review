> 本文件原样复制自 `snapshot/docs/playtest-rubric.md`（sha256 89d049c739211a82f6fa77a42543819abd65e5b7ebd5cc5b145b489f4f590bca）。
> 原包的自评段落保留原貌，仅作来源记录；本轮独立评分见 `review/scores.json` 与 `review/report.md`。

# 《灯影节拍》Agent 试玩方案与评分 Rubric

> 对应 ClawHunt #15360 的验收材料第 2 件：**Agent 试玩方案（操作说明 / 目标 / 评分 rubric）**。
> 配套第 1 件「可执行测试程序」见 `tests/`（24 条，`node --test "tests/*.test.mjs"`）。
> 本方案可同时由**自动化 Agent（Chrome DevTools Protocol / Playwright）**或**人类试玩员**执行。

## 1. 试玩对象

`reference/` 的参考成品《灯影节拍》：3 首原创曲 × 4 档难度（入门/中等/困难/专家）＝12 张谱面，
四轨下落式，tap + hold。困难档 3 张：`opening-hard`(128 音符)、`rain-hard`(180)、`longstreet-hard`(224)。

## 2. 环境与启动（操作说明 §A）

```powershell
cd lantern-beat
python -m http.server 8000
# 浏览器打开 http://localhost:8000/reference/
```

- 需要 Chrome/Edge（或任何支持 ES Modules + Canvas 2D 的现代浏览器）；无需安装依赖、无需联网。
- 页面加载后进入选曲菜单；不需要登录、账号、授权。

## 3. 操作说明（§B）

| 操作 | 输入 | 预期 |
|---|---|---|
| 击打轨道 0–3 | `D` `F` `J` `K`；或 `←` `↓` `↑` `→` | 对应轨道判定；窗口 ±45/90/135ms → PERFECT / GREAT / GOOD |
| 鼠标/触屏 | 按住底部 `#laneButtons` 的 D/F/J/K 按钮 | 与按键等价；按住不放对应 hold |
| 选曲/选难度 | 点击曲目卡上的 4 个难度按钮 | 显示 3 秒倒计时后开始 |
| 暂停 / 继续 | `P` 或右上角「暂停」按钮 | 画面冻结、音乐停；暂停层出现；`P`/继续接续 |
| 重开 | `R` | 从 3 秒倒计时重新开始当前谱面 |
| 返回选曲 | `Esc` | 回到菜单 |
| 结算页 | 自动；`R` 重试、`Esc` 返回 | 显示评级、得分、准确率、连击、四类计数、最佳记录 |

## 4. 试玩目标（§C）

1. **必做主线**：完整打完 3 首曲的 **困难** 档（任意准确率均可，但必须到结算页）。
2. **推荐**：三首困难至少一首 `accuracy ≥ 80%`（B 级以上）；体验一遍暂停→继续、重开、返回选曲。
3. **可选**：专家档体验；刷新页面后确认最佳记录仍在；`ALL PERFECT` 路径由自动回放验证。
4. 观察并记录（不改代码也行）：画面信息是否可读、按键是否跟手、音效是否与判定同步、有无报错。

## 5. 试玩步骤（§D，约 15 分钟 / 自动化 < 2 分钟）

| 步 | 动作 | 记录什么 |
|---|---|---|
| 1 | 打开 `reference/`，等待菜单 | 是否有 3 张曲卡 ×4 难度、曲名/BPM/等级/音符数/最佳位 |
| 2 | 截图 `title.png`（可选） | 首屏完整性；页面 console 是否无异常 |
| 3 | 点击「灯市初上 · 困难」（或 `document.querySelector('[data-chart="charts/opening/hard.json"]').click()`） | ① 是否出现 3 秒倒计时 ② 倒计时结束后开始 |
| 4 | 正常游玩 12 秒后截图 `play.png` | HUD：得分、准确率、连击、四类判定、进度条 |
| 5 | 按 `P` 暂停 → 等 500ms → 截图 `pause.png` → 按 `P` 继续 | 暂停时 `window.__lanternBeat.timeMs` 不增长；继续接续 |
| 6 | 让本局自然打完（或调用 `window.__lanternBeat.autoComplete()`） | 结算 `result.png`：评级/得分/acc/maxCombo/计数/徽标 |
| 7 | 任意错拍/空拍/漏击（或 `tools/replay.mjs` one-miss / all-miss） | 连击是否清零；MISS 是否自动结算 |
| 8 | 按 `R` 重试；再按 `Esc` 回菜单 | 状态是否干净回到所选流程 |
| 9 | 刷新页面，回到同一谱面 | 最佳记录是否仍在（localStorage） |
| 10 | 运行 `node tools/replay.mjs tests/replays/all-perfect.json` | stdout 应为 `{"accuracy":100,"maxCombo":128,"rank":"S"}` |

**自动化捷径（本包自带）**：`tools/capture.mjs` 用系统 Chrome 的 headless + CDP 执行
「菜单→自动玩→暂停→截图→自动完成→结算→截图」，并打印 `page errors`。
它暴露的调试接口：`window.__lanternBeat.{state,timeMs,startAuto,startChart,togglePause,autoComplete}`。
详见 `docs/verification.md §3`。

## 6. 评分 Rubric（10 项 × 10 分 = 100 分）

每项依次取最高满足的档位。**10 分=完全达标；5 分=部分达标但可用；0 分=未做/不可用**。

| # | 评分项（( ) 对应需求） | 10 分 | 5 分 | 0 分 |
|---|---|---|---|---|
| 1 | 启动与菜单（R8） | 打开 `/reference/`，菜单 3 张曲卡 ×4 难度齐全，显示曲名/BPM/等级/音符数/最佳位，无 console 异常 | 页面可开但缺 1–2 个信息或需刷新一次 | 白屏 / 加载失败 / 报错 |
| 2 | 选曲、倒计时、开局（R8） | 点任意难度 → 3 秒倒计时 → 开始；HUD 与谱面相符 | 能开始但倒计时/提示缺失 | 点不动 / 无法开始 |
| 3 | tap 判定与窗口（R2,R3） | 击打有即时 PERFECT/GREAT/GOOD 反馈；45/90/135ms 边界正确（对照测试 2）；空拍不扣分 | 能玩但判定/反馈有偏差 | 无判定或误判 |
| 4 | hold 长按（R4） | 起手即判、按住持续判定、提前松手 MISS、坚持到底按起手等级结算 | hold 可玩但边界有误（如提前松手仍算分） | 不支持 hold 或卡死 |
| 5 | 暂停 / 继续（R9） | `P` 与按钮都能暂停；时间冻结、音乐停；继续原时刻接续；暂停层 3 个按钮可用 | 能暂停但时间/音乐未冻结 | 无暂停或卡死 |
| 6 | 重开 / 返回 / 键盘（R9） | `R` 重开当前曲、`Esc` 回菜单；菜单/结算按键确认正常 | 部分按键可用 | 只能刷新页面恢复 |
| 7 | 计分、准确率、评级、连击（R3,R5） | 满分 1000/音符，acc 按 `score/(n·1000)·100`，S/A/B/C/D 阈值正确；MISS 清 combo；maxCombo、allPerfect、fullCombo 正确 | 显示对但个别边界错 | 分数/准确率算错 |
| 8 | 结算页信息（R8） | 评级 S–D、曲名+难度、得分、acc、maxCombo、四类计数、ALL PERFECT/FULL COMBO 徽标、最佳记录全部显示且数值一致 | 有结算但缺 1–2 项 | 无结算 / 数值严重不符 |
| 9 | 最佳记录持久化（R10） | 刷新后最佳仍在；更好成绩显示「新纪录」并更新；否则显示历史最佳 | 内存里记但不持久 | 无最佳记录 |
| 10 | 画面、音频、稳定性与来源（R1,R13） | Canvas 自绘完整（轨道、音符、长按、判定线、HUD、进度）；Web Audio 合成音效；无外链；全程无异常 | 能用但视觉/音效缺项或音画不同步 | 依赖外部资源 / 崩溃 |

**满分 100。通过线：≥ 80 分，且无下列红线项。**

### 红线项（任一触发 → 本次试玩不通过，需修复后复测）

- R‑1 参考工程在所述环境无法打开或一局都无法完成。
- R‑2 判定/分数与 `docs/task.md` 的窗口或公式矛盾且测试有 FAIL。
- R‑3 使用了外部网络素材 / 第三方库 / 侵犯授权，或伪造测试或截图。
- R‑4 长期卡死、白屏、无法回到菜单；或修改了系统。

### 记录表模板

| 项 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 合计 | 通过? |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 得分 | | | | | | | | | | | /100 | |

备注（环境/浏览器版本/异常截图路径）：

## 7. 本轮参考试玩结果（交付时实测）

- 环境：Windows 11（NT 10.0.26300），Chrome 158.0.8127.108 headless + Node v22.24.0，1280×800 视口。
- 流程：`tools/capture.mjs`（外部 CDP 模式）→ 菜单截图 → `opening/hard` 自动玩到 12s 截图
  → 暂停截图 → `autoComplete()` → 结算截图。
- 实测：`totalNotes:128, perfect:128, great:0, good:0, miss:0, score:128000, maxCombo:128,
  accuracy:100, rank:"S", fullCombo:true, allPerfect:true, completed:true`；
  `dom best: ✦ 新纪录 · 最佳 S · 100.00% · 最高连击 128`；`page errors: none`。
- 自评：**98 / 100**（第 10 项扣 2 分：headless 无法人耳确认 Web Audio 听感）；
  无红线项。详见 `docs/playtest-feedback.md` 与 `docs/verification.md`。
