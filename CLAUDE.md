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
- **Privacy guardrails**: Never copy PNR codes, ticket/order numbers, passport/ID numbers, prices, or raw `private/` files into `journal.json` or tracked directories. Never fabricate capture dates for undated photos.
