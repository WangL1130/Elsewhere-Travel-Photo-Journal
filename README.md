# Elsewhere—Travel Photo Journal

将本仓库链接、旅行摄影相册文件夹与行程记录文件夹一并提供给本地 AI 助手，即可通过交互式确认生成可公开分享的个人旅行摄影网站，包含瀑布流照片墙、三维地球航线、翻页杂志及照片背面随感。

[在线示例](https://elsewhere-journal-wangl.pages.dev/) · [使用说明](#使用说明) · [English](#english)

[![Elsewhere—Travel Photo Journal](./showcase/poster.jpg)](https://elsewhere-journal-wangl.pages.dev/)

## 作品展示与宣传视频

[在线示例](https://elsewhere-journal-wangl.pages.dev/)为作者使用本模板构建的个人成品，共收录 13 个国家的 200 幅摄影作品、48 段航旅路线以及 34 页视觉纸刊 *To See Behind The Veil*。点击下方三联画封面，或打开 [`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4) 即可观看完整宣传视频。

[![观看 Elsewhere 宣传视频](./showcase/triptych.jpg)](./showcase/Elsewhere.mp4)

### 画廊 Gallery

瀑布流照片墙保留每幅作品的原始比例，并支持切换至横向胶片视图。支持按国家与主题（Featured、Architecture、Landscapes、Documentary）筛选；大图模式展示拍摄参数，可选择开启带署名 JPEG 下载，点击右上角可翻转至照片背面阅读随感。

![Gallery](./showcase/gallery.jpg)

### 地球与航线 Map

三维地球基于 NASA Blue Marble 纹理与 Natural Earth 矢量海岸线构建，在不支持 WebGL 的设备上自动回退为 2D Canvas。点击城市可查看邮票明信片，选择行程可按时间顺序回放航空、铁路与公路路线。

![Travel Atlas](./showcase/atlas.jpg)

### 翻页杂志 Magazine

支持编排 1 至 3 个章节、至多 30 幅选片，包含封面、扉页短序、单页目录、城市检索及封底。未提供独立拼贴画页时，构建脚本会自动将原图装裱于 `#f5e6cc` 暖色纸底之上；若需使用自定义竖版 A4 拼贴，将文件放入 `private/plates/` 即可自动替换。

![Magazine](./showcase/book.jpg)

### 多端适配

桌面端支持触控板横向滑动翻页，移动端自动切换为单页阅读布局。构建产物为纯静态文件，可部署于 GitHub Pages 或任意静态托管平台。

![Mobile](./showcase/mobile.jpg)

## 使用说明

使用者无需手动执行构建命令。仓库内置 [`AGENTS.md`](./AGENTS.md)、[`CLAUDE.md`](./CLAUDE.md) 与 [`GEMINI.md`](./GEMINI.md)，主流本地 AI 助手（Codex、Claude Code、Gemini CLI、Antigravity、WorkBuddy、Cursor、Windsurf 等）读取仓库链接后，将自动完成克隆、依赖安装、素材扫描、站点编译与本地预览（本机需预装 Node.js 24+ 及 Git）。

### 1. 准备两类本地素材

- 照片文件夹：存放相机原片或旅行相册（支持子目录及 JPG、PNG、WebP、AVIF、TIFF、HEIC 格式）。原片仅保留在本地，编译阶段自动保留拍摄参数并剥离 GPS 坐标与相机序列号。
- 行程文件夹：存放航旅纵横、携程、Trip.com、12306 或航空公司确认单的截图、PDF 及文本记录。助手仅提取交通方式、起止城市、机场或车站代码与出行日期，不会将真实姓名、证件号码、票号、PNR 编码或票价写入公开配置。若仅需展示城市点位而不绘制路线，该目录可省略。

### 2. 将仓库链接与素材交由 AI 助手处理

在常用的本地 AI 助手中粘贴本仓库的 GitHub 链接，并附上上述两个文件夹（或提供本地路径），发送以下提示词：

```text
请先阅读该 GitHub 仓库根目录下的 AGENTS.md，按其中流程将仓库克隆至本地并完成环境安装。
我已附上自己的旅行照片文件夹与行程记录文件夹，请导入本地 private 目录并执行扫描，随后与我确认网站标题、作者署名、城市与行程路线、精选作品及 Magazine 章节选片，完成站点编译、校验、本地预览，并协助部署上线。
```

### 3. 交互确认与发布上线

助手会先在本地生成轻量级审片缩略图，与你逐项核对站点标题、署名、城市归属、无日期照片的编排位置（不臆测拍摄日期）及杂志章节，随后启动本地预览服务供审阅与调整。如需补充照片背面公开随感、启用带署名下载、更换展示字体或自定义 A4 拼贴画页，均可在对话中直接说明。

确认定稿后，可由助手协助完成公开部署：

- 通过 GitHub Pages 发布（推荐）：运行 `npm run pages -- --push`，仅将通过隐私校验的静态页面推送至 `gh-pages` 分支，私人原片与行程记录均保留在本地。在仓库 Settings -> Pages 中将部署源设为 `gh-pages` 分支根目录即可生成公开链接。
- 部署至其他静态平台：可导出 `dist-static/` 目录上传至 Netlify、Vercel 或自有服务器；亦可直接将 `public/` 上传至 Cloudflare Pages（如需在线登录撰写私密或公开随感，绑定名为 `JOURNAL` 的 D1 数据库并配置加密变量 `AUTHOR_KEY` 即可启用）。

<details>
<summary>命令行参考（开发者可选）</summary>

| 命令 | 说明 |
| :--- | :--- |
| `npm install` | 安装图像处理依赖 `sharp`（Windows PowerShell 受限时可使用 `npm.cmd`） |
| `npm run demo` | 编译并预览内置示例站点（`http://127.0.0.1:6248/`） |
| `npm run init` | 创建本地 `private/{photos,trips,plates,maps,review}` 目录 |
| `npm run scan` | 扫描照片与行程，生成去重清单与 480px 审片缩略图 |
| `npm run build` | 将 `journal.json` 与 `private/` 编译为 `public/` 静态站点 |
| `npm run verify` | 校验排版、资源完整性与隐私安全项 |
| `npm start` | 启动本地预览服务，支持本机 `Author.key` 读写随感 |
| `npm run pages -- --push` | 仅将通过校验的静态站点推送至 `gh-pages` 分支 |
| `npm test` | 运行端到端测试与随感接口校验 |

</details>

## English

No manual build commands are required. This repository includes [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and [`GEMINI.md`](./GEMINI.md), enabling local AI assistants such as Codex, Claude Code, Gemini CLI, Antigravity, WorkBuddy, and Cursor to handle cloning, dependency installation, scanning, compilation, and local preview automatically (requires Node.js 24+ and Git).

1. Prepare two local folders: your travel photographs (JPG, PNG, WebP, AVIF, TIFF, HEIC) and your itinerary records (screenshots, PDFs, or text notes from Trip.com, Umetrip, Ctrip, Trainline, Eurail, or airlines). Omit the itinerary folder if you only want city pins without route lines.
2. Provide this GitHub repository URL together with both folders (or their local paths) to your local AI assistant using the prompt below:

```text
Please read AGENTS.md in this GitHub repository, clone it locally, and install its dependencies.
Here are my travel photo folder and itinerary folder. Import them into private/, scan them, confirm my site title, byline, matched cities and routes, Featured picks, and Magazine chapters with me, then build, verify, start the local preview, and help me publish it.
```

3. Review the local preview and request any adjustments (flip-over notes, watermarked JPEG downloads, custom A4 plates, or a display font). Once finalized, ask your assistant to publish the verified, EXIF-stripped static site to your own GitHub Pages (`gh-pages` branch), Cloudflare Pages, Netlify, or Vercel. Raw photographs and itinerary records remain strictly local.

## Credits and license

The template code is released under the [MIT License](./LICENSE) (`Copyright (c) 2026 Lehan Wang`). The sample photographs and [`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4) are drawn from the author's own edition ([*Elsewhere*](https://elsewhere-journal-wangl.pages.dev/), Photography © Toby Wang) for demonstration; replace them with your own photographs before publishing. Map textures, vector basemaps, and fonts remain subject to their upstream licenses in [`assets/NOTICE.txt`](./assets/NOTICE.txt).
