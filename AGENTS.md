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
