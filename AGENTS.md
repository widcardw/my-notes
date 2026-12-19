# AGENTS.md — Notes（Starlight）维护说明

写给接手这个仓库的 AI。改内容管线、链接组织或做迁移前先读这一篇。
同级的 `../blog` 是参考实现；可发布的复盘文章在
`../blog/src/content/blog/posts/blog/obsidian-astro-relative-assets.md`。

## 一句话

`src/content/docs` 是 Obsidian vault，也是 Starlight 的内容根。
图片用 Markdown 相对链接 `![](./assets/x.png)`；内部笔记用 **相对当前 md 文件**的 wikilink，例如
`[[1-1_intro#定义]]`、`[[../Intel8086/c7-io#2.2. 查询传送方式]]`、`[[#定义]]`。

## 目录与约定

- 内容：`src/content/docs/**/*.md`（没有 mdx）。文件路径 → Starlight 路由（`index` 变目录首页）。
- 文章资源：`src/content/docs/<分类>/assets/`，与 markdown 同目录层级；跨目录共用也是相对路径。
  站点级资源才放 `public/`。`src/assets/` 里只剩模板遗留的 `houston.webp`（未使用）。
- 下划线开头的目录不参与构建：`!**/_*/**`（`_Excalidraw`、`_template`、`undergraduate/_论文` 等）。
- 下划线目录里还有 1 条 `![[_Excalidraw/plba/summary-subgraph.excalidraw]]` 的 Obsidian 嵌入，
  因为整个目录不参与构建，本次没有动它。
- Obsidian 设置（`.obsidian/`，部分被 gitignore）：`newLinkFormat: relative`、
  `useMarkdownLinks: true`、`attachmentFolderPath: ./assets`。
  新链接会是相对 md 的 Markdown 链接（图片）——和现有 580 条图片一致。
  注意 `.obsidian/*.json` 常被 Obsidian 自己改写（theme/plugin 列表等），提交时别顺手带上。

## 渲染链路

`astro.config.ts` 的 `markdown.processor` 是显式的 `unified(...)`（Astro 7 默认 Sätteri 不兼容 remark 生态）。

1. `remarkWikiLink`（`src/plugins/wiki/`，从 blog 拷贝）解析 `[[wikilink]]` / `![[embed]]` 成 mdast wikiLink。
   - `syntax.ts` 用本地字符码常量，不依赖 micromark-util-symbol；`remarkWikiLink.ts` 去掉了 toMarkdown 部分。
2. `remarkWikiResolve`（`src/plugins/wiki/remarkWikiResolve.ts`）把 wikiLink 换成标准 `link` 节点：
   - target 首选相对当前 md 解析，其次兼容旧的 vault-root 写法；
   - 文件 → 路由：对每段路径用 `github-slugger` 的 `slug()`（`Intel8086` → `intel8086`，
     和 Astro glob loader 的 `getContentEntryIdAndSlug` 一致）；
   - anchor：在目标文件里找标题（`GithubSlugger` 实例按顺序生成 id，和 Astro 的 heading id 一致），
     `#^block-id` 会映射到块上方的标题；旧链接里过期的编号 anchor（如 `#2 2 4 调度算法`）
     也通过“去掉标点/空格后比较”找到了当前标题文本；
   - alias 原样显示；无 alias 时显示 anchor 文本或文件名；
   - 找不到 target / anchor 时 `console.warn` 并保留原节点（构建日志里搜 `remarkWikiResolve`）。
3. `remarkMermaid`（`src/plugins/mermaid/remark.ts`）构建期用 `pele@1.13.0` 的 `render()` 把
   ```mermaid 代码块直接渲染成内联 SVG（`div.pele-diagram`）。
   - 颜色走 `src/styles/pele.css` 的 `--pele-*`（映射 Starlight 的 `--sl-color-*` 变量，明暗自动切换）；
   - 已从 astro.config 移除 `astro-mermaid` 集成，页面不再加载 mermaid.js。
   - `package.json` 里的 `astro-mermaid` / `mermaid` 依赖暂未删除（没被引用了）。
4. 其它 remark：`remarkMark`、`remarkCallouts`、`remarkAsciimath`、`remarkMath`、`remarkWavedrom`。

## 验证

- `pnpm build` → 136 页 + `scripts/prune-unused-assets.mjs`（删未引用 `_astro` 资源）。
- dist 链接检查：本地 `src`/`href` 全量 20366 条都通；其中 49 条 anchor 也都能在目标页找到 id。
- 浏览器：Playwright headless chromium（`~/Library/Caches/ms-playwright/...`）+ CDP，
  dev server `pnpm exec astro dev --host 127.0.0.1 --port 4323`。
  已看过 46 个 Pele 图（`afterclass/java/netty/04-netty` 等）在 light/dark 下的截图，颜色正常。
- 环境：`pnpm exec astro dev` 可后台跑；LaTeX 有 starlight 原有的警告（无关）。

## 本次迁移（2026-12-20）

- 用 `.workbuddy-ai/migrate-wikilinks.mjs` 把 10 个文件里的 51 条 wikilink 改成**相对当前 md** 的路径，
  同时把 19 条过期/旧编号的 anchor 修到当前标题文本；4 条 `#^block-id` 改成最近的标题文本；
  同页 `#anchor` 也会跟着改。0 warning。
- 原来的 `remarkWikiLink` 在 astro.config 里被注释掉，51 条链接在 HTML 里是纯文本；
  现在 49 条带 anchor 的链接还验证了目标 id 存在（另 2 条无 anchor）。
- 图片早在上一次（2026-10-18）迁移里就已经是相对 md 的 `![](./assets/...)`，580 条图片节点都能解析
  （另 2 条是 index.md 代码块里的示例，不是真实图片）；
  本次没有必要把它们改成 wikilink。
- Mermaid → Pele：42 个 ```mermaid 代码块 + 4 个引用块里的 mermaid 代码块（共 46 个）
  全部构建期渲染成功（之前 `astro-mermaid` 是客户端渲染）。
- 新增 `github-slugger@2.0.0`、`pele@1.13.0` devDependencies。
- `.workbuddy-ai/memory/` 下有本次记录；`.workbuddy-ai/migrate-wikilinks.mjs` 可复用（先 esbuild bundle）。
- 工作区里 `.obsidian/app.json`、`appearance.json`、`community-plugins.json`、`types.json` 有改动，
  是 Obsidian 自己写的本地设置（不是迁移脚本改的）；本次提交别带上。

## 给下一个工程（参考 ../blog 那篇复盘）

1. 先盘点：markdown 里真实的嵌入/链接（用 remark AST，别用正则会误伤代码块）、资源文件、重名、缺失；
2. 定约定：资源进 vault、相对当前 md；不要 `public/`、不要全库按文件名兜底；
3. 用脚本按 `node.position.offset` 从后往前改写；改完重新跑盘点；
4. Astro 侧补 wiki 解析 / 资源管线（blog 用 `remarkWikiMedia` + `import.meta.glob('?url')` 处理 mp4/gif）；
   这个 starlight 工程只有 png/svg 图片，所以没搬视频管线；
5. 构建 + dist 链接/anchor 检查 + headless 浏览器确认；
6. 经验写进 `.workbuddy-ai/memory/` 和本文件。
