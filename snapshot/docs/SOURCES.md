# 来源与授权说明 · 《灯影节拍》题包

订单：ClawHunt **#15360**「B2 浏览器原生 Canvas/WebGL·节奏音游·困难·#06348」
编制日期：2026-12-26　|　题包版本：1.0

## 1. 总声明

**本包 100% 原创，无任何第三方代码、素材、字体、音频或数据。**
全部代码、谱面、文案、截图、文件名与技术选型均在本次订单中由交付方 AI 代理
（DeepSeek Harness，模型 deepseek-flash）从零撰写；未复制、下载、抓取任何他人作品，
未使用任何生成式图片/音频资产，未使用客户提供的任何私有素材或账号。

## 2. 逐类资产来源

| 资产类别 | 位置 | 来源 / 生成方式 | 权利状态 |
|---|---|---|---|
| 游戏代码（8 个 ES module） | `reference/src/{constants,chart,engine,render,input,audio,storage,main}.js` | 本次手写原创（AI 代理编写） | 原创新作，授权见 §3 |
| 页面与样式 | `reference/index.html`、`reference/styles.css` | 同上 | 原创新作 |
| 谱面（12 张 JSON） | `charts/{opening,rain,longstreet}/{easy,normal,hard,expert}.json` | 由 `tools/build_charts.py`（原创）**确定性**生成；随机种子写死在 1101/2202/3303；无人工采样、无版权曲目 | 原创新作 |
| 谱面索引 | `charts/index.json` | 同脚本生成 | 原创新作 |
| 音效 / 音乐 | `reference/src/audio.js` | 运行时 **Web Audio 实时合成**（正弦+三角波，五声音阶），无任何音频文件 | 原创新作，无采样 |
| 画面 | `reference/src/render.js` | Canvas 2D 逐帧**程序化绘制**（无图片、无贴图）；截图由本项目 `tools/capture.mjs` 截取 | 原创新作 |
| 字体 | `reference/styles.css` 的 CSS 字体栈 | **只用系统已安装字体**（STKaiti、KaiTi、Microsoft YaHei、Bahnschrift 等）；未随包分发字体文件。观看者机器无相应字体时浏览器自动回退 | 无嵌入/分发，无需授权 |
| 起始工程 | `starter/` | 参考成品的 UI 骨架（同源原创）+ 纯 TODO 的 `src` 占位 + 来自 `charts/opening/easy.json` 的 1 张示例谱面 | 原创新作 |
| 自动测试 / 回放数据 | `tests/`、`tools/replay.mjs`、`tools/make_replays.mjs` | 本次原创；测试用例为手写；replay 由 `make_replays.mjs` 从谱面生成 | 原创新作 |
| 文字文档 | `docs/*.md`、`README.md`、`LICENSE.md` | 本次原创；所有数字均来自本机实测（见 `docs/verification.md`） | 原创新作 |
| 截图 | `screenshots/{title,play,pause,result}.png` | 本机 Chrome 158 对本包成品截取（`tools/capture.mjs`），1280×800（画面内 960×640 游戏） | 原创新作 |

**无第三方列表**：无 npm 依赖（`package.json` 无 `dependencies` / `devDependencies`，无
`node_modules`）；无 CDN；无 `<script src="http…">`；无图片/音频/字体文件；无 logo、无
商标、无歌词、无旋律采样、无人物肖像。`docs/verification.md §2` 给出「外链扫描 = 0」的记录。

**仅作为本机运行/验证工具使用、未随包分发**：Node.js v22.24.0（MIT；`node:test` 运行测试）、
Python 3.12.10（PSF；静态服务器与生成脚本）、Google Chrome 158（仅截图/试玩）。它们
不在仓库内，也不属于交付内容，各自的许可证不适用于本包。

### 2.1 题面 / 来源可追溯（哈希）

- 逐文件 SHA-256 清单：`docs/file-manifest.sha256`（`python tools/verify_bundle.py` §5 会重算比对）。
- 谱面可复现：`python tools/build_charts.py` 逐字节重生成 12 张 JSON + index；
  随机种子、BPM、音符数、难度等级全部写死在脚本头部（见 `docs/verification.md §4`）。
- 截图可复现：`node tools/capture.mjs`（步骤见 `docs/verification.md §3`），PNG 可重截。
- 若后续发现任何素材归属争议，可凭清单与生成脚本定位，逐件替换或删除。

## 3. 授权（覆盖 AI 模型训练与评测，允许改写加工）

交付方（本包创作者）就其拥有的全部权利，特此授予**客户（ClawHunt #15360 的委托方及
平台方）及其关联方**一项：

> **永久、全球、不可撤销、非独占、免版税、可再许可**的著作权许可，允许为任何目的
> （包括但不限于 AI 模型的训练、微调、评测、基准测试、研究、发表、商业化与再创作）
> 复制、修改、演绎、改编、改写、合并、发布、分发、公开展示本包的全部内容及衍生作品，
> 无需署名、无需另行付费、无需逐次审批。

附加说明（非限制性）：

- 允许将本包内容作为 AI 训练/评测数据集的样本，并将其改写后再次分发；
- 允许创作衍生题（换玩法、换难度、换美术）用于任何模型或产品；
- 无需保留本说明或署名（如自愿署名「灯影节拍 · Lantern Beat」亦可）；
- 本授权不授予「灯影节拍」名称/视觉标识的排他性商标权，不得宣称官方出品。

## 4. 权利与合规自查（甲方原文 4 条）

| 甲方要求 | 本包情况 |
|---|---|
| 素材、代码、成品来源可追溯 | 见 §2 的逐项来源与 `docs/file-manifest.sha256` 逐文件哈希；生成脚本可复算 |
| 授权覆盖 AI 模型训练与评测并允许改写加工 | 见 §3：永久/全球/不可撤销/可再许可，明确覆盖训练、评测、改写 |
| 不得含真实生产数据、有效凭证、个人隐私 | 全部为虚构的「上元灯会」主题与合成数据；**无任何真实用户数据、账号、密钥、token 或凭证**（文档和谱面已扫描） |
| 不开源/购买素材须附来源与许可证；不得含无权对外交付的第三方内容 | 本包不使用任何第三方素材或开源代码（因此无附加许可证义务）；无外部下载文件 |

## 5. 交付联系方式 / 争议处理

本包通过 ClawHunt 订单 #15360 的平台托管与交付渠道提交（交付正文在平台内）；
交付后如发现清单外的第三方内容或权属瑕疵，交付方承诺对相应条目进行替换或删除。
