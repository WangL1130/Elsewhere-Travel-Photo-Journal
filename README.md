# Elsewhere—Travel Photo Journal

把旅行相册和行程记录交给电脑里的 AI 助手，整理成一个可以公开分享的摄影网站：照片墙、三维地球航线、翻页杂志和照片背面随感。

[在线成品](https://elsewhere-journal-eoi.pages.dev/) · [纸刊页面](https://elsewhere-journal-eoi.pages.dev/#magazine) · [宣传视频 (MP4)](./showcase/Elsewhere.mp4) · [中文说明](#中文说明) · [English](#english)

[![Elsewhere—Travel Photo Journal](./showcase/poster.jpg)](https://elsewhere-journal-eoi.pages.dev/)

## 作品集效果与宣传视频

[在线网站](https://elsewhere-journal-eoi.pages.dev/)放了我自己的成品：13 个国家、200 张照片、48 段航旅路线，外加一本 34 页的视觉纸刊 *To See Behind The Veil*。想看完整动效和配乐，可以直接点开下面的视频封面，或打开 [`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4) 在 GitHub 播放。

[![观看 Elsewhere 宣传视频](./showcase/triptych.jpg)](./showcase/Elsewhere.mp4)

### 画廊 Gallery

瀑布流照片墙保留每张图的原始比例，也能切到横向胶片浏览。支持按国家和主题（Featured、Architecture、Landscapes、Documentary）筛选，大图显示拍摄参数并提供可选水印下载，点右上角可以翻到照片背面阅读随感。

![Gallery](./showcase/gallery.jpg)

### 地球与航线 Map

基于 NASA Blue Marble 纹理和 Natural Earth 矢量海岸线的 WebGL 地球，不支持 WebGL 时会自动回退到 2D Canvas。选中城市弹出邮票明信片，点开行程可按时间回放飞机、火车和大巴路线。

![Travel Atlas](./showcase/atlas.jpg)

### 翻页杂志 Magazine

支持 1 到 3 个章节、最多 30 幅选片，包含封面、扉页短序、单页目录、城市检索和封底。没有单独准备拼贴画页时，编译脚本会自动把原图装裱在 `#f5e6cc` 暖色纸底上；如果放了自制的竖版 A4 拼贴，就会自动替换。

![Magazine](./showcase/book.jpg)

### 桌面与手机端

桌面端支持触控板横向滑动翻页，手机端自动切到单页模式。编译产物是一组纯静态文件，放进任意静态托管都能访问。

![Mobile](./showcase/mobile.jpg)

## 中文说明

仓库根目录内置了 [`AGENTS.md`](./AGENTS.md)、[`CLAUDE.md`](./CLAUDE.md) 和 [`GEMINI.md`](./GEMINI.md)，本地 AI 助手（Codex、Claude Code、Gemini CLI、Antigravity、WorkBuddy、Cursor、Windsurf 等）打开项目后会按同一套流程协作。你只需要准备照片和行程单，其余细节在对话里确认就行。

### 1. 安装依赖

本机需要 Node.js 24+ 和 Git。克隆仓库并安装唯一依赖 `sharp`：

```bash
git clone https://github.com/arete30/elsewhere.git my-photo-journal
cd my-photo-journal
npm install
npm run init
```

Windows PowerShell 如果禁止运行 `npm.ps1`，改用 `npm.cmd install`，或者直接跑下面表格里的 `node tools/...` 命令。想先看示例站，运行 `npm run demo`，然后打开 `http://127.0.0.1:6248/`。

### 2. 放入两类本地素材

`npm run init` 会建好 `private/` 目录，`.gitignore` 已经默认排除它，原片和行程单只留在本地电脑里。放入两类内容即可：

1. 旅行照片放进 `private/photos/`，支持子文件夹，兼容 JPG、PNG、WebP、AVIF、TIFF、HEIC。编译时保留机身、快门、光圈、ISO，自动剥离 GPS 坐标和相机序列号。
2. 行程记录放进 `private/trips/`，直接丢航旅纵横、携程、Trip.com、12306 或航司确认单的截图、PDF、文本笔记都可以。Agent 只提取交通方式、起止城市、机场或车站代码和日期，不会把真实姓名、证件号、票号、PNR 编码或价格写进公开配置。如果只要城市邮票不画路线，这个目录可以留空。

### 3. 交给 AI 助手生成并微调

用常用的本地 Agent 打开项目目录，发送下面这段话：

```text
请先阅读项目根目录的 AGENTS.md。
我已经把旅行照片放进 private/photos/，把行程记录放进 private/trips/。
请先运行扫描脚本，看完缩略图和行程单后，和我确认网站标题与署名、城市路线、精选作品以及 Magazine 章节选片，然后编译校验并启动本地预览。
```

Agent 会先跑 `node tools/scan.cjs` 生成 480px 审片缩略图，再和你核对网站名、署名、城市归属、无日期照片的位置（不会猜测拍摄日期）、主题分类和杂志章节。

有额外想法也可以直接提给 Agent：

- 给单张照片加背面公开随感（`publicNote`），访客点 `Flip photo` 就能翻面阅读。
- 开启水印下载（`downloads: true`），生成底部带署名的全尺寸 JPEG。
- 在 `private/plates/<照片编号>.jpg` 放入自制或生成的 A4 竖版拼贴，替代默认纸底装裱。
- 在 `private/display.woff2` 或 `private/display.ttf` 放入自定义展示字体。

确认后 Agent 会写入 `journal.json`，跑完 `npm run build` 和 `npm run verify`，在 `http://127.0.0.1:6248/` 启动本地预览供你继续调整。

### 4. 发布上线

编译结果在 `public/` 里，资源全部使用相对路径，挂在根域名或子路径下都能正常工作。

#### 用 GitHub Pages 上线（推荐）

1. 在 GitHub 新建一个仓库，把远程地址改成自己的：
   ```bash
   git remote set-url origin https://github.com/<你的用户名>/<仓库名>.git
   ```
2. 需要社交分享预览卡片的话，在 `journal.json` 里填上 `"url": "https://<你的用户名>.github.io/<仓库名>/"`，然后编译并推送静态分支：
   ```bash
   npm run build
   npm run pages -- --push
   ```
   这条命令只把通过校验的 `public/` 推送到 `gh-pages` 分支，`private/` 和 `journal.json` 不会上传。绑定自定义域名时可以加 `--cname photos.yourdomain.com`。
3. 打开仓库的 Settings -> Pages -> Build and deployment，Source 选 Deploy from a branch，分支选 `gh-pages` 的 `/(root)` 保存。等一分钟左右就能用 `https://<你的用户名>.github.io/<仓库名>/` 访问。

#### 用其他静态托管或 Cloudflare Pages

- Netlify、Vercel 或自有服务器：运行 `node tools/pages.cjs --out dist-static`，上传生成的 `dist-static/` 目录即可。
- Cloudflare Pages：直接上传 `public/`。如果希望在线上网站登录写私密或公开随感，在项目里给 `public/_worker.js` 绑定名为 `JOURNAL` 的 D1 数据库（用 `tools/schema.sql` 初始化），再把 64 位十六进制密钥填进加密变量 `AUTHOR_KEY` 就会自动启用；本机 `npm start` 预览时会在 `private/author/` 自动生成 `Author.key` 和本地 SQLite。

### 常用命令

| 命令 | 等效命令 | 作用 |
| :--- | :--- | :--- |
| `npm run init` | `node tools/scan.cjs --init` | 创建 `private/` 下的素材目录 |
| `npm run scan` | `node tools/scan.cjs` | 扫描照片与行程，生成清单和审片缩略图 |
| `npm run demo` | `node tools/build.cjs --demo && node tools/serve.cjs` | 编译并预览内置示例站 |
| `npm run build` | `node tools/build.cjs` | 将 `journal.json` 与 `private/` 编译到 `public/` |
| `npm run verify` | `node tools/verify.cjs` | 校验排版、图片资源与隐私项 |
| `npm start` | `node tools/serve.cjs` | 启动本地预览（默认 `127.0.0.1:6248`） |
| `npm run pages` | `node tools/pages.cjs` | 生成静态 `gh-pages` 分支，加 `-- --push` 推送 |
| `npm test` | `node tools/test.cjs && node tools/verify-journal.cjs` | 运行自动化测试与随感接口测试 |

## English

This repository ships with [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and [`GEMINI.md`](./GEMINI.md), so local AI assistants such as Codex, Claude Code, Gemini CLI, Antigravity, WorkBuddy, and Cursor follow the same workflow.

### Setup

Requires Node.js 24+ and Git.

```bash
git clone https://github.com/arete30/elsewhere.git my-photo-journal
cd my-photo-journal
npm install
npm run init
```

To inspect a sample build before adding photos, run `npm run demo` and open `http://127.0.0.1:6248/`.

### Build with your AI assistant

Put two folders inside `private/` (gitignored by default):

- `private/photos/`: your travel photos (JPG, PNG, WebP, AVIF, TIFF, HEIC). The build strips GPS and serial EXIF fields automatically.
- `private/trips/`: itinerary screenshots, PDFs, or notes from Trip.com, Umetrip, Ctrip, Trainline, Eurail, or airlines. Leave it empty if you only want city pins without route lines.

Then send this prompt to your local assistant:

```text
Please read AGENTS.md first.
I placed my travel photos in private/photos/ and my itinerary files in private/trips/.
Scan the folder, inspect the review thumbnails and trip records, and confirm my site title, byline, matched cities and routes, Featured picks, and Magazine chapters with me before building and starting the local preview.
```

### Publish

For GitHub Pages:

```bash
git remote set-url origin https://github.com/<you>/<your-repo>.git
npm run build
npm run pages -- --push
```

In GitHub repository settings, open Settings -> Pages -> Build and deployment, choose Deploy from a branch, and select `gh-pages` / `(root)`. Only the built `public/` files are pushed; `private/` and `journal.json` stay on your machine.

For Netlify, Vercel, or another static host, run `node tools/pages.cjs --out dist-static` and upload `dist-static/`. For Cloudflare Pages, upload `public/` directly (optionally bind a D1 database named `JOURNAL` plus secret `AUTHOR_KEY` for online note editing).

## Credits and license

The template code is released under the [MIT License](./LICENSE) (`Copyright (c) 2026 Lehan Wang`). The sample photographs and [`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4) come from the author's own edition ([*Elsewhere*](https://elsewhere-journal-eoi.pages.dev/), Photography © Toby Wang) as a reference; replace them with your own photos when publishing. Map textures, vector basemaps, and fonts follow their upstream licenses listed in [`assets/NOTICE.txt`](./assets/NOTICE.txt).
