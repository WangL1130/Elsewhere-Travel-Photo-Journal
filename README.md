# Elsewhere — Travel Photo Journal

**Turn a travel photo album and itinerary records into a shareable photography exhibition, 3D globe atlas, and page-turning zine—guided by your own local AI assistant.**

[**Live Author Portfolio ↗**](https://elsewhere-journal-eoi.pages.dev/) · [**Open the Zine Issue ↗**](https://elsewhere-journal-eoi.pages.dev/#magazine) · [**▶ Watch Promo Video (HD MP4)**](./showcase/Elsewhere.mp4) · [**中文详细指南**](#中文使用指南) · [**English Guide**](#english-guide) · [**Agent Playbook (`AGENTS.md`)**](./AGENTS.md)

[![Elsewhere — A Travel Photo Journal](./showcase/poster.jpg)](https://elsewhere-journal-eoi.pages.dev/)

---

## Author Portfolio Showcase & Walkthrough Video · 作品集效果与宣传视频

> **▶ 宣传视频（含配乐与完整交互演示） / Full Walkthrough Video**<br>
> 点击下方画面或链接即可在 GitHub 原生播放器中观看完整高清宣传片（[`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4)），或直接访问线上正式作品集体验完整交互：[**elsewhere-journal-eoi.pages.dev ↗**](https://elsewhere-journal-eoi.pages.dev/)（收录 13 个国家 200 幅摄影作品、48 段航旅路线与 34 页独立视觉纸刊 *To See Behind The Veil*）。

[![Watch the Elsewhere Promotional Video](./showcase/triptych.jpg)](./showcase/Elsewhere.mp4)

### 01 · Gallery — Exhibition Wall, Filmstrip Reel & Flip-Over Notes
Uncropped chronological masonry **Wall** (with balanced closing rows and an optical hover loupe) alongside a tactile **Reel** carousel, country & subject filters (*Featured · Architecture · Landscapes · Documentary*), camera EXIF captions, optional signed JPEG downloads, and **Flip photo** stories written on the back of individual prints.

![Elsewhere Gallery](./showcase/gallery.jpg)

### 02 · Map — 3D WebGL Travel Atlas & Route Replay
Interactive 3D Earth globe built on NASA Blue Marble imagery and Natural Earth vector coastlines (with automatic 2D Canvas fallback), postage-stamp city cards, flight / rail / coach arcs reconstructed from itinerary records, animated **Replay**, full-bleed City Roll views, and optional local satellite landmark maps.

![Elsewhere Travel Atlas](./showcase/atlas.jpg)

### 03 · Magazine — 3D Page-Turning Photobook & Zine
A curated 1–3 chapter photobook with realistic page-turn physics, cover & window-cutout back cover, title leaf with editorial preface, single-page ledger Contents, city/thumbnail finder, and A4 portrait plates (automatically matted on warm handmade paper `#f5e6cc` or loaded from custom collage artwork).

![Elsewhere Magazine](./showcase/book.jpg)

### 04 · Mobile & Desktop — Built for Touch, Trackpad & Sharing
Responsive across desktop monitors, laptops, tablets, and phones—with trackpad swipe folding, single-page portrait magazine reading, zero runtime framework bloat, and clean static output deployable anywhere.

![Elsewhere on Mobile](./showcase/mobile.jpg)

---

## 中文使用指南

### 设计初衷：两类本地素材 + 任意本地 AI Agent = 你的个人摄影作品集网站

本项目将 **Elsewhere** 最终版网站的完整视觉设计、三维地球航线回放、立体翻页杂志与照片背面随感系统全部开源，并内置了标准化的多智能体协作规范（[`AGENTS.md`](./AGENTS.md)、[`CLAUDE.md`](./CLAUDE.md)、[`GEMINI.md`](./GEMINI.md)）。

无论你使用 **Codex**、**Claude Code / Claude**、**Gemini CLI / Antigravity**、**WorkBuddy**、**Cursor** 还是 **Windsurf**，都不需要手写代码或编辑复杂配置——**只需把仓库交给电脑上的 Agent，上传两类本地文件，通过几轮对话确认信息与个性化偏好，即可生成并公开分享属于你自己的旅行摄影网站。**

---

### 第一步：环境准备与快速体验

需要本机安装 **Node.js 24+** 与 **Git**。克隆本仓库并安装唯一图像处理依赖（`sharp`）：

```bash
git clone https://github.com/arete30/elsewhere.git my-photo-journal
cd my-photo-journal
npm install
```

> **Windows PowerShell 提示**：若系统默认禁止运行 `.ps1` 脚本导致 `npm` 报错，可改用 `npm.cmd install`（或直接运行下表中的 `node tools/...` 命令）。

如果想先在本机体验示例效果，运行：

```bash
npm run demo
```

浏览器打开 `http://127.0.0.1:6248/` 即可浏览示例画廊、地球航线与翻页杂志（按 `Ctrl+C` 停止）。

---

### 第二步：放入你的两类素材（全程留在本地，绝不外泄）

运行初始化命令创建本地私密素材目录 `private/`（该目录已被 `.gitignore` 白名单严格排除，不会被提交到 GitHub）：

```bash
npm run init
```

你只需要往 `private/` 中放入两类内容：

1. **旅行相册 → `private/photos/`**
   - 直接拖入相机导出原片或手机旅行相册（支持任意子文件夹分类，支持 `JPG`、`PNG`、`WebP`、`AVIF`、`TIFF`、`HEIC`/`HEIF`）。
   - 扫描与编译工具会自动识别拍摄日期与机身/快门/光圈/ISO，并**自动剥离 GPS 坐标与相机序列号等隐私元数据**。
2. **差旅行程记录 → `private/trips/`**
   - 放入 **航旅纵横**、**携程**、**Trip.com**、**铁路 12306**、**Trainline / Eurail** 或航司行程单的**截图、导出长图、PDF 或纯文本记录**。
   - Agent 只会提取「交通方式（飞机 / 火车 / 大巴）、起止城市与机场/车站代码、出行日期」用于绘制三维地球航线，**自动剔除乘客真实姓名、身份证/护照号、票号、PNR 预订编码、座位号与票价**。
   - *可选*：如果只想在地球上展示拍摄城市邮票而不绘制行程路线，`private/trips/` 可以留空。

---

### 第三步：发给你的本地 AI Agent，交互完成个性化定制

用你常用的本地 Agent 打开项目目录，直接复制发送下面这段提示词：

```text
请先完整阅读项目根目录的 AGENTS.md。
我已经把旅行照片放入 private/photos/，把差旅行程记录放入 private/trips/。
请运行扫描脚本，查看缩略图与行程单，和我分步确认网站署名、城市与行程路线、精选作品以及 Magazine 杂志章节选片，生成并校验我的个人摄影集网站，最后启动本地预览。
```

Agent 会自动运行 `node tools/scan.cjs` 生成轻量级审片缩略图（避免直接读取几十 MB 的相机原片卡顿），并与你完成两轮简明确认：

1. **基本信息与路线核对**：
   - 网站标题（默认 `Elsewhere`，可改为任意名称）、摄影师署名（`© Your Name`）、可选联系邮箱、开屏副标题（Tagline）
   - 自动匹配的拍摄城市、航班/列车/大巴航段与无拍摄日期照片（如胶片扫描件）的归属旅程（绝不伪造拍摄日期）
2. **策展选片与个性化调整**：
   - **主题归类**：`Architecture`（建筑与空间）、`Landscapes`（山海与自然风光）、`Documentary`（人文纪实与日常故事）
   - **画廊精选与地球邮票**：每个城市的 `Featured` 代表作与三维地球明信片邮票封面（`stamp`）
   - **Magazine 独立视觉纸刊**：刊名、卷号、刊期、扉页短序、1–3 个章节（每章 1–10 幅作品，最多 30 幅）、封面与封底选片
   - **可选进阶定制**：
     - **照片背面公开随感（`publicNote`）**：访客点击大图右上角 `Flip photo` 即可将照片翻面阅读你的拍摄手记
     - **带署名下载开关（`downloads`）**：开启后自动生成底部带半透明版权署名的全尺寸 JPEG 供访客保存
     - **自定义杂志拼贴画页**：默认会在 `#f5e6cc` 暖色手工纸底上自动排版装裱；若你想为某张作品放入手绘/AI 拼贴竖版画页（A4 比例），只需放入 `private/plates/<照片编号>.jpg`
     - **自定义标题展示字体**：将 `.woff2` 或 `.ttf` 字体命名为 `private/display.woff2`（或 `private/display.ttf`）即可自动嵌入

确认无误后，Agent 会生成 `journal.json`，运行 `npm run build` 与 `npm run verify`，并开启 `http://127.0.0.1:6248/` 供你实时预览和微调。

---

### 第四步：公开部署与分享（支持 GitHub 仓库直接上线，无需 Cloudflare）

编译产物位于 `public/`，是**零后端依赖的纯静态网站**（所有资源均为相对路径，完美支持子路径部署）。你可以任选最顺手的方式上线：

#### 方式 A：通过 GitHub 仓库免费公开（GitHub Pages，推荐 · 零额外账号）

无需购买服务器，也无需注册第三方云平台，直接用你自己的 GitHub 仓库即可生成公开网址：

1. 在 GitHub 新建一个公开仓库（例如 `https://github.com/<你的用户名>/travel-journal`），并关联远程地址：
   ```bash
   git remote set-url origin https://github.com/<你的用户名>/travel-journal.git
   ```
2. 让 Agent（或你自己）在 `journal.json` 中填入 `"url": "https://<你的用户名>.github.io/travel-journal/"` 以启用社交分享预览卡片，然后运行：
   ```bash
   npm run build
   npm run pages -- --push
   ```
   > **安全隔离设计**：`pages` 命令只会将通过隐私校验的 `public/` 纯静态网页单独打包推送到远端 `gh-pages` 分支；你电脑上的 `private/`（相机原片、航旅纵横/携程截图、密钥）和 `journal.json` **完全不会被上传**。你甚至无需推送 `main` 分支，只推 `gh-pages` 分支即可完成网站公开！
3. 打开 GitHub 仓库页面 → **Settings → Pages → Build and deployment**：
   - **Source** 选择 **Deploy from a branch**
   - **Branch** 选择 **`gh-pages` / `(root)`** → 点击 **Save**
4. 等待约 30–60 秒，你的个人摄影集即可通过 `https://<你的用户名>.github.io/travel-journal/` 公开访问与分享！（若有个人域名，可在发布时加上 `--cname photos.yourdomain.com`。）

#### 方式 B：部署到 Netlify / Vercel / 任意静态服务器

导出一份纯净的静态站点文件夹，直接拖拽上传到 [Netlify Drop](https://app.netlify.com/drop)、Vercel 或任意静态主机即可：

```bash
node tools/pages.cjs --out dist-static
```

#### 方式 C：部署到 Cloudflare Pages（可选开启线上 D1 动态随感工作台）

- **纯静态部署**：直接将 `public/` 目录上传至 Cloudflare Pages 即可。
- **可选线上动态随感**：本机 `npm start` 预览时会自动在 `private/author/` 生成 `Author.key` 与 `journal.sqlite`，点击画廊左下角摄影师署名即可登录撰写 **Private**（仅自己可见）或 **Public** 随感。若希望在线上网站也能随时登录改写随感，只需在 Cloudflare Pages 中为 `public/_worker.js` 绑定名为 `JOURNAL` 的 D1 数据库（用 `tools/schema.sql` 初始化），并将 64 位十六进制密钥配置到加密环境变量 `AUTHOR_KEY`，线上作者登录便会自动激活。

---

### 命令速查与目录结构

| 命令 | 等效 Node 命令 | 说明 |
| :--- | :--- | :--- |
| `npm run init` | `node tools/scan.cjs --init` | 创建本地私密目录 `private/{photos,trips,plates,maps,review}` |
| `npm run scan` | `node tools/scan.cjs` | 扫描原片与行程文件，生成去重清单 `private/inventory.json` 与审片缩略图 |
| `npm run demo` | `node tools/build.cjs --demo && node tools/serve.cjs` | 编译并启动内置示例摄影集 |
| `npm run build` | `node tools/build.cjs` | 将 `journal.json` 与 `private/` 编译为可发布的 `public/` 静态站点 |
| `npm run verify` | `node tools/verify.cjs` | 校验图库顺序、响应式瀑布流、杂志单双页排版与隐私安全 |
| `npm start` | `node tools/serve.cjs` | 启动本机预览服务（默认 `http://127.0.0.1:6248/`，支持本地随感读写） |
| `npm run pages` | `node tools/pages.cjs` | 生成纯净静态快照至本地 `gh-pages` 分支（加 `-- --push` 直接推送上线） |
| `npm test` | `node tools/test.cjs && node tools/verify-journal.cjs` | 运行全套自动化端到端测试与随感安全校验 |

```text
elsewhere/
├── AGENTS.md / CLAUDE.md / GEMINI.md   # 多 Agent 自动适配工作流与 journal.json 规范
├── site/                               # 网站前端模板源码（Gallery / 3D Globe / Magazine / Notes）
├── assets/                             # 地球纹理、Natural Earth 矢量底图、开源字体与许可证
├── tools/                              # 扫描、数据模型校验、图像编译、测试与 GitHub Pages 发布脚本
├── showcase/                           # 作品集效果展示图与宣传视频 Elsewhere.mp4
├── private/                            # [本地私密 · Git 忽略] 你的原片、差旅截图、自定义画页与密钥
├── journal.json                        # [本地私密 · Git 忽略] Agent 与你确认后生成的站点数据配置
└── public/                             # [编译输出 · Git 忽略] 已剥离隐私元数据的可公开静态网站
```

---

## English Guide

### What You Need

1. **Node.js 24+** and **Git**
2. **Any local AI coding/desktop assistant** — **Codex**, **Claude Code**, **Gemini CLI / Antigravity**, **WorkBuddy**, **Cursor**, **Windsurf**, etc. (all automatically guided by [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and [`GEMINI.md`](./GEMINI.md))
3. **Two local folders** inside `private/` (strictly gitignored so raw files never leave your machine):
   - `private/photos/` — your travel photographs (`JPG`, `PNG`, `WebP`, `AVIF`, `TIFF`, `HEIC`/`HEIF`)
   - `private/trips/` — itinerary screenshots, PDFs, or text notes from Trip.com, Umetrip, Ctrip, Trainline, Eurail, or airline/rail confirmations (optional if you want a city-only globe without route lines)

### Quickstart in 3 Steps

**1. Clone & install**

```bash
git clone https://github.com/arete30/elsewhere.git my-photo-journal
cd my-photo-journal
npm install
npm run init
```

*(Want to explore a working build immediately before adding photos? Run `npm run demo` and open `http://127.0.0.1:6248/`.)*

**2. Drop your photos & itineraries, then prompt your AI assistant**

Place your album in `private/photos/` and trip screenshots/documents in `private/trips/`, then send this prompt to your AI agent:

```text
Please read AGENTS.md first.
I have placed my travel photos in private/photos/ and my itinerary records in private/trips/.
Scan the folder, inspect the review thumbnails and trip files, and walk me through confirming my title/byline, matched cities & routes, Featured picks, and Magazine chapters. Then build, verify, and start the local preview.
```

Your assistant will scan `private/`, strip booking codes / passenger IDs / GPS coordinates, confirm your editorial preferences, write `journal.json`, compile optimized WebP derivatives and A4 magazine plates into `public/`, and pass `npm run verify`.

**3. Publish & share anywhere**

- **GitHub Pages (zero cloud account required)**:
  ```bash
  git remote set-url origin https://github.com/<you>/<your-repo>.git
  npm run pages -- --push
  ```
  Then enable **Settings → Pages → Deploy from a branch → `gh-pages` / `(root)`** on GitHub. Only the verified, EXIF-stripped `public/` build is committed to `gh-pages`; `private/` and `journal.json` remain strictly on your computer.
- **Netlify / Vercel / Static Server**: run `node tools/pages.cjs --out dist-static` and deploy `dist-static/`.
- **Cloudflare Pages**: deploy `public/` directly (optionally bind a D1 database `JOURNAL` initialized with `tools/schema.sql` plus encrypted `AUTHOR_KEY` to enable online private/public flip-over note editing).

---

## Credits & License

- **Template Code & Design**: Released under the [MIT License](./LICENSE) (`Copyright (c) 2026 Lehan Wang`).
- **Showcase Photography & Video**: Showcase images and [`showcase/Elsewhere.mp4`](./showcase/Elsewhere.mp4) feature photographs from the author's personal edition ([*Elsewhere · To See Behind The Veil*](https://elsewhere-journal-eoi.pages.dev/), Photography © Toby Wang), included solely to illustrate what the template produces. Replace with your own photography when publishing your site.
- **Map & Typography Assets**: NASA Earth Observatory *Blue Marble: Next Generation*, Natural Earth via `world-atlas`, `d3-array`, `d3-geo`, `topojson-client`, `exifr`, and *Gully* (SIL Open Font License 1.1). See [`assets/NOTICE.txt`](./assets/NOTICE.txt) and companion license files in `assets/` and `tools/`.
