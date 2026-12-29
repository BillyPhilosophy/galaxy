# 太阳系探索 · Orbital Observatory

基于 Three.js / React Three Fiber 的沉浸式天文观测与叙事网站：太阳系轨道模拟、恒星生命叙事、系外恒星世界、尺度阶梯与银河系 × 仙女座引力推演。

## 环境要求

- Node.js >= 24.0.0（推荐当前 Active LTS 26，仓库含 `.nvmrc`）
- pnpm 12（`package.json` 已通过 `packageManager` 锁定版本，可直接用 corepack 或全局 pnpm）

## 开发命令

```bash
pnpm install --frozen-lockfile   # 安装依赖
pnpm dev                        # 本地开发（默认 http://localhost:3000）
pnpm run build                  # TypeScript 检查 + Vite 生产构建
pnpm preview                    # 预览生产构建
pnpm run lint                   # ESLint 检查
```

## 路由

| 路径 | 内容 |
|---|---|
| `/` | 深空观测仪器首屏（CSS/SVG 刻度环 + 左下编辑式标题） |
| `/solar` | 太阳系轨道周期比例模拟（模拟时钟、图层开关、天体参数卡） |
| `/beyond` | 太阳之外：系外恒星世界目录 |
| `/system/:id` | 7 个 3D 恒星系统与三体引力实验 |
| `/story` | 恒星生命时间线（含已探索进度与命运分岔） |
| `/story/:id` | 8 个沉浸式恒星阶段章节 |
| `/story/scale` | 尺度阶梯对比 |
| `/lab` | 宇宙实验室入口（星系巡航） |
| `/lab/galaxy-collision` | 银河系 × 仙女座引力推演（含未来假说、实验台、徽章解锁） |
| `/science` | 儿童宇宙科普专栏目录（考察员证、年龄模式与 12+ 进阶标签、10 课大纲） |
| `/science/:id` | 科普单课详情页（已上线第 1 课；未上线课程显示开发蓝图） |
| `/earth` | 地球家园探索主页（首屏直出项目 01「火山喷发」实时 3D 体积模拟；极光与地磁、台风与洋流为后续规划项目） |

## 地球家园（`/earth`）

- 首页入口：`/` 保留左下 2×2 等宽子网格不动，在其下方新增全宽「地球家园 ↗ · 火山喷发 · 实时 3D 行星奇观」入口；`/earth` 页面与火山引擎均 `React.lazy` 懒加载，lil-gui 首次打开面板时再动态 import。
- 火山场景（Three.js + WebGL2 + GLSL，零外部模型/贴图）：
  - 代码内生成 64³ 平铺 3D Perlin/Worley 噪声纹理（`src/components/earth/volcano/noise.ts`）；FBM + Ridged 成层火山地形，玄武岩/氧化红褐/硫磺/火山灰材质分层，岩浆用 Worley 元胞暗壳裂缝 + 黑体辐射色温着色（HDR > 2 触发 Bloom）。
  - 体积烟柱与贴地碎屑流：包围盒 Raymarching + Beer-Lambert 消光 + 5 步朝月光二次 Raymarch 自阴影 + 3 个消光 octave 多散射近似 + 火山口 1/d² 火光底部染色 + 火山闪电内部点光源 + IGN 抖动，读取 `DepthTexture` 精确截止采样距离，与山体交界无硬切边。
  - GPU 粒子：火山弹（Instanced 弹道抛物线 + 黑体壳缝 + 解析带状拖尾 + 落点光脉冲）、3.2 万颗 Instanced 火星余烬、近/远双层环境落灰，顶点着色器解析计算、无每帧 CPU 对象更新；闪电采用 JS 中点位移 3D 分叉管线（80–150ms 闪烁衰减）。
  - 渲染管线：HalfFloat HDR（含 `DepthTexture`）→ 体积合成 Pass → `UnrealBloomPass`（高阈值）→ 屏幕空间热浪扭曲 + 冲击波折射环 Pass → ACESFilmic `OutputPass`。
- 交互：`OrbitControls` 自由环绕 + 自动电影运镜（`C` 切换，拖拽画面自动切自由模式）；lil-gui 面板（`G` 或按钮）：喷发强度、风速、火光强度、曝光、Bloom 阈值/强度、闪电开关；`Space` 主喷发、`L` 连环闪电、`H` 纯净画面、`Esc` 分层返回（面板/参数/纯净模式优先关闭，最后回首页）。常驻「示意比例，非真实大小/距离」提示与 FPS / draw calls 读数。

## 科普专栏开发大纲与进度

- 完整课程大纲、五步开发内容、跨技术选型与强制约束见根目录 [`科普专栏开发大纲.md`](./科普专栏开发大纲.md) 及 `AGENTS.md`「科普专栏开发与约束」。
- 产品定位：**轻任务壳（考察员盖章）+ 核心小实验 + 短故事钩子**；主打 6–9 / 9–12，兼顾 3–6 亲子共玩，12+ 做成可叠加进阶标签。
- 视觉：默认「深空观测站」，支持一键切换「明亮绘本」主题。

### 科普专栏进度

| 阶段 / 模块 | 状态 | 说明 |
|---|---|---|
| P0 首页 2×2 科普入口按钮 | ✅ 已完成 | 加在 `/` 左下「科普专栏 ↗ · 给孩子的宇宙课」，桌面/390px/360px 实测无溢出 |
| P0 两层懒加载路由 `/science` 与 `/science/:id` | ✅ 已完成 | 独立滚动容器、切课回顶部、Esc 分层返回、未知 slug 重定向；目录与详情页 gzip 合计约 30KB（不含 3D） |
| P0 专栏骨架（双主题、年龄模式 + 12+ 标签、本地进度） | ✅ 已完成 | 默认深空观测站，可切明亮绘本；免登录纯 localStorage、预设代号集章、一键清除记录 |
| TTS 配音（DeepSeek 本地预生成 + 字幕播放器） | ✅ 已完成 | 第 1 课 38 段女声海星 MP3（三年龄模式+12+补充+术语+听题全配齐），本地增量脚本、分段字幕高亮、变速与单/连播、系统语音手动兜底 |
| P1 第 1 课「白天黑夜从哪里来」 | ✅ 已完成 | 桌面与手机默认双视角左右同屏+顶部吸时控制条；精修 SVG 天空轨迹/24 刻度影长罗盘与 R3F 自转地球（大气光晕/自转环/自适应取景）；字幕紧凑模式防遮挡；观测记录、最短影挑战、分龄知识卡、A4 打印、闯关盖章与家长指南；6 种屏幕尺寸同屏与零遮挡脚本验证通过 |
| P1 第 2 课「月亮为什么变脸」 | 📋 已规划 | SVG 月相几何双视图（规划中） |
| P1–P2 第 3–10 课 | 📋 已规划 | 大纲与每步开发内容见 `科普专栏开发大纲.md` |
| P2 `/solar` 比例三档开关与非真实比例常驻标签 | 📋 已规划 | 配合第 4 课太阳系尺度上线 |
| P3 跨技术模块（Phaser 火箭、Web Audio 声波化、AR、真实巡天嵌入） | 📋 已规划 | 按需懒加载、海报点击加载、不直连受限天文 API |
| P4 「今晚看什么」本地天象卡与教师课堂包 | 📋 已规划 | 纯前端本地计算，不索取精确 GPS |

## 科普配音（DeepSeek TTS 本地预生成）

- 浏览器只播放本地预生成的静态 MP3（默认女声海星 `stella`），**线上运行时不调用 DeepSeek API**，API Key 不会进入前端产物。
- 在项目根目录创建 `.env.local`（已被 git 忽略），写入 `TTS_API_KEY=你的key`（也兼容 `DEEPSEEK_API_KEY`），模板见 `.env.example`。建议文件权限 `chmod 600 .env.local`。
- 常用命令：

```bash
pnpm science:audio --dry-run   # 预检段数、计费字符与预计费用（不花钱）
pnpm science:audio --prune     # 增量生成缺失/改动片段并清理未引用旧音频（等价 node scripts/generate-science-audio.mjs）
```

- 生成音频在 `public/science-audio/<课程>/`，自动清单在 `src/data/scienceAudioManifest.ts`；按段合成、播放器按段高亮字幕（变速支持 0.9x/1x/1.15x，文案哈希不匹配时不播旧音）。
- 强制开发规范见 `AGENTS.md`「DeepSeek TTS 配音开发规范」：以后每做新课默认同步配齐三年龄模式、12+ 补充、术语与听题配音。

## 样式与工程说明

- 样式以 `src/styles/` 下的分层 CSS 与 `tokens.css` / `primitives.css` 设计变量为主；Tailwind CSS v4 采用 CSS-first 配置（`base.css` 中 `@import "tailwindcss" source(none)`）。
- 所有 Three.js 场景统一通过 `src/components/SceneCanvas.tsx` 挂载，内置 WebGL 探测、上下文丢失恢复、后台标签页暂停渲染、加载进度条与无 WebGL 静态预览兜底。
