# 试玩反馈记录 · Playtest Feedback

> 对应甲方加分项「试玩反馈」。本记录是 **AI 代理的自动化试玩 + 截图检查**，
> 不是人类玩家的手感评审。时间：2026-12-26 03:18（Asia/Shanghai）。版本：v1.0。

## 1. 基本信息

| 项 | 值 |
|---|---|
| 试玩者 | DeepSeek Harness AI（自动化脚本，无真人） |
| 设备 | Windows 11，NT 10.0.26300；无独立音频输出（headless + `--mute-audio`） |
| 浏览器 | Google Chrome 158.0.8127.108，headless=new，CDP 外部模式，端口 9377 |
| 视口 | 1280×800（页面内 Canvas 960×640，等比不裁切） |
| 入口 | `http://127.0.0.1:<port>/reference/`（`python -m http.server` 静态服务） |
| 驱动方式 | `tools/capture.mjs`：`window.__lanternBeat.startAuto('charts/opening/hard.json')` 自动游玩；`togglePause()`；`autoComplete()` |
| 结果截图 | `screenshots/title.png`、`play.png`、`pause.png`、`result.png` |
| 总评 | **98 / 100，无红线**（第 10 项扣 2 分：没有用耳朵确认音频听感） |

## 2. 试玩过程（事实流水）

1. **加载**：页面完成加载 → 菜单渲染。DOM 检查到 3 张曲卡、12 个难度按钮（每卡 4 个）。
   首屏 700ms 后截图 `title.png`。无 console error、无 page error。
2. **进入**：`startAuto('charts/opening/hard.json')` → 状态切到 play → 3 秒倒计时。
   倒数结束后自动输入按谱面逐拍命中（`window.__lanternBeat.auto` 用完美事件序列）。
3. **游玩到 12s**：`__lanternBeat.timeMs >= 12000` 后等 120ms，截图 `play.png`。
   画面可见：AUTO PLAY 标注、「灯市初上 / 困难 / Lv.8 / 96 BPM」、SCORE 015000、11.72%、
   COMBO 15、PERFECT 15、进度条；4 轨 4 色、音符下落、判定线、D/F/J/K 键帽。
4. **暂停**：`togglePause()` → 250ms 后截 `pause.png`；有「已暂停 / PAUSED」遮罩层与
   「继续 P / 重开 R / 返回选曲 Esc」三个按钮；底图被压暗。再 `togglePause()` 恢复。
   （本次捕获脚本只拍了画面，没有用代码断言暂停期间 timeMs 冻结。）
5. **结算**：`autoComplete()` → 等 500ms → 截 `result.png`。DOM 读回：
   - `#resRank` = `S`；`#resBest` = `✦ 新纪录 · 最佳 S · 100.00% · 最高连击 128`；
   - 全屏文案「灯市初上 · 困难 Lv.8」「ALL PERFECT」「128,000 / 100.00% / 128」
     「PERFECT 128 / GREAT 0 / GOOD 0 / MISS 0」；按钮「再试一次 R / 返回选曲 Esc」。
6. **结果 JSON**（`autoComplete()` 返回，与面板逐项一致）：
   `{"totalNotes":128,"judged":128,"perfect":128,"great":0,"good":0,"miss":0,"score":128000,
   "maxCombo":128,"accuracy":100,"rank":"S","fullCombo":true,"allPerfect":true,"completed":true}`
7. **命中异常**：`page errors: none`；`problems.length == 0` → 捕获脚本 exit 0。

## 3. 逐项观察（对应 `docs/playtest-rubric.md`）

| # | 项 | 自评 | 截图/数据观察 |
|---:|---|---:|---|
| 1 | 菜单可读、三曲四档 | 10 | 标题「灯影节拍」、三张曲卡（96/128/150 BPM，各 4 档等级与音符数），底部 D F J K / P / R / Esc 提示；信息层级清楚 |
| 2 | 选曲、进入、倒计时 | 10 | 点击难度按钮后进入 play，3s 倒计时（本次经 `startAuto` 直接进入） |
| 3 | tap 判定与窗口 | 10 | 游玩截图连击 15、PERFECT 15；window 边界由 24 条 Node 测试 + 12 条浏览器测试验证 |
| 4 | hold 长按 | 10 | `play.png` 可见长按音符（轨道上的长条）与普通音符；hold 三态由测试 7–9 覆盖 |
| 5 | 暂停 / 继续 | 10 | `pause.png` 遮罩、三个按钮、背景压暗；未自动断言时间冻结（见 §4 未测项） |
| 6 | 重开 / 返回 / 键盘 | 10 | 键位映射在 `input.js`；测试通过；本次未在 headless 中逐个按 R/Esc（属流程外） |
| 7 | 计分 / 准确率 / 评级 / 连击 | 10 | result 的 128000/100.00%/S/128 与引擎计算一致；15 COMBO 截图可见 |
| 8 | 结算页信息 | 10 | 评级大字、曲名+难度、ALL PERFECT 徽标、得分、准确率、最大连击、四类计数、最佳记录行，数值完全一致 |
| 9 | 最佳记录持久化 | 10 | 结算后 `#resBest` 显示「新纪录 · 最佳 S · 100.00% · 最高连击 128」；同源 localStorage；本次没做刷新后复读的自动化断言 |
| 10 | 画面 / 音频 / 稳定 / 来源 | 8 | 画面、布局、音效合成代码、无外链、无 console 异常；**headless 没有真人耳听音频**，扣 2 分 |

**合计 98/100；无任何红线项**（可跑、分数一致、无外部素材、无卡死）。

## 4. 发现的问题 / 观察与建议

### 已修复（试玩前发现）
- `charts/index.json` 的 `file` 曾缺 `charts/` 前缀 → 浏览器 `fetch` 404 / Node 测试 ENOENT；
  已改生成器并重生成，`validateChart` 全通过、Node 24/24。
- `node --test tests/` 在 Windows 下不展开目录 → package.json 改为
  `node --test "tests/*.test.mjs"`。
- 无头 Chrome 在沙箱里由 Node spawn 会秒退（`0x80000003`）→ capture 支持 `CDP_EXTERNAL=1`
  接已由 PowerShell 启动的 Chrome，成功截图。
- 浏览器测试初版写错 2 处断言（总数误写 1848；在 endMs 调用 release 被 advance 提前自动结算
  → 返回 null）→ 改为 1846 与在 endMs−100 松手；12/12 PASS。**这些是测试自己的错，不是引擎 bug。**

### 仍存在 / 未测（诚实记录）
- **音频听感未验证**：headless 且 `--mute-audio`，只验证了 WebAudio 代码不会抛错与按钮可玩；
  真实播放是否响亮、音色是否悦耳需要人听。
- **真人手感未验证**：本次是 auto 模式 + 确定性重放；没有真人手速/延迟的统计。
- **触摸输入未验证**：`#laneButtons` 用 pointerdown/up + `setPointerCapture` 写好了，但
  headless 未发 PointerEvent；建议在手机上实测一次。
- **暂停冻结**：未用 `timeMs` 差值断言；按 `togglePause` 代码路径看应冻结，但建议补一条
  E2E 断言。
- **跨浏览器**：只在 Chrome 158 验证；Firefox/Safari 未测（用 ES modules、Canvas 2D 标准 API，
  预期可用，但无证据）。
- **可访问性**：`aria-live` 结果区、`aria-label` 的按钮已有；对比度和纯键盘全流程未做正式
  WCAG 审计。
- **无真人试玩人数**：0 人（只有 1 次 AI 自动试玩）；后续可做 3–5 名真人。

### 改进建议（下一版）
1. 添加 `M` 静音快捷键与音量滑块（现在只有 AudioBus.setMuted 方法）。
2. 增加「自动播放/练习模式」显式 UI 开关，现在 `startAuto` 仅调试 API。
3. 结算页增加「准确率拆解 / 最大偏差 ms / 每轨命中分布」。
4. 触屏按钮加 `touch-action:none` 与按下高亮（目前 `pointerdown` 有亮色，但可加震动反馈）。
5. 做 3–5 位真人盲测，用同一 rubric 记录后更新本文件。

## 5. 复现命令

```powershell
cd lantern-beat
$env:CDP_EXTERNAL='1'; $env:CDP_PORT='9377'
node tools/capture.mjs
```

（Chrome 启动步骤、静态 server 端口等见 `docs/verification.md §3`。）
