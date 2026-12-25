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

## 样式与工程说明

- 样式以 `src/styles/` 下的分层 CSS 与 `tokens.css` / `primitives.css` 设计变量为主；Tailwind CSS v4 采用 CSS-first 配置（`base.css` 中 `@import "tailwindcss" source(none)`）。
- 所有 Three.js 场景统一通过 `src/components/SceneCanvas.tsx` 挂载，内置 WebGL 探测、上下文丢失恢复、后台标签页暂停渲染、加载进度条与无 WebGL 静态预览兜底。
