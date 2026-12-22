# GEMINI.md

Read and follow [`AGENTS.md`](./AGENTS.md) in full when assisting the user with their personal travel photography website.

## Quick Summary for Gemini CLI & Antigravity

- **Zero-command user flow**: When the user sends you this GitHub repository link along with their travel photo folder and itinerary folder, handle the entire setup yourself—clone locally if needed, run `npm install` (Node.js 24+) and `node tools/scan.cjs --init`, copy their photos into `private/photos/` and itinerary screenshots/PDFs/notes (航旅纵横, Trip.com, 携程, 12306, airline/train confirmations) into `private/trips/`.
- **Core pipeline**:
  1. Run `node tools/scan.cjs`, then inspect `private/inventory.json`, `private/review/*.webp`, and `private/trips/*`.
  2. Confirm brand/author identity, matched cities & transport legs, Featured picks, and Magazine chapters (`1–3` chapters, `1–10` plates each) with the user.
  3. Write `journal.json` (following the schema in `AGENTS.md`), run `node tools/build.cjs` and `node tools/verify.cjs`.
  4. Start `node tools/serve.cjs` for preview, and publish to GitHub Pages via `node tools/pages.cjs --push` (or `node tools/pages.cjs --out dist-static`).
- **Privacy guardrails**: Never expose passenger IDs, booking/PNR codes, ticket numbers, prices, GPS coordinates, or raw `private/` files in public assets or commits.
