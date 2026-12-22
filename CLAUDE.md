# CLAUDE.md

Read and follow [`AGENTS.md`](./AGENTS.md) in full before modifying files or building the user's site.

## Quick Summary for Claude Code

- **User inputs live strictly in `private/`** (gitignored):
  - `private/photos/` — user's travel photographs
  - `private/trips/` — itinerary screenshots/PDFs/notes (航旅纵横 / Umetrip, Trip.com, 携程 / Ctrip, 12306, airline/rail confirmations)
- **Commands** (requires Node.js 24+):
  - `npm run init` — create `private/{photos,trips,plates,maps,review}`
  - `npm run scan` — generate `private/inventory.json` and lightweight `480px` thumbnails in `private/review/*.webp`
  - `npm run demo` — build and serve the sample demo edition
  - `npm run build` — compile `journal.json` + `private/` into `public/` (strips GPS/private EXIF, auto-composes Magazine plates)
  - `npm run verify` — verify data integrity, responsive layouts, magazine pages, and privacy hygiene
  - `npm start` — run local preview server (`http://127.0.0.1:6248/`) with local SQLite `Author.key` flip-over notes
  - `npm run pages -- --push` — publish only the clean `public/` static site to the `gh-pages` branch for GitHub Pages
- **Privacy guardrails**: Never copy PNR codes, ticket/order numbers, passport/ID numbers, prices, or raw `private/` files into `journal.json` or tracked directories. Never fabricate capture dates for undated photos.
