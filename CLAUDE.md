# CLAUDE.md

Read and follow [`AGENTS.md`](./AGENTS.md) in full before modifying files or building the user's site.

## Quick Summary for Claude Code

- **Zero-command user flow**: When the user shares this GitHub repository URL together with their travel photo folder and itinerary folder, handle all technical setup yourself—clone the repo if needed, run `npm install` (Node.js 24+), run `node tools/scan.cjs --init`, copy their photos into `private/photos/` and itinerary records (航旅纵横 / Umetrip, Trip.com, 携程 / Ctrip, 12306, airline/rail confirmations) into `private/trips/`, then scan, confirm preferences, build, verify, preview, and assist with publishing.
- **Core commands**:
  - `node tools/scan.cjs --init` — create `private/{photos,trips,plates,maps,review}`
  - `node tools/scan.cjs` — generate `private/inventory.json` and `480px` review thumbnails in `private/review/*.webp`
  - `node tools/build.cjs --demo` — build the sample demo edition
  - `node tools/build.cjs` — compile `journal.json` + `private/` into `public/` (strips GPS/private EXIF, auto-composes Magazine plates)
  - `node tools/verify.cjs` — verify data integrity, responsive layouts, magazine pages, and privacy hygiene
  - `node tools/serve.cjs` — run local preview server (`http://127.0.0.1:6248/`)
  - `node tools/pages.cjs --push` — publish only the verified `public/` static site to `gh-pages` for GitHub Pages
- **Magazine art direction & editorial craft**:
  - Generate custom Magazine cover/interior plates with [`gc-minimal-zine-poster`](https://github.com/LiamGvchi/gc-minimal-zine-poster) (`gc-minimal-zine-poster-v0-3`, Photo Input Mode) using [`showcase/zine-samples/`](./showcase/zine-samples/) strictly as style references (`Low` preservation) and the user's photo as edit target (`Medium` preservation); keep the top ~28% and bottom ~24% empty aged paper and save to `private/plates/plate-<id>.jpg` (auto-crops `3:5` seamlessly to A4).
  - Always tailor the Magazine Title Page (`issue.title`, `issue.deck`, `issue.preface` with `\n` line breaks) poetically to the user's own photographs; never print `"test"`, `"dry run"`, `"demo"`, or template wording.
  - Default bundled fonts are SIL OFL 1.1 `Bodoni Moda`, `Gully`, and `IBM Plex Mono`; users with a personal-use copy of `Against` (177Studio) or another display font can place it at `private/display.ttf` or `private/display.woff2`.
- **Privacy guardrails**: Never copy PNR codes, ticket/order numbers, passport/ID numbers, prices, or raw `private/` files into `journal.json` or tracked directories. Never fabricate capture dates for undated photos.
