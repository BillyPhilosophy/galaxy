# AGENTS.md

## 项目与构建
- 技术栈：React 19 + TypeScript 6（`~6.0.3`，受 `typescript-eslint` peer `<6.1.0` 约束）+ Vite 8（Rolldown）+ Tailwind CSS 4（CSS-first）+ React Three Fiber 9 + Three.js 0.188 + React Router 8。
- 运行时要求：Node >= 24.0.0（本机 nvm 默认已升级为 Active LTS `v26.15.1`，根目录 `.nvmrc` 固定该版本）。执行命令前如当前 shell PATH 仍指向旧 Node，先确保使用 `~/.nvm/versions/node/v26.15.1/bin` 下的 Node/pnpm。
- 包管理器：**pnpm**（`package.json` 的 `packageManager` 锁定 `pnpm@12.30.1`，已装于 Node 26 全局，也可通过 corepack 调用）。只保留 `pnpm-lock.yaml`，不要重新生成 `package-lock.json`。
- 常用命令：
  - 安装：`pnpm install --frozen-lockfile`
  - 开发：`pnpm dev`（`vite.config.ts` 默认端口 **3000**）
  - 构建：`pnpm run build`（`tsc -b && vite build`）
  - Lint：`pnpm run lint`（ESLint 10 + typescript-eslint + react-hooks；`react-hooks/immutability` 与 `react-hooks/purity` 因 R3F/Three 命令式对象修改已在 `eslint.config.js` 关闭）
- 样式说明：Tailwind v4 在 `src/styles/base.css` 通过 `@import "tailwindcss" source(none)` + `@source "./src"` 引入，PostCSS 用 `@tailwindcss/postcss`；**没有 `tailwind.config.js`**，也不要再加 `autoprefixer`（v4 内置前缀处理）。全站视觉主体仍是各业务 CSS 文件 + `tokens.css` / `primitives.css` 的设计变量。
- `kimi-plugin-inspect-react` 已移除，DOM 中不再有 `code-path` 属性；Playwright 脚本请用 class / role 选择器，dev 默认端口 3000。
- 上游补丁：`pnpm-workspace.yaml` 与 `patches/` 中给 `@react-three/drei@10.7.9` 的 `<Html>`（ESM 入口）打了卸载补丁（用 WeakMap 复用 root 加代数计数，真实卸载延迟到微任务执行，兼顾 StrictMode 重挂载与 React 19.3 并发渲染，避免 `Attempted to synchronously unmount a root` 告警）。后续升级 drei 时先检查上游是否已修复，修复后可移除该补丁。

## 科普专栏开发与约束（仅限本项目，勿写入全局 AGENTS.md）
详细课程大纲、分课开发步骤与技术选型见根目录 `科普专栏开发大纲.md`；开发或修改科普专栏代码前必须先读该文件，并在 `README.md` 的「科普专栏进度」同步更新进度。

### 产品已确认决策（2026-12 与用户确认，不要擅自推翻）
1. 首页按钮：加在 `/`（`IntroPage`）左下 `.intro-sub-grid`，该网格为 **2×2 等宽**，第 4 个入口为「科普专栏」跳 `/science`；不要改成 3+1 孤行或 4 列窄格。
2. 两层路由：`/science` 专栏目录页 + `/science/:id` 单课详情页，两者必须用 `React.lazy` + `Suspense` 懒加载。
3. 年龄体系：三个主模式 `family`（3–6 亲子共玩）、`explore`（6–9 探索，默认主力之一）、`researcher`（9–12 研究员），外加独立的 **「12+ 进阶标签」开关**（`advanced`），不是硬性年龄锁，用户可自由切换。
4. 产品风格：**轻任务壳（星际见习考察员盖章/徽章）+ 核心小实验 + 短故事钩子**。每课统一 5 步结构：①引入与先猜一猜（不判对错）→ ②核心互动实验 → ③知识卡与迷思纠正 → ④线下动手/打印与线上迁移 → ⑤情境闯关与任务报告（含家长/教师指南折叠区）。
5. 视觉主题：默认沿用「深空观测站」（暖金细线、宋体标题），同时提供 **「明亮绘本」模式切换**；两种主题都通过 `.science-shell` 作用域下的 CSS 变量实现，不要污染全局 `tokens.css`。

### 路由、滚动与样式约束
- `html, body, #root` 全局 `overflow: hidden`；科普页必须在 `.science-shell` 自建滚动容器（`position: fixed; inset: 0; overflow-y: auto`），切换 `:id` 时把容器 `scrollTop` 归零。
- Esc 返回统一用 `src/utils/escape.ts` 的 `useEscapeLayer`，不要裸挂全局 keydown 抢 Esc。
- 第 1 课双视角与防遮挡硬约束（2026-12 按用户反馈修复后确立）：
  - `.sci-dual-grid--split` 在桌面和手机都默认 **左右两列同屏**（不能改回竖向堆叠导致看不到两个视角）；2D 图用矢量 SVG `widgets/SkyShadowDiagram.tsx`（宽版 560×304 / 手机紧凑版 180×262），文字与弧线分区放置禁止压字，注意浅亮地面上的字用深色 `c.text`。
  - 时间控制条 `.sci-time-console` 放在实验台 `.sci-lab` 最上方并 `position: sticky`（桌面 `top: 69px`、窄屏 `top: 62px`），让滑块和两个视角始终同时可见；`.sci-mini-task` 小预测卡放在读数区下方，不夹在控制条上方。
  - `id="sci-lab"` 挂在 `.sci-lab` 容器自身上并配 `scroll-margin-top`，不要挂在外层包含标题和卡片的 `<section>` 上（否则 `scrollIntoView` 后实验卡片下坠被推出一屏）。
  - 知识卡/闯关「回实验找证据」等跳转必须调用 `src/utils/scienceScroll.ts` 的 `collapseNarrationDock()`，让悬浮字幕条自动进入紧凑模式，避免字幕条遮挡实验控件。
- 科普样式集中在 `src/styles/science.css`（在 `main.tsx` 中于 `primitives.css` 之后引入），类名统一 `sci-` 前缀，避免与旧 CSS 冲突；图标用内联 SVG（项目未装 `lucide-react`），动效优先 CSS transition 与 `usePrefersReducedMotion`。

### 跨技术与性能约束（混用不同技术时必守）
- **不同科普内容用合适的技术**，不强塞进 3D：图解/月相/排序优先 DOM+SVG；连续轨迹/光脉冲优先 Canvas 2D + 自写精确物理公式/积分器；关卡动作游戏才按需用 Phaser 4；3D 继续用现有 R3F/Three（WebGL2 为底线，WebGPU 仅作可选增强）。
- 互动组件通过白名单懒加载映射引入（如 `src/pages/ScienceLessonPage.tsx` 中的 `LESSON_COMPONENTS`，以及实验外壳 `DayNightExperiment.tsx` 内的模块级 `lazy(() => import('./EarthRotationScene'))`），**严禁在公共 utils、目录页或详情路由主模块顶部静态 import Three/Phaser/p5 等重型引擎**。Phaser、p5 等只出现在对应 widget 文件内部，且 `React.lazy` 必须定义在模块顶层而非组件函数内。
- 不在 `lesson` 数据 JSON/TS 中写组件模块路径；组件通过白名单 `widgetId` 映射，`widgetConfig` 做类型/范围校验。不引入自由执行 JS 的远程 MDX。
- **一屏最多一个活跃的重型 3D/GPU 场景**。内嵌 `<Canvas>` 默认用 `frameloop="demand"`，配合 `IntersectionObserver` 和 `document.hidden` 离屏暂停；`dpr` 上限 `[1, 2]`（低端档限 1），`powerPreference: 'default'`。不要直接用 `SceneCanvas` 当文章内嵌小组件（它的 `.scene-fallback` 是 `position: fixed` 全屏、且默认 `frameloop='always'`）；内嵌组件需自带局部错误边界与 SVG/DOM 降级视图。
- 卸载清理清单：自写 rAF/interval 必须 `cancelAnimationFrame`/`clearInterval`；R3F 自建 `BufferGeometry`/`Material`/`Texture` 在 cleanup `dispose()`（`useLoader` 共享缓存贴图不要 dispose）；GSAP 用 `context.revert()`；Phaser 必须 `game.destroy(true)`；p5 用实例模式并 `inst.remove()`；Web Audio 节点 `stop()`+`disconnect()`（全站共用一个 AudioContext）；TTS 全站只由一个 SpeechManager 调 `speechSynthesis.cancel()`。
- Vite 8 是 Rolldown：**禁止配置对象形式 `manualChunks`**（已不支持）；靠动态 `import()` 自动分包。课程首屏（未点互动前）JS gzip 预算 ≤ 200KB；重型 widget 先做「海报 + 点击开始」再加载。
- 天文远程数据（NASA Exoplanet Archive / Horizons / Gaia / SIMBAD）存在浏览器 CORS 与跨境超时问题：**采用构建期离线抓取快照 JSON + 本地计算（如 astronomy-engine）**，不在儿童交互链路里裸 fetch 外网接口。引入第三方数据/图片/库前核对许可证（注意 Stellarium Web Engine 是 AGPL 不可嵌、Gaia CC BY-NC 非商业、p5/Aladin 为 LGPL 需保留声明），图片标注「探测器实拍 / 科学数据重建 / 艺术家想象」。

### 科学准确性红线（审稿必查）
- 大小/距离未按真实比例渲染时，画面常驻「示意比例，非真实大小/距离」提示，并提供比例切换或对照。
- 自转演示标清自转轴、自转方向（自西向东，北极俯视逆时针）和时间加速倍率；讲公转/四季时地轴在公转中保持空间平行（倾角约 23.5°），不能只写「公转导致四季」。
- 月相靠太阳光照几何（明暗界线）产生，不画成「地球影子涂黑」，提供俯视轨道与地面所见双视图；日食/月食与月相区分。
- 行星轨道近圆、不默认排成直线；小行星带稀疏空旷；太阳是核聚变等离子体（非氧气助燃火球）；金星表面比水星热；黑洞不是吸尘器、太阳结局是白矮星；失重是「一起自由下落」而非无重力；光年是距离单位；宇宙膨胀不是向空房间炸开。
- 星座连线讲清透视投影，文化神话与科学事实分区；不宣传占星因果。
- 声波化必须注明「数据转换的声音，宇宙真空不能传声」。
- 凡涉及太阳/日食观测的内容，固定展示：**严禁裸眼、普通墨镜、烟熏玻璃或未装专业前置滤光膜的望远镜直视太阳**。

### 儿童安全、隐私、无障碍与防误触约束
- **纯本地进度**：只存 `localStorage`（带版本号 key、`try/catch` 降级、提供「清除我的记录」），不上传服务器、不接行为广告/录屏 SDK。
- **免登录、不建儿童账号、不收集敏感信息**：不收集真实姓名、生日、学校、精确 GPS（观测点用预设城市/纬度）、人脸或录音；不做公开评论墙与跨儿童排行榜。昵称只用预设星球代号。
- **无惩罚、无沉迷诱导**：答错不扣血、不清空连击、不限时、无羞耻音效；提供阶梯提示与「回实验找证据」按钮，可无限重试；不做每日签到断档惩罚。
- **无障碍与触控**：主操作按钮 ≥ 48×48px（关键 56px）；拖拽必须提供「点选 + 点击目标」替代与滑块 `－/＋` 步进按钮；`touch-action: none` 只加在画布交互区，不阻塞正文纵向滚动；正文手机 ≥ 16–18px、行高 ≥ 1.6。
- 音频/旁白默认不自动外放（浏览器策略与安静环境要求），静音状态也能靠文字+图形完整学习；声音不作为唯一通关线索；动画遵守 `prefers-reduced-motion`；脉冲/爆炸闪光严禁每秒超过 3 次。

### DeepSeek TTS 配音开发规范（以后做新课默认执行，不用用户再提醒）
开发任何新科普课或修改已有课文案时，必须在同一轮默认完成：「编写分龄旁白文本 → `--dry-run` 预检 → 运行配音脚本补齐音频 → 接入朗读按钮与字幕播放器 → 实测浏览器真实播放」。详见 `科普专栏开发大纲.md` 配音章节。

#### 1. 密钥与环境变量（硬红线）
- 真实 Key 只放项目根目录 `.env.local`。`.gitignore` 已忽略 `.env`、`.env.*`、`*.local`，仅提交 `.env.example` 占位模板；改动后提交前确认 `git status` 不包含 `.env*`（`.env.example` 除外）。
- 变量名优先读 **`TTS_API_KEY`**（本项目当前已配置的变量名），兼容 `DEEPSEEK_API_KEY`，或用脚本 `--key-env=变量名` 指定。**严禁加 `VITE_` 前缀**（会打包进公开前端 JS 泄露 key）。
- AI 与脚本**禁止打印、读取展示或复制 `.env.local` 的值**（只允许检查文件存在或变量名列表），禁止把 key 写进源码、URL、manifest、日志；脚本报错文本必须对 key 做脱敏。每次生成后检查 `dist/` 不含密钥变量名或 `api.deepseek.com`。
- 浏览器前端（运行时）**永不直接调用** `https://api.deepseek.com`，也不为此引入后端代理/OpenResty 反代改动；只播放构建时预生成好的静态 MP3。
- 若 `.env.local` 权限过宽（如 root 属主 755），只提醒用户以 root 执行 `chmod 600 .env.local`，不要强行改文件内容。

#### 2. DeepSeek TTS 接口事实（以官方文档 `https://api-docs.deepseek.com/zh-cn/guides/tts/` 为准）
- 官方端点是 `POST https://api.deepseek.com/v1/tools/tts`（**不是** OpenAI 风格 `/v1/audio/speech`，后者多为第三方中转）。
- 请求体：`{ text, voice_id, format: 'wav', filter_markdown: true }`；`text` 上限 10,000 计费字符。默认音色 **`stella`（女声海星，用户指定默认，无需每次询问挑音色）**，备选 `tide`（暗潮男声）。
- 返回 `audio/wav` 流（PCM16），**不返回 MP3、不返回逐字时间戳、不支持服务端语速调节、不支持断点续传**；音频若提前断流必须视为失败（校验 RIFF/WAVE 头与 PCM 时长合理性，先写 `.tmp` 再原子改名）。
- 计费：汉字算 2 计费字符，字母/数字/空格/标点算 1；刊例 ¥3/万计费字符（5 折期 ¥1.5）。并发上限 50，脚本默认并发 4（`TTS_CONCURRENCY` 限制 ≤10）。
- 压缩用 `devDependencies` 里的纯 JS `@breezystack/lamejs`（LGPL-3.0，只在本地脚本引用，绝不 import 进 `src/` 前端代码）编码 64kbps 单声道 MP3 并做 RMS 响度归一化；不依赖服务器系统 `ffmpeg`，不改 apt 系统包。

#### 3. 配音脚本与增量省钱规则
- 脚本：`scripts/generate-science-audio.mjs`（Node 26 原生 fetch + `process.loadEnvFile('.env.local')`，不装 dotenv）。当前管理第 1 课 `day-and-night`；新课时把旁白集合加入脚本对应的课程导出函数与输出目录（脚本按课程参数化时保持同一约定）。
- **必须先 `--dry-run` 预检**：确认段数、计费字符数和预计人民币费用再正式执行。脚本以 `narrationHash(text, voiceId)`（`src/data/scienceNarration.ts`）做增量缓存：**未改文案绝不重复扣费**，改一句只重合成一句。
- 预算闸：默认单次上限 30,000 计费字符（约 ¥9 刊例，`TTS_MAX_BILLING_CHARS` 或 `--max-chars` 可调），超过立即中止；禁止无上限循环重试付费请求。
- 错误处理：只对 `429 / 503 / 504` / 网络断流做指数退避重试（最多 4 次），`400`（空文本或 `Content Exists Risk` 审核）不重试。部分失败时成功片段照常写进清单，重跑只补失败/缺失片段；清理孤儿旧音频用 `--prune`。
- 产物位置：`public/science-audio/<lessonSlug>/<可读ID>-<hash>.mp3`；清单：`src/data/scienceAudioManifest.ts`（自动生成勿手改，含 `src`、`duration`、`textHash`、`voiceId`）。前端校验 `textHash` 与当前旁白一致才播放，文案改了没重新生成时提示「配音待更新」，**绝不播放旧文案音频**。

#### 4. 旁白文本与前端播放器规范
- **旁白文本与屏幕文本分离**：统一经过 `src/data/scienceNarration.ts` 的 `toSpokenText()` 转换（`23.5°`→`23.5度`、`40°N`→`北纬40度`、`15°/小时`→`15度每小时`，公式句子替换为口语解释）；有新数学符号/公式时在转换表补映射，绝不让 TTS 念符号乱码。
- 按「1–3 句一小段」拆 clip：播放器按段播放、按段高亮字幕，无需 API 时间戳即可精确对齐。每课默认配齐：`family`/`explore`/`researcher` 三模式的钩子、实验引导、知识卡正文，12+ 进阶补充段，术语解释，以及每道题「听题」题干。
- 前端统一复用 `src/components/science/narration/` 的 `NarrationProvider`（已在 `ScienceShell` 挂载并按路由 `key` 重挂载）、`<NarrationButton>`、`<NarrationGuideBar>` 与底部 `NarrationDock`：
  - **不要在页面根组件直接 `useNarration()`**（`timeupdate` 高频更新会带动整课重渲染）；需要订阅状态的小按钮用独立小组件调用 `useNarration()`，卡片高亮用 CSS `:has(.sci-narration-trigger.is-narrating)`。
  - 全站单一 `<audio>` 元素，必须由用户点击手势触发，**绝不自动外放**；切路由、切 `ageMode` 或 `advanced` 自动暂停；卸载时 `pause()`、移除 `src`、停系统语音。
  - 变速用 `audio.playbackRate` + `preservesPitch = true`（当前 0.9x / 1x / 1.15x 循环）；字幕框展示当前段完整文本并高亮当前卡。
  - 系统语音兜底（`src/utils/speechManager.ts`）只在用户主动点「用系统临时语音读这段」时调用：它是全站**唯一**允许调 `speechSynthesis.cancel()` 的模块，≤80 字分句规避 Chrome 长 utterance 自停，无中文语音引擎时提示直接读文字。

## 本机直接部署到生产网站（不走 GitHub Actions）
本机即运行 1Panel OpenResty 的服务器，站点 `https://twilightknight.space/` 的宿主机根目录为：
`/opt/1panel/apps/openresty/openresty/www/sites/twilightknight.space/index`

需要本地部署时，在项目根目录执行 `./scripts/deploy.sh`，**必须优先传入描述本次改动的提交信息作为第一个参数**：

```bash
./scripts/deploy.sh "feat: 简要描述本次改动"
```

- 不传参数时脚本会退化为通用时间戳提交信息（`deploy: YYYY-MM-DD HH:MM:SS`），AI 执行前应先根据当前代码改动总结语义化提交信息再传入，不要图省事省略。
- 脚本流程：`pnpm install --frozen-lockfile && pnpm run build` → `rsync -a --delete dist/` 到上述网站目录 → 若 `git status` 有改动则 `git add -A`、commit、`git pull --rebase --autostash` 并 push 到当前分支。
- **该脚本会直接改动线上网站文件并可能推送到 GitHub**，仅在用户明确要求部署时运行，不要把它当作普通构建测试随手执行。
- `scripts/deploy.sh` 已列入 `.git/info/exclude` 做本机忽略，属于服务器本地脚本，不要强制 `git add -f` 提交或推送到远端。

## Git 与现有 CI 注意
- 本地和远端默认分支均为 `master`；现有 `.github/workflows/deploy.yml` 监听的是 `main` 分支 push 及手动触发，推送到 `master` 不会触发该 Action。
- CI 已改用 Node 26 + pnpm 12.30.1（`actions/checkout@v7`、`pnpm/action-setup@v6`、`actions/setup-node@v7` + `pnpm-lock.yaml` 缓存），手动触发同样依赖 `pnpm-lock.yaml` 存在且与 `package.json` 同步。
