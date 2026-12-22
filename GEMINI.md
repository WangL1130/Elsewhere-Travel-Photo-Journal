# GEMINI.md

Read and follow [`AGENTS.md`](./AGENTS.md) in full when assisting the user with their personal travel photography website.

## Quick Summary for Gemini CLI & Antigravity

- **Only two user folders are needed** (both stay local inside gitignored `private/`):
  1. `private/photos/` — travel photo album
  2. `private/trips/` — itinerary screenshots, PDFs, or text notes (航旅纵横, Trip.com, 携程, 12306, airline/train tickets)
- **Core Pipeline** (Node.js 24+):
  1. `node tools/scan.cjs --init` then `node tools/scan.cjs` -> inspect `private/inventory.json`, `private/review/*.webp`, and `private/trips/*`.
  2. Confirm brand/author identity, matched cities & transport legs, Featured picks, and Magazine chapters (`1–3` chapters, `1–10` plates each) with the user.
  3. Write `journal.json` (following the schema in `AGENTS.md`), then run `node tools/build.cjs` and `node tools/verify.cjs`.
  4. Preview with `node tools/serve.cjs` or publish to GitHub Pages with `node tools/pages.cjs --push`.
- **Privacy guardrails**: Never expose passenger IDs, booking/PNR codes, ticket numbers, prices, GPS coordinates, or raw `private/` files in public assets or commits.
