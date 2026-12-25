# 项目栈说明（实际代码为准）

- 构建：Vite 8（Rolldown）+ TypeScript 6.0.x，Node >= 24（推荐 LTS 26），包管理器 pnpm 12（锁文件 `pnpm-lock.yaml`）。
- 核心库：React 19.3、React Router 8、Zustand 5、Three.js 0.188、@react-three/fiber 9、@react-three/drei 10。
- 样式：手写分层 CSS（`src/styles/`）+ Tailwind CSS v4（仅 preflight 与按需工具类，无 shadcn `components/ui` 目录）。
- 命令：`pnpm dev`（端口 3000）、`pnpm run build`、`pnpm run lint`。
