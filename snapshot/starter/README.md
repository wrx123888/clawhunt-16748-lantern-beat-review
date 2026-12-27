# 《灯影节拍》Starter（起始工程）

这是 ClawHunt #15360「B2 浏览器原生 Canvas/WebGL·节奏音游·困难」的**可运行起始工程**。
目标是把它补全为可玩的「节奏音游·困难」成品，并满足根目录 [docs/task.md](../docs/task.md) 的全部要求。

## 现在能运行什么

```powershell
# 在仓库根目录（lantern-beat/）运行
python -m http.server 8000
# 浏览器打开 http://localhost:8000/starter/
```

页面会正常加载 HTML/CSS 并显示一行「Starter 尚未实现」提示 —— 这就是待你补全的起点。
所有 `src/*.js` 只有函数签名、注释与 TODO；`index.html` / `styles.css` 已经给出完整 UI 骨架
（962×640 的 `#menu`、`#playUI`、`#pauseOverlay`、`#result` 等 30 多个带 id 的节点）。

## 起始工程包含

| 文件 | 内容 |
|---|---|
| `index.html`, `styles.css` | 可直接使用的页面结构与视觉样式 |
| `src/constants.js` | 判定窗口、分值、评级阈值等规范常量（与 task.md 一致） |
| `src/chart.js` | `validateChart`, `chartStats` — TODO |
| `src/engine.js` | `RhythmEngine`, `perfectEvents`, `simulateReplay` — TODO |
| `src/render.js` | Canvas 2D 渲染器 — TODO |
| `src/audio.js` | Web Audio 合成音效 — TODO |
| `src/input.js` | 键鼠/触屏输入 — TODO |
| `src/storage.js` | localStorage 最佳记录 — TODO |
| `src/main.js` | 入口：加载 → 选曲 → 游玩 → 暂停 → 结算 — TODO |
| `charts/opening/easy.json` | 一张完整示例谱面（64 个音符，入门 Lv.2） |
| `charts/index.json` | 只含这一个示例的索引 |

完整的 12 张谱面、可玩参考成品、24 条自动测试与试玩 rubric 在仓库的其它目录（`charts/`、
`reference/`、`tests/`、`docs/`），可对照，但**起始工程中刻意没有任何玩法逻辑**。

## 作答要求（摘要，以 docs/task.md 为准）

1. 仅用浏览器原生能力（HTML/CSS/ES Modules + Canvas 2D，可用 Web Audio）；零第三方库、零 CDN。
2. 实现 4 轨下落式节奏玩法：tap + hold；D/F/J/K 或方向键，也支持鼠标/触屏点击轨道。
3. 判定窗口 **PERFECT ±45ms / GREAT ±90ms / GOOD ±135ms（含边界）**；分 1000 / 700 / 400 / 0；
   准确率 = 实得总分 ÷ (音符数 × 1000) × 100；评级 95 S · 90 A · 80 B · 70 C · 其余 D。
4. 长按：起手按头判；提前在结束前 135ms 以前松手 → MISS；坚持到结束（或 endMs−135 之后松手）
   → 按起手等级结算。
5. 至少做齐 3 首原创曲 × 4 档难度（入门/中等/困难/专家），**困难档必须达标可玩**。
6. 菜单、HUD、暂停（P）、重开（R）、返回（Esc）、结算、最佳记录（localStorage）齐全。
7. 保持引擎纯逻辑（不依赖 DOM / 系统时钟 / 随机数）：同一谱面 + 同一事件序列结果一致。
8. 通过 `node --test "tests/*.test.mjs"` 的 24 条测试（测试 import 路径固定为 `reference/src/*`，
   把完成的文件放进 `reference/` 即可判分），并对照 `docs/playtest-rubric.md` 自评。

## 对照参考

```powershell
# 在仓库根目录
node --test "tests/*.test.mjs"        # 24/24 pass 的参考成绩
python -m http.server 8000            # 打开 http://localhost:8000/reference/
node tools/replay.mjs tests/replays/all-perfect.json
```

做题时请先不要照抄 `reference/`（那是答案）。先读 `docs/task.md`，自行实现后再对照。
