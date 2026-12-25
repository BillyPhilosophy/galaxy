# AGENTS.md

## 项目与构建
- React 19 + TypeScript + Vite 7，构建命令 `npm run build`（要求 Node >= 20.19，本机已装 Node 24）。
- 包管理使用 npm（仓库含 `package-lock.json`，干净安装用 `npm ci`）。

## 本机直接部署到生产网站（不走 GitHub Actions）
本机即运行 1Panel OpenResty 的服务器，站点 `https://twilightknight.space/` 的宿主机根目录为：
`/opt/1panel/apps/openresty/openresty/www/sites/twilightknight.space/index`

需要本地部署时，在项目根目录执行 `./scripts/deploy.sh`，**必须优先传入描述本次改动的提交信息作为第一个参数**：

```bash
./scripts/deploy.sh "feat: 简要描述本次改动"
```

- 不传参数时脚本会退化为通用时间戳提交信息（`deploy: YYYY-MM-DD HH:MM:SS`），AI 执行前应先根据当前代码改动总结语义化提交信息再传入，不要图省事省略。
- 脚本流程：`npm ci && npm run build` → `rsync -a --delete dist/` 到上述网站目录 → 若 `git status` 有改动则 `git add -A`、commit、`git pull --rebase --autostash` 并 push 到当前分支。
- **该脚本会直接改动线上网站文件并可能推送到 GitHub**，仅在用户明确要求部署时运行，不要把它当作普通构建测试随手执行。
- `scripts/deploy.sh` 已列入 `.git/info/exclude` 做本机忽略，属于服务器本地脚本，不要强制 `git add -f` 提交或推送到远端。

## Git 与现有 CI 注意
- 本地和远端默认分支均为 `master`；现有 `.github/workflows/deploy.yml` 监听的是 `main` 分支 push 及手动触发，推送到 `master` 不会触发该 Action。
