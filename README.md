# Nisconder

技术文章、个人项目、阅读与音乐记录。

- 线上站点：[nisconder.pages.dev](https://nisconder.pages.dev/)
- 源码仓库：[nisconder/nisconder.github.io](https://github.com/nisconder/nisconder.github.io)
- 管理入口：[站点后台](https://nisconder.pages.dev/admin/)

## 当前实现

本站已经从 Hexo + Butterfly 迁移为 Astro 静态站点。仓库中的 `themes/butterfly`、部分旧 `source` 页面与旧样式仅用于保留历史内容或兼容迁移，不是当前前端的运行主题。

当前技术栈：

- Astro 7 与 Astro Content Collections
- TypeScript、原生 CSS 与少量原生 JavaScript
- Markdown 文章，源文件位于 `source/_posts`
- Decap CMS 写作后台
- Waline 留言系统，服务端与数据库独立部署
- Cloudflare Pages 静态托管

## 站点功能

- 首页按时间倒序展示最近三篇独立文章的开头，往期文章以日期和标题列出。
- 文章页包含预计阅读时长、阅读进度、目录、上一篇与下一篇，以及独立文章留言。
- ICS 合集按标题显示章节号，导读和附录单独标注，合集总数包含两者。合集卡和文末翻页共用同一个章名，正文无需重复添加篇号和合集引文。
- 展开合集目录时会定位本篇。手机端的长文目录在正文上方展开并定位当前小节，按 Escape 可以收起并回到目录按钮。
- 窄屏首页把带交互图的文章入口放在摘要末尾。唱机缓冲或试听失败时，歌手一行暂时显示状态，恢复后还原。
- 文章索引按真实年份归档，并提供分类与主题入口；站内搜索覆盖标题、正文、分类、标签和项目。
- 项目页只展示 Nisconder 的原创公开项目，默认重点项目优先、同组按更新时间倒序；fork、归档项目与部署基础设施不进入项目目录。
- 音乐页提供完整歌单、曲目切换与移动端触控操作。
- 首页、文章、项目、音乐和关于页面均可留言；移动端留言区按需展开并延迟加载。
- `/admin/` 是统一管理门户，可进入文章管理与 Waline 留言管理。
- 首页页头的海景使用 SVG 和 CSS，可在右下角暂停，并跟随系统减少动态效果的设置。合集独立成组。宽屏右栏顶部是唱片架，与第一篇文章并排，下面依次是系列目录、开源项目和站内搜索。窄屏在导航下方显示紧凑的唱机和歌单入口，紧接着是文章。三维曲面和湖畔时钟放在关于页的动效说明中。
- 搜索页内嵌小型标题、摘要和标签索引，输入即可匹配；正文索引按需加载并复用。歌单与留言等第三方资源继续按需加载。

## 页面切换与动效

站内保留 Astro ClientRouter 的脚本生命周期、取消与历史导航；关闭根节点与页头的导航快照并跳过切页动画。深浅主题切换保留短淡入淡出；系统开启“减少动态效果”时关闭主题动画。导航等待超过 150ms 才显示轻量提示，页面保持可交互。

页面样式和小于 16 KiB 的独立交互脚本随 HTML 内联，让搜索输入不再等待独立样式和业务脚本请求。图片等资源维持默认内联阈值。首页下半部分和搜索结果使用 `content-visibility` 推迟屏幕外布局和绘制；正文保留准确几何信息以支持目录与阅读进度。段落使用浏览器普通换行，避免全页逐段进行精细换行计算。中文优先使用系统自带字体，手机标题与正文复用同一字体族，减少逐字字体回退及首次字体初始化；不下载网络字体。

页面交互首次进入及 Astro 切页后初始化，切页前清理旧监听。浏览器原生导航兜底支持 BFCache，返回保留控件和表单状态；`pageshow` 重新同步主题，音乐离页暂停且返回不自动播放。阅读进度绑定时不读取任何几何信息或 `document.fonts.ready`，等待首次布局后的 ResizeObserver 回调再统一测量；手机仅视口高度变化时不重新测量全部标题，目录展开时刷新正文位置。评论控制器由构建压缩，第三方资源继续在桌面接近视口或手机展开时加载，预渲染隐藏文档不启动评论服务。

### 搜索加载与缓存

搜索页内嵌公开标题、摘要、分类和标签，首次结果不依赖正文索引下载。只有含关键词的查询才请求 `/search-data/<内容哈希>.json`；分类与类型浏览不会下载正文。同一文档共享请求与归一化结果，新文档复用 HTTP 缓存，BFCache 返回保留内存结果；失败后可重试。正文结果返回前后若匹配列表未改变，不重复创建结果 DOM。输入使用逐帧合并，中文输入法组词期间不更新查询；切换关键词或清空后，旧请求不能覆盖当前界面。

哈希由完整索引内容生成，该路径可长期缓存；内容变化会生成新路径。`/search-index.json` 保留兼容的全文数组格式。两份索引均排除草稿。站点图标由 Astro 生成 32px PNG，页头头像生成 WebP，原图用于分享元数据并保留后台兼容。

`scripts/qa-search.mjs` 检查实际浏览器的全文、IME、分类、慢请求竞争、失败重试及历史导航；`scripts/qa-native-navigation.mjs` 通过显式原生导航验证真实 BFCache、滚动与主题恢复、跨文档 HTTP 缓存、音乐暂停和留言控件。`scripts/qa-search-performance.mjs` 在固定网络/CPU模拟条件下记录首页、文章、搜索首屏与页面切换。报告输出在 `.deploy-search-performance/`，比较时使用相同服务器压缩与模拟设置，不把输入到动画帧的采样当作 INP 分数。BFCache 测试需禁用 Playwright 默认的 `--disable-back-forward-cache` 参数；HTTP 缓存检查不能使用会禁用缓存的请求拦截。

## 前台组件与验收

- `HomeMasthead.astro` 展示原头像、站名与简介，`Coastline.astro` 绘制海岸线。`SurfaceViewer.astro` 用 Canvas 绘制 `src/lib/surfaces.ts` 生成的三叶结、莫比乌斯带和径向波。拖动或按方向键旋转，按 Home 复位。图形离开视口或标签页隐藏时暂停绘制。系统开启减少动态效果时默认静止。
- 关于页的交互实验 `LakesideDemo.astro` 保留湖畔时钟、蓝图、手写站名和邮戳。栏目标题与正文标题复用 `SectionMasthead.astro`。
- 页头、页脚与关于页通过 `Avatar.astro` 共用原头像。更换头像时更新 `source/img/nisconder-avatar.png`。栏目和项目图标分别在 `SectionIcon.astro` 和 `ProjectIcon.astro` 内，标题与标签的字重统一由 `src/styles/global.css` 控制。
- 首页由 `JournalEntry.astro` 显示正文首段，缺少可用段落时采用摘要。首页只显示作者指定的封面。归档由 `PostRow.astro` 展示文章摘要，归档与详情页的封面由 `PostCover.astro` 依次读取 `cover`、`image`、`src/assets/diagrams/<文章 ID>.svg` 和 `src/assets/covers/<文章 ID>.svg`。没有封面时文本自动占满整行。桌面阅读页将封面放在目录上方，细线上的游标指示阅读进度。
- `PostFigure.astro` 以稳定的文章 ID 关联交互图，缓存图同时出现在首页和对应正文，搜索回调与 UTF-8 文件名示例只出现在各自正文。缓存图来自 C11 示例的输出 `src/data/cache-tile.txt`，初始图表随页面生成，禁用 JavaScript 仍可阅读。`/cache-tile.c` 从正文中的 C 代码块提取。Unicode 文章用 `<!-- unicode:offsets -->`、`<!-- unicode:inspector -->`、`<!-- unicode:budget -->` 将各幅图放在相应段落。`/unicode-offsets.py` 按正文顺序拼接 Python 示例，字素分段依赖 `regex` 包。修改模拟器后，用 GCC 编译并以程序的标准输出更新数据文件，`src/lib/cache-model.mjs` 为测试提供独立对照。构建过程不执行文章中的代码。正文包含独立的推导与复现代码，RSS 无需脚本。
- 首页项目区最多展示三个有手写介绍的项目。`src/data/software.ts` 中的 `spotlight` 指定优先顺序和简短说明，其余项目按项目页原有顺序补位。语言和星标数来自仓库同步数据。

构建后运行 `node --test scripts/tests/*.test.mjs`。本地生产预览启动后，可以用已有的 Playwright 和 Chrome 检查日夜两种主题、窄屏布局、曲面交互、湖畔时钟、搜索、筛选、唱机入口和文章目录。将下方的依赖路径换成安装了 Playwright 的 node_modules 目录。

```bash
node scripts/qa-public-ui.mjs --modules /path/to/node_modules --url http://127.0.0.1:4321/
```

## 原创项目目录

项目页从 GitHub 自动同步 `nisconder` 的公开仓库，排除 fork、归档仓库、个人资料仓库 `nisconder` 和博客基础设施 `my-waline`、`netlify-cms-github-oauth-provider`。新建公开仓库在下次同步成功后自动进入清单；删除、转为私有或归档的仓库会在成功获取全部分页后移出。

以下项目保留已有中文介绍和展示设置：

- [npm-safe](https://github.com/nisconder/npm-safe)
- [npm-safe for DSH](https://github.com/nisconder/npm-safe-forDSH)
- [Paste X-Ray](https://github.com/nisconder/paste-xray)
- [Nisconder Blog](https://github.com/nisconder/nisconder.github.io)
- [Git Auto Updater](https://github.com/nisconder/git-auto-updater)
- [JCLI Toolkit](https://github.com/nisconder/jcli-toolkit)
- [生存竞速 / ai-draw-guess](https://github.com/nisconder/ai-draw-guess)
- [Pack Receipt](https://github.com/nisconder/pack-receipt)
- [Portdoc](https://github.com/nisconder/portdoc)
- [RoboMaster EP · Team 06](https://github.com/nisconder/team06-robomaster-ep)
- [8086 Step Lab](https://github.com/nisconder/8086-step-lab)

`src/data/software.ts` 保留名称、中文简介、分类、维护状态、标签、重点项目与外链等编辑覆盖；`src/data/github-repositories.json` 保存 GitHub 快照。stars、主要语言和代码更新时间以快照为准。新仓库默认采用 GitHub 名称和主题标签，先归入“开发工具 / 实验中”。简介只使用去除首尾空白后的手写中文，缺少简介时显示“这个项目的介绍还在整理，可以先到仓库里看看。”，不直接复制 GitHub description；原 description 仍保留在快照中作为编辑资料。新仓库锚点使用 GitHub 仓库 ID，补充文案时也保持已发布的锚点。

项目介绍从具体场景和用途写起，避免照译功能清单或虚构创作经历。“在线体验”只指向已核实可直接使用的网页；npm 包、版本下载与安装说明使用对应按钮文字。当前可直接打开 8086 Step Lab、Paste X-Ray、Pack Receipt 和本站，不填入推测或未部署的 Pages 地址。

代码更新时间使用 GitHub `pushed_at`，空仓库没有推送时间时使用创建时间。博客仓库自身使用最新一条非本同步机器人的提交时间，避免每次写入快照又改变自身更新时间、反复触发构建。排序仍为重点优先，同组按代码更新时间倒序；也可切换到最近更新或名称排序。

### 自动同步与失败处理

`.github/workflows/sync-github-projects.yml` 每小时第 17、47 分钟尝试运行，并支持 Actions 页面 **Sync GitHub projects → Run workflow** 手动触发。博客变更推送 `main` 时也会刷新，只有纯快照更新被排除，避免同步提交再次触发自己。GitHub 定时调度可能延迟，因此前台只标注“定期更新”。工作流使用仓库自带的 `GITHUB_TOKEN`，需要 `contents: write` 权限，不需要新增 npm 依赖或把令牌写入文件。

脚本分页获取完整仓库清单并验证数据，所有请求成功后原子替换快照；限流、超时、非预期响应和后续分页失败都会保留原文件并将任务标记为失败。只有真实项目数据变化才更新快照和 `syncedAt`；没有变化时不创建提交。初始 `syncedAt: null` 表示尚未成功同步，此时页面继续显示原有手工目录并标明等待首次同步，不会把旧数字冒充实时数据。如果 GitHub 首次请求就返回空数组，脚本会保留原快照，首次同步时也会保留手工目录。若仓库列表非空，但所有仓库都被筛选规则排除，项目清单会正常清空。

工作流只提交快照文件到 `main`，由现有 Cloudflare Pages Git 集成部署。快照路径不在工作流的 push 触发条件中；提交不加跳过 CI 的标记，以免阻止 Pages 构建。并发同步串行执行，遇到用户同时更新主分支时不强制推送，等待下次运行。首次上线需检查 Actions 成功状态、快照提交和对应 Pages 部署，确认线上“数据更新于”已出现。

本地可在进程环境中提供 `GITHUB_TOKEN` 后运行 `npm run sync:projects`；不设置令牌也能读取公开数据，但可能更快遇到 GitHub 限流。`node --test scripts/tests/software-sync.test.mjs` 验证分页、过滤、合并、错误保留、原子写入和防止自动提交循环。正常开发和构建只读取已保存快照，不发起网络同步。

GitHub 定时任务可能因平台负载延后；公开仓库 60 天没有活动时，定时任务可能自动停用，需在 Actions 中重新启用。参考：[公开仓库 API 与分页](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user)、[定时任务规则](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)、[GITHUB_TOKEN 触发规则](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)、[Cloudflare GitHub 部署](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/)。

## 本地开发

使用 Node.js 24，与 Cloudflare Pages 的 `NODE_VERSION=24` 和仓库 `.node-version` 保持一致。

安装锁定版本的依赖：

```bash
npm ci
```

启动开发服务器：

```bash
npm run dev
```

默认预览地址为 `http://127.0.0.1:4321/`。本地开发服务器已经处理 `/admin`、`/admin/content` 和 `/admin/comments` 的目录入口，不需要手动补 `index.html`。

生成生产静态文件：

```bash
npm run build
```

构建结果位于 `dist/`。本地检查生产构建：

```bash
npm run preview
```

`dev` 与 `build` 运行前会自动执行 `scripts/prepare-static.mjs`，把后台和媒体资源复制到 `static/`。因此后台源文件应修改 `source/admin/`，不要直接编辑生成的 `static/admin/`。

## 内容与排序规则

文章源文件位于 `source/_posts/`，由 `src/content.config.ts` 载入。公开文章会排除 `draft: true`，其余文章按 `date` 从新到旧排序；日期相同时以文件 ID 作为稳定的次级排序依据。

首页使用以下规则：

1. 最近三篇独立文章显示正文首段、标签和阅读入口，第四、五篇以日期和标题列出。
2. 置顶权重最高的文章在原位置标注“置顶”。如果它在前五篇之外，就在往期列表末尾追加一次。
3. 完整的时间归档放在文章索引页。

文章文件名同时作为稳定内容 ID 和公开 URL 的一部分。不要重命名已经发布的文章，否则原链接会改变。

文章索引页会从公开内容自动生成分类、主题和年份导航，不需要手工维护。预计阅读时长根据正文中的中日韩字符与拉丁词数计算，仅作为快速判断篇幅的提示。

### 文章合集与手动排序

合集入口为 `/series/`，每个合集有独立卡片和目录页，例如 `/series/ics-8086/`。首页和文章索引也提供合集入口；合集文章的前后篇导航遵循目录顺序。

加入已公开合集的章节不再重复出现在首页最新/置顶文章、普通归档、最新文章推荐或独立文章的前后篇中。章节通过合集统一浏览，原有地址、全文搜索和 RSS 保持可用。移出合集或将合集转为草稿后，公开章节会自动回到普通文章列表。

首页文章总数、文章页“全部”及分类／主题统计包含所有已发布文章，包括合集章节；同一篇文章加入多个合集也只计一次，草稿不计入。年份归档数量对应当前展示的独立文章。

在写作后台通过“文章 / 合集”进入合集，新建或打开一个合集。在“阅读顺序”中直接拖动文章卡片调整顺序，手机长按卡片后拖动；靠近屏幕边缘会自动滚动。也可以用卡片上的 ↑ / ↓ 按钮，或选中卡片后按 Alt + ↑ / ↓；拖动时按 Esc 取消。卡片显示文章标题、摘要与序号，通过“添加文章”搜索已发布文章；移除卡片仅移出合集，不删除正文。点击顶部“发布”，等待站点构建后目录与前后篇导航一起更新。后台入口：`/admin/content/#/collections/series`。

新建合集、调整阅读顺序和保存修改均需要通过现有 GitHub OAuth 登录，并拥有 `nisconder/nisconder.github.io` 仓库写入权限。公开合集页面只提供阅读入口，不提供排序或保存操作；访客不能修改站点的合集顺序。权限由 GitHub 后端检查，不依赖隐藏按钮或浏览器本地存储。

本地 UI 验证可运行 `node scripts/preview-admin.mjs`，再打开 `http://127.0.0.1:4341/admin/content/#/collections/series`。此服务只监听本机地址，将本地文章和合集复制到浏览器内存测试仓库；排序和保存只影响当前标签页，刷新即还原，不写本地文章或 GitHub。测试后关闭预览进程。生产后台始终使用 GitHub 后端，此脚本不参与构建输出。

也可以直接编辑 `source/_series/<合集名称>.md`。`chapters` 中的排列顺序就是阅读顺序，`post` 填写文章文件名（不含 `.md`）：

```yaml
---
title: ICS 8086 系列笔记
description: 从基础概念到实验实践，按章节阅读。
slug: ics-8086
draft: false
chapters:
  - post: 第一篇文章的文件名
  - post: 第二篇文章的文件名
---
```

合集文件名只使用小写字母、数字与短横线。`slug` 用于后台新建文件，已有合集的公开地址始终由文件名决定；发布后保持文件名和 `slug` 不变。调整顺序只需移动 `chapters` 中的条目，不需要修改发布日期，也不会影响首页、时间归档或 RSS 的文章排序。

同一篇文章可加入多个合集，但不能在同一合集重复添加。构建会指出重复或不存在的文章引用。`draft: true` 的合集不会公开；草稿文章会从公开目录中暂时隐藏，仍保留其在源文件中的顺序。没有公开文章的合集不会显示。删除文章前，应先从引用它的合集中移除。

### 合集独立 RSS 与专用构建

每个公开且非空的合集自动生成 `/series/<合集文件名>/rss.xml`，例如 [ICS 8086 合集 RSS](https://nisconder.pages.dev/series/ics-8086/rss.xml)。合集页提供“订阅本合集 RSS”入口，阅读器自动发现的也是该合集订阅；首页和普通索引页仍指向全站 RSS。

合集 RSS 只包含该合集已发布章节的全文，输出顺序严格遵循 `chapters`。文章的原始发布日期、GUID 和链接保持一致，因此移动章节或加入多个合集不会创建新的文章身份。部分阅读器会自行按日期排序；需要严格按章节阅读时使用合集目录。全站 `/rss.xml` 继续收录所有公开文章并按发布日期倒序排列。

单独构建合集 RSS：

```bash
npm run build:series
```

`scripts/build-series.mjs` 复用 Astro 的内容同步、校验和 Markdown 渲染，只预渲染合集 RSS 路径，输出至 `dist-series/`，使用独立缓存，不改写整站 `dist/`。隐藏、空或仅包含草稿文章的合集不会输出订阅源，再次构建会清除已移除合集的旧产物。这个命令仍会执行 Astro 的共享编译准备，不是按文件变更的增量构建。

生产部署继续使用 `npm run build`：完整站点会自动包含全部合集 RSS、订阅入口及响应头规则。`dist-series/` 是合集订阅源的独立产物目录，不作为完整站点部署目录。

## 写作后台

统一入口：

- `/admin/`：管理门户
- `/admin/content/`：Decap CMS 文章与媒体管理
- `/admin/content/#/collections/posts/new`：直接新建文章
- `/admin/comments/`：Waline 留言管理

Decap CMS 使用 GitHub OAuth，并直接向 `nisconder/nisconder.github.io` 的 `main` 分支提交内容。只有拥有仓库写入权限的 GitHub 账户可以发布。

### GitHub 登录与授权服务

授权服务固定使用 `https://netlify-cms-github-oauth-provider-khaki.vercel.app`。`source/admin/config.yml` 的 `backend.base_url` 必须使用这个生产域名，不要使用带部署哈希的 Vercel URL；旧部署不会因为生产环境变量更新而自动改变。

以下三处需要保持一致：

- 博客 `backend.base_url`：`https://netlify-cms-github-oauth-provider-khaki.vercel.app`
- Vercel 授权项目的 `REDIRECT_URL`：`https://netlify-cms-github-oauth-provider-khaki.vercel.app/callback`
- 对应 GitHub OAuth App 的 **Authorization callback URL**：同一个 `/callback` 地址。用 `OAUTH_CLIENT_ID` 对照应用的 Client ID，避免误改其他应用。

Vercel 授权项目的 `ORIGINS` 至少要允许 `nisconder.pages.dev`。保留新旧博客时填写 `nisconder.pages.dev,nisconder-blog.netlify.app`，不要加协议、路径、空格或全域通配符。Secret 类型的变量不会回显旧值，空白编辑框不表示原值为空；覆盖前应确认此授权项目服务哪些网站。

修改授权项目的环境变量后，重新部署该项目，让生产域名指向新部署；修改博客 `config.yml` 则需推送博客并等待 Pages 更新。两者不是同一次部署。GitHub 回调地址修改后，关闭旧登录弹窗，从刷新后的写作后台重新发起登录。

若弹窗停在空白回调页，控制台出现 `Invalid origin: https://nisconder.pages.dev`，检查实际回调部署里的 `ORIGINS`；若回调地址仍带旧部署哈希，先核对以上三处。不要通过关闭来源校验解决登录问题。

新文章文件名由 `source/admin/config.yml` 按以下规则生成：

```text
YYYY-MM-DD-blogHHMMSS.md
```

例如：

```text
2026-08-26-blog230400.md
```

日期字段固定为 `YYYY-MM-DD HH:mm:ss`，并使用作者所在时区的墙上时间，避免排序与旧文章永久链接发生偏移。写作时至少填写标题、摘要、日期、分类和正文；标签、草稿与首页置顶为可选项。

编辑器样式由 `source/admin/admin-ui.js` 为控件添加明确标记，再由 `admin-theme.css` 应用；修改时同时递增 `content/index.html` 的资源版本。正文工具栏只识别 `ToolbarContainer`，不能把包含 `Toolbar` 的所有下拉容器都当作工具栏；日期快捷按钮按 `data-testid` 识别，不依赖可见文字与 `aria-label` 完全相同。字段与网格槽可能是同一个元素，重置样式不能清掉槽的间距。

置顶不会改变日期顺序。首页文章由 `src/lib/home-articles.mjs` 选取，先排除已归入公开合集的章节。

## Waline 留言

前端使用 Waline 3.7.1。服务端独立部署在 Vercel，数据存储在外部 PostgreSQL 数据库，不进入本仓库。

Waline 管理后台位于 `my-waline-pink.vercel.app`，评论前台位于 `nisconder.pages.dev`，浏览器不会直接共享两个域名的本地登录状态。管理员先登录 `/admin/comments/` 后，仍需在前台评论区点击一次“登录”，由 Waline 弹窗安全回传会话。同一浏览器中，后台勾选“记住我”且会话有效时，弹窗可复用已有登录；否则需在弹窗内登录一次。Netlify 旧域名的前台会话也不会自动迁移到 Pages。

这是 Waline 自带的弹窗会话交换流程，不要手动复制令牌，也不要关闭跨域来源校验。GitHub 写作后台的登录与 Waline 账户仍然独立。

**弹窗进入管理页不等于前台登录成功。** 必须等前台评论区出现已登录账户，才能确认回传完成。评论区增加了不接管认证的状态提示，区分等待、回传缺失和实际连接成功；观察过程不保存、输出或转交令牌。不要用重复刷新登录弹窗来代替检查。

2026-09-09 检查时，生产站点与 Waline 登录页没有 COOP/COEP 阻断头，新域名请求评论 API 也未被拒绝，不能把这次问题直接归因于跨域白名单。Waline 后台 `@waline/admin@0.34.2` 恢复临时会话时存在 `TOKEN`/`token` 存储键大小写不一致的条件性缺陷；是否命中必须核对实际回传，不能仅凭登录成功截图下结论。后台服务独立部署，在本仓库改前端提示并不等于已经修复后台认证。

- 公开留言由各页面末尾的留言区加载。
- `/admin/comments/` 会转到 Waline 管理界面。
- 管理员在 Waline 后台审核、编辑、置顶或删除留言。
- Waline 服务地址维护在 `src/components/Comments.astro` 与后台跳转页中；更换后端时需要同步修改两处。

## 目录结构

```text
src/
  components/        通用页头、页脚、留言、文章行与音乐组件
  data/              项目和歌单数据
  layouts/           页面基础布局
  lib/               文章读取、排序与 URL 工具
  pages/             首页、文章、项目、音乐、搜索、关于与数据端点
  styles/            全站样式与响应式规则
source/
  _posts/            Markdown 文章源文件
  admin/             管理门户、Decap CMS 与留言管理入口
  img/               站点图片
static/               静态资源与构建前复制产物
scripts/              构建前资源准备脚本
static/_headers       Cloudflare Pages 安全头与缓存配置
static/_redirects     Cloudflare Pages 历史页面跳转规则
netlify.toml          保留给旧 Netlify 站点的兼容配置
```

## 部署

Cloudflare Pages 连接 `nisconder/nisconder.github.io`，生产分支为 `main`，框架预设为 Astro，构建命令为 `npm run build`，输出目录为 `dist`，根目录留空。环境变量设置 `NODE_VERSION=24`。

推送到 `main` 后自动构建部署。Pages 的目录索引处理 `/admin/` 等后台入口，`static/_redirects` 处理历史页面跳转；`static/_headers` 为 `/_astro/*` 设置长期不可变缓存，并为后台禁用缓存及搜索引擎索引。不要给 `/admin/` 添加指向自身的重定向。

站点的规范地址由 `astro.config.mjs` 的 `site` 决定。再次换域名时还需要同步 `static/robots.txt` 和 `source/admin/config.yml` 中的展示地址。OAuth 和 Waline 后端保持独立部署，新域名下的管理员登录仍需单独验证；如后端限制来源域名，应更新其白名单，而不是盲目替换 OAuth 回调。

`npm run lint` 离线检查 robots 的 Sitemap 和 Decap 的 `site_url`、`display_url`，也随 `npm run build` 在复制静态资源前执行。检查只比较公开站点地址，允许独立的认证服务和历史 RSS GUID。

RSS 正文从 Markdown 渲染结果生成，不包含网页目录或阅读进度控件。`src/lib/feed-identity.ts` 保留迁移前两篇文章的原 GUID，仅文章链接切到新域名；新文章使用不依赖域名的标识。请勿为了清除旧域名文字而改写历史 GUID。

订阅地址为 `https://nisconder.pages.dev/rss.xml`，包含所有已发布文章的全文（包括合集章节），排除草稿，按发布日期倒序排列；合集排序和文章置顶不会改变 RSS 顺序。页面提供完整的订阅自动发现地址，Pages 为 RSS 返回 `application/rss+xml` 并要求缓存重新验证。正文链接与图片地址以文章地址为基准补全，查询参数中的 HTML 转义只处理一次。

`netlify.toml` 暂时保留，旧 Netlify 入口与先前创建的 Pages 项目未自动删除或停用。确认新站后，应在各平台关闭不再使用项目的自动部署，避免重复构建。旧 RSS 地址和旧站跳转仍需在原托管平台可部署时另行处理。

### 导航加载

导航预取仅允许本站搜索、文章索引、合集和日期文章页面。首页最新文章进入视口后，在浏览器空闲时预取一次；标记入口在悬停、聚焦或触摸时按需预取。省流量、2G、后台或预渲染状态不启动预取。

HTML 缓存最多 3 项、有效期 60 秒，合并同一地址的在途请求，并通过 Astro 的 `astro:before-preparation` loader 消费一次，避免点击后重复下载。只接收同源、无重定向、200 状态且支持 Astro 导航的 HTML；失败、过期或不适用时退回默认加载器。取消导航会中止相应请求。后台与外部链接不参与缓存。

音乐页的 APlayer 样式和脚本由播放器异步加载，不让外部 CDN 等待阻塞整页切换。播放器独立显示加载/失败状态，版本保持 1.10.1。

回归检查：先运行 `npm run build`，再运行 `node --test scripts/tests/*.test.mjs`；部分回归会检查实际构建产物。浏览器性能对比另用上述固定条件脚本，区分本地执行时间与线上网络延迟。
