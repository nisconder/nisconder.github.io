# 博客维护

- 按 README 的「当前实现」修改 Astro 前端（`src/`）。文章和合集分别在 `source/_posts/`、`source/_series/`，保持已有文件 ID、合集阅读顺序与历史 RSS GUID。草稿不得进入公开索引和订阅。
- 后台、图片源文件放在 `source/admin/`、`source/img/`、`source/images/`。构建会复制它们，避免编辑对应的 `static/` 副本或 `dist/`。项目文案改 `src/data/software.ts`，同步快照由工作流维护。
- 域名迁移遵循 README「部署」，保留独立的 OAuth 与 Waline 服务地址。使用 Node 24 和 npm。先运行 `npm run lint`，完整回归按顺序运行 `npm run build` 和 `node --test scripts/tests/*.test.mjs`，部分测试读取构建产物。
