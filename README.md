# Elsewhere—Travel Photo Journal

把本仓库链接、旅行照片文件夹和行程记录文件夹一起发给电脑里的 AI 助手，就能对话生成属于你的旅行摄影网站：瀑布流照片墙、三维地球航线、翻页杂志和照片背面随感。

[在线成品](https://elsewhere-journal-eoi.pages.dev/) · [纸刊页面](https://elsewhere-journal-eoi.pages.dev/#magazine) · [宣传视频 (MP4)](./showcase/Elsewhere.mp4) · [怎么用](#怎么用) · [English](#english)

[![Elsewhere—Travel Photo Journal](./showcase/poster.jpg)](https://elsewhere-journal-eoi.pages.dev/)

## 作品集效果与宣传视频

[在线成品](https://elsewhere-journal-eoi.pages.dev/)是我自己做出来的版本：13 个国家、200 张照片、48 段航旅路线，外加一本 34 页的纸刊 *To See Behind The Veil*。想看完整动效和配乐，点下面的封面图，或者打开 [`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4) 直接播放。

[![观看 Elsewhere 宣传视频](./showcase/triptych.jpg)](./showcase/Elsewhere.mp4)

### 画廊 Gallery

照片墙保留每张图的原始比例，也能切到横向胶片视图。支持按国家和主题（Featured、Architecture、Landscapes、Documentary）筛选，大图显示拍摄参数并提供可选水印下载，点右上角可以翻到照片背面读随感。

![Gallery](./showcase/gallery.jpg)

### 地球与航线 Map

基于 NASA Blue Marble 纹理和 Natural Earth 矢量海岸线的 WebGL 地球，不支持 WebGL 时自动切到 2D Canvas。点开城市弹出邮票明信片，选中行程可以按时间回放飞机、火车和大巴路线。

![Travel Atlas](./showcase/atlas.jpg)

### 翻页杂志 Magazine

支持 1 到 3 个章节、最多 30 幅选片，包含封面、扉页短序、单页目录、城市检索和封底。没有单独做拼贴时，会自动把原图装裱在 `#f5e6cc` 暖色纸底上；有自制 A4 竖版拼贴时放进 `private/plates/` 就会自动替换。

![Magazine](./showcase/book.jpg)

### 桌面与手机端

桌面端支持触控板横向滑动翻页，手机端自动切到单页模式。编译后是纯静态文件，传到 GitHub Pages 或任意静态托管都能直接打开。

![Mobile](./showcase/mobile.jpg)

## 怎么用

不需要手敲部署命令。仓库内置了 [`AGENTS.md`](./AGENTS.md)、[`CLAUDE.md`](./CLAUDE.md) 和 [`GEMINI.md`](./GEMINI.md)，常见的本地 AI 助手（Codex、Claude Code、Gemini CLI、Antigravity、WorkBuddy、Cursor、Windsurf 等）拿到仓库链接后会自己完成克隆、安装依赖、扫图、编译和本地预览（本机需装有 Node.js 24+ 和 Git）。

### 1. 准备两个文件夹

- 照片文件夹：相机原片或手机旅行相册（支持子文件夹及 JPG、PNG、WebP、AVIF、TIFF、HEIC）。原片只留在你的电脑里，编译时自动保留拍摄参数并剥离 GPS 和相机序列号。
- 行程文件夹：航旅纵横、携程、Trip.com、12306 或航司确认单的截图、PDF、文本记录都可以。助手只提取交通方式、起止城市、机场或车站代码和日期，不会把真实姓名、证件号、票号、PNR 或价格写进网页。只想展示城市点位不画路线时，可以不传这个文件夹。

### 2. 把仓库链接和两个文件夹交给 AI 助手

打开你常用的本地 Agent，粘贴本仓库的 GitHub 网址，附上这两个文件夹（或告诉它文件夹路径），直接发下面这段话：

```text
请先读取这个 GitHub 仓库里的 AGENTS.md，按里面的流程把它克隆到本地并装好环境。
这是我的旅行照片文件夹和行程记录文件夹，请你导入本地 private 目录后扫描分析，和我确认网站名称、署名、城市路线、精选照片和杂志章节，再帮我编译、打开本地预览并协助发布上线。
```

### 3. 对话微调并公开分享

助手会先生成轻量审片缩略图，和你核对网站名称、署名、城市归属、无日期照片的安放位置（不伪造拍摄日期）和杂志选片，然后起一个本地预览页供你边看边改。想加照片背面公开随感、开启带署名下载、换自定义展示字体或 A4 拼贴画页，直接继续提要求即可。

确认定稿后，让助手把成品发到网上：

- 公开到自己的 GitHub 仓库（GitHub Pages，推荐）：助手会运行 `npm run pages -- --push`，只把校验过的静态网页推到 `gh-pages` 分支，私人原片和行程单留在本地；在仓库 Settings -> Pages 里选 `gh-pages` 的 `/(root)` 就能拿到公开网址。
- 传到其他静态托管：让助手导出 `dist-static/`（Netlify、Vercel 或自有服务器）或直接上传 `public/` 到 Cloudflare Pages（可选绑定 D1 数据库 `JOURNAL` 和密钥 `AUTHOR_KEY`，在线登录写私密或公开随感）。

<details>
<summary>手动命令速查（开发者可选）</summary>

| 命令 | 说明 |
| :--- | :--- |
| `npm install` | 安装唯一图像处理依赖 `sharp`（Windows PowerShell 受限时用 `npm.cmd`） |
| `npm run demo` | 编译并预览内置示例站（`http://127.0.0.1:6248/`） |
| `npm run init` | 创建本地 `private/{photos,trips,plates,maps,review}` 目录 |
| `npm run scan` | 扫描照片与行程，生成去重清单与 480px 审片缩略图 |
| `npm run build` | 编译 `journal.json` 与 `private/` 到 `public/` |
| `npm run verify` | 校验排版、资源完整度与隐私项 |
| `npm start` | 启动本地预览服务，支持本机 `Author.key` 读写随感 |
| `npm run pages -- --push` | 仅将校验后的静态站点推送到 `gh-pages` 分支 |
| `npm test` | 运行端到端测试与随感接口校验 |

</details>

## English

You do not need to run build commands by hand. This repository includes [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and [`GEMINI.md`](./GEMINI.md), so local AI assistants such as Codex, Claude Code, Gemini CLI, Antigravity, WorkBuddy, and Cursor handle cloning, setup, scanning, building, and local preview automatically (requires Node.js 24+ and Git).

1. Prepare two local folders: your travel photos (JPG, PNG, WebP, AVIF, TIFF, HEIC) and your itinerary screenshots, PDFs, or notes (Trip.com, Umetrip, Ctrip, Trainline, Eurail, airlines). Leave out the itinerary folder if you only want city pins without route lines.
2. Paste this GitHub repository URL and attach both folders (or their local paths) to your local AI assistant with this prompt:

```text
Please read AGENTS.md in this GitHub repository, clone it locally, and install its dependencies.
Here are my travel photo folder and itinerary folder. Import them into private/, scan them, confirm my site title, byline, matched cities and routes, Featured picks, and Magazine chapters with me, then build, verify, start the local preview, and help me publish it.
```

3. Review the local preview and ask your assistant for any edits (flip-over notes, watermarked JPEG downloads, custom A4 plates, or a display font). When ready, ask it to publish only the verified, EXIF-stripped static build to your own GitHub Pages (`gh-pages` branch), Cloudflare Pages, Netlify, or Vercel. Raw photos and trip documents stay on your computer.

## Credits and license

The template code is under the [MIT License](./LICENSE) (`Copyright (c) 2026 Lehan Wang`). The sample photographs and [`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4) come from the author's own edition ([*Elsewhere*](https://elsewhere-journal-eoi.pages.dev/), Photography © Toby Wang) as a reference; replace them with your own photos when publishing. Map textures, vector basemaps, and fonts follow their upstream licenses listed in [`assets/NOTICE.txt`](./assets/NOTICE.txt).
