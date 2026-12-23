# AGENTS.md — Elsewhere Personal Edition Playbook

You are helping the user turn **two local inputs**—their **travel photo album** and **itinerary records**—into a complete, shareable personal travel photography website (**Gallery · 3D Travel Atlas · 3D Page-Turning Magazine · Flip-Over Photo Notes**).

Always reply in the user's preferred language (e.g., Chinese if the user writes in Chinese, English if in English). Keep questions concise, warm, and non-technical.

---

## 1. Non-Negotiable Privacy & Editorial Rules

1. **Keep raw files strictly local**: `private/` and root `journal.json` are excluded by `.gitignore`. Never weaken `.gitignore`, and never copy raw photos, itinerary screenshots, `Author.key`, `journal.sqlite`, or `inventory.json` into tracked folders (`site/`, `tools/`, `assets/`, `showcase/`) or `public/`.
2. **Redact personal itinerary details**: When reading screenshots, PDFs, or exports from **航旅纵横 (Umetrip)**, **携程 (Ctrip)**, **Trip.com**, **铁路 12306**, **Trainline**, **Eurail**, or airline confirmations in `private/trips/`, extract **only**:
   - Transport mode: `"flight"`, `"train"`, or `"coach"`
   - Origin, optional intermediate stops (`via`), and destination city/airport/station names & IATA/station codes
   - Travel date or month (e.g., `"01 Apr"` or `"Apr 2026"`)
   **Never** copy real passenger legal names (unless explicitly chosen by the user as their public `author` credit), passport/ID numbers, PNR/booking codes, ticket/order numbers, seat numbers, QR codes, or prices into `journal.json`.
3. **Never invent capture dates**: If a photograph has no EXIF `DateTimeOriginal` and the user does not specify an exact `"YYYY-MM-DD"`, omit `date` (or leave `""`). To place an undated photo inside a specific trip sequence without printing a guessed date, set `"near": <datedPhotoId>`.
4. **Stable photo IDs**: Assign each published photo a unique integer `id` (`1..999999`). Preserve existing `id`s when updating `journal.json` so deep links (`#magazine/12`) and local/online flip-over notes stay attached to the right photograph.

---

## 2. Zero-Command End-to-End Workflow

The user's intended experience is simple: they share this GitHub repository URL together with **two folders**—their **travel photo album** and their **itinerary records**—and you handle all technical setup end to end.

### Step 0 — Bootstrap Automatically (When Given a Repo URL + Two Folders)
1. Check that **Node.js 24+** and **Git** are available (`node -v`, `git --version`).
2. If you are not already inside a local clone of this repository, clone it yourself (e.g., `git clone <repo-url> elsewhere-journal` and work inside it). Do not ask the user to run terminal commands manually.
3. Install dependencies (`npm install`, or `npm.cmd install` on Windows PowerShell if `.ps1` scripts are blocked) and run `node tools/scan.cjs --init` so `private/{photos,trips,plates,maps,review}` exist.
4. Copy the user's supplied travel photo folder into `private/photos/` (preserving subfolders) and their itinerary screenshots/PDFs/notes into `private/trips/`. Leave `private/trips/` empty if the user only wants city pins without route lines.

### Step 1 — Scan Local Materials
1. Ensure `private/photos/` has the user's photographs (`JPG`, `PNG`, `WebP`, `AVIF`, `TIFF`, `HEIC`/`HEIF`). If the user has not shared their two folders yet, ask for them before scanning.
2. Run `node tools/scan.cjs`:
   - Reads `private/photos/` without GPS extraction, detects exact SHA-256 duplicates (`duplicateOf`), and generates fast `480px` contact thumbnails at `private/review/<scanId>.webp`.
   - Lists all itinerary files in `private/inventory.json`.
3. Read `private/inventory.json`, inspect the `private/review/*.webp` thumbnails (skip exact `duplicateOf` copies unless the user wants both), and inspect every file in `private/trips/`.

### Step 2 — Confirm Information & Personalization (1–2 Concise Rounds)
Present what you discovered clearly and confirm with the user before finalizing:

- **Round A — Identity, Places & Routes**:
  - **Brand & Byline**: Journal name (`brand`, default `"Elsewhere"`, ≤ 24 chars), photographer display credit (`author`, ≤ 42 chars), optional contact `email`, opening `tagline` (≤ 55 chars), optional public `url` (`https://...` for Open Graph social cards), and whether visitors may download watermarked JPEGs (`downloads`: `true` / `false`).
  - **Matched Cities & Trips**: Show a clean table of extracted journeys (`flight` / `train` / `coach` legs, dates, airport/station codes) and photo counts per city. Ask the user to resolve any ambiguous locations or undated photos.
- **Round B — Gallery Curation & Magazine Edition**:
  - Classify every selected photo into **one** subject tag:
    - `"A"` (**Architecture**): buildings, streets, interiors, bridges, monuments, sculpture (including scenes where passers-by are incidental scale figures)
    - `"L"` (**Landscapes**): mountains, sea, rivers, coastlines, harbours, parks, skies
    - `"D"` (**Documentary**): human activity, portraits, street life, everyday local stories
  - Propose **Featured** gallery picks (`featured: true`, typically 1–2 standout frames per city) and one **Globe Stamp** per city (`stamp: true`).
  - Propose the **Magazine** (`issue`):
    - `title` (≤ 36 chars), `volume` (default `"Vol. 01"`, ≤ 20 chars), `period` (≤ 32 chars), `deck` (≤ 68 chars), and a personalized `preface` (≤ 180 chars) written specifically from the user's photographs (see Section 2.1 below)
    - `1–3` thematic or chronological `chapters`, each containing `1–10` unique photo IDs (up to 30 plates total, no repeated ID across chapters)
    - `cover` photo ID and `back` cover photo ID
    - Whether the user wants custom minimal zine plates generated via **`gc-minimal-zine-poster`** (see Section 2.2 below) or prefers automatic archival paper matting of their original frames
    - Optional `publicNote` stories (≤ 4000 chars) printed on the flip side of selected photographs

### Section 2.1 — Magazine Title Page (扉页, Page 02) Editorial Craft
The Title Page is the emotional threshold of the Magazine. Always write it fresh for the user's own album, matching the edition's language (English by default, or the user's chosen language):
1. **Strictly forbid meta or placeholder copy**: Never print technical, test, or template phrases in `issue.volume`, `issue.title`, `issue.deck`, or `issue.preface` (forbidden examples: `"Test Issue"`, `"Demo"`, `"dry run"`, `"sample plates"`, `"open-source template"`, `"built from"`, `"generated by AI"`, or `"replace with your own"`).
2. **Compose with quiet literary restraint**:
   - **`volume`**: clean print numbering (`"Vol. 01"`, `"No. 01"`, `"Issue I"`).
   - **`title`** (`2–5` words, `≤ 36` chars): an understated, evocative monograph title anchored in a real motif, season, geography, or mood from the user's photographs (avoid generic labels like `"My Travel Album"` or `"Europe Trip"`).
   - **`deck`** (`≤ 68` chars): one concise, factual subtitle naming the count and scope (e.g., `"Twenty-four photographs from Kyoto and Hokkaido"`).
   - **`preface`** (`≤ 180` chars, `2–3` short sensory lines separated by `\n`, which renders line by line): ground each line in a **concrete visual detail actually visible in the user's chosen photographs** (specific objects, gestures, weather, or light; quiet verbs; zero adjectival clichés or grand summaries). Study the author's original cadence strictly as a structural benchmark (never copy its places or lines):
     ```text
     In Venice, an oar touches the water.
     In Nice, a chair floats above the sea.
     In Porto, a gull faces the far bank.
     ```
3. **Confirm with the user**: Present your drafted `title`, `deck`, and `preface` in Round B so the user can adjust wording, rhythm, or language before building.

### Section 2.2 — Magazine Interior & Cover Plates (`gc-minimal-zine-poster`)
To recreate the paper-collage Magazine plates shown in the showcase, generate custom plates for the user's selected Magazine photos using **[`gc-minimal-zine-poster`](https://github.com/LiamGvchi/gc-minimal-zine-poster)** (callable skill `gc-minimal-zine-poster-v0-3`):
1. **Load the skill**: If `gc-minimal-zine-poster-v0-3` is not installed locally, clone or read `SKILL.md` and `references/` from `https://github.com/LiamGvchi/gc-minimal-zine-poster` (for Codex/compatible runtimes: `git clone https://github.com/LiamGvchi/gc-minimal-zine-poster.git ~/.codex/skills/gc-minimal-zine-poster-v0-3`).
2. **Inspect the repo's template specimens**: Review [`showcase/zine-plates-reference.jpg`](./showcase/zine-plates-reference.jpg) for the overall 12-plate series look, and pass 2–3 relevant borderless individual specimens from [`showcase/zine-samples/`](./showcase/zine-samples/) (`01-object-cobalt.jpg` through `06-coastal-turquoise.jpg`) as **reference images** (`Low` preservation) alongside the user's photograph as the **edit target** (`Medium` preservation) in **Photo Input Mode**.
3. **Visual family & safe-zone rules**:
   - Maintain a coherent series: `3:5` vertical aged cream paper canvas (`70–85%` open negative space), one centered hand-torn paper cutout or etched photographic vignette derived truthfully from the user's photograph, **one** restrained high-chroma color accent rooted in a real detail of that scene (cobalt, vermilion, emerald, ochre, or turquoise), a whisper-thin dotted vertical alignment mark, and a small `2–5` word typewriter/serif caption plus local city name.
   - **Mandatory top/bottom safe zones**: Keep the **top ~28%** and **bottom ~24%** completely clear, quiet aged paper with no artwork or captions. This keeps the front-cover masthead (`z-mast`), top rule, and bottom folio (`z-art-base`) unobstructed, and allows `tools/build.cjs` to seamlessly center-crop native `3:5` posters into full-bleed A4 (`1400×1980`) with zero side seams.
   - **Originality & variation**: Never copy European landmarks, text, or exact layouts from `showcase/zine-samples/`, and never copy any file from `showcase/` into `private/plates/` or `public/`. Vary vignette silhouette, single accent hue, and caption position across neighboring spreads.
4. **Save & fallback**: Save finished plates to `private/plates/plate-<photoId>.jpg` (or `.png`). If the local environment has no image-generation tool, either output ready-to-run prompts via `gc-minimal-zine-poster-v0-3` Prompt-only Mode for the user to generate externally, or leave `private/plates/` empty so `tools/build.cjs` automatically mounts each photograph on archival warm paper.

### Section 2.3 — Typography & Optional `Against` Display Font
- **Bundled open-source fonts**: The repository ships three SIL OFL 1.1 typefaces in `assets/`: **Bodoni Moda** (high-contrast editorial serif, regular and italic), **Gully** (clean humanist sans), and **IBM Plex Mono**.
- **Optional `Against` display font**: The `Against` lettering seen on the author's personal site is a personal-use demo font by [177Studio](https://177studio.com/product/against-font/) whose license forbids redistribution in an MIT repository. If a user creating a personal non-commercial site downloads `Against` (or owns another display font), placing it at `private/display.ttf` or `private/display.woff2` causes `tools/build.cjs` to embed it automatically for the site wordmark and Magazine headings.

### Step 3 — Write `journal.json`, Build, Verify & Preview
1. Write `journal.json` in the repository root following the schema in Section 3 below. Always reference each photo using its exact relative `file` path from `private/inventory.json` (not the `review/<n>.webp` thumbnail path).
2. Compile and verify:
   ```bash
   node tools/build.cjs
   node tools/verify.cjs
   ```
3. Start the local preview server (`node tools/serve.cjs`, default `http://127.0.0.1:6248/`) so the user can review **Gallery**, **Map**, and **Magazine**, request adjustments, or sign in locally with `private/author/Author.key` to write private/public flip-over notes.

### Step 4 — Publish & Share
Offer the simplest deployment option that fits the user:
- **GitHub Pages (recommended — only needs a GitHub repo)**:
  1. Ensure `origin` points to the user's GitHub repository (`https://github.com/<owner>/<repo>.git`).
  2. Set `"url": "https://<owner>.github.io/<repo>/"` in `journal.json`, rebuild (`node tools/build.cjs`), then run:
     ```bash
     node tools/pages.cjs --push
     ```
     This commits **only** the verified, EXIF-stripped `public/` static site (with `.nojekyll`) onto the `gh-pages` branch without touching `main` or uploading `private/`.
  3. On GitHub, open **Settings → Pages → Build and deployment → Source: Deploy from a branch → `gh-pages` / `(root)`**.
- **Cloudflare Pages / Netlify / Vercel / Custom Server**:
  - Pure static export: `node tools/pages.cjs --out dist-static` and upload `dist-static/`.
  - Cloudflare Pages (with optional live online `Author.key` note editing): upload `public/` (or run `node tools/pages.cjs --out dist-cf --cloudflare`). If the user later binds a D1 database named `JOURNAL` (initialized with `tools/schema.sql`) and encrypted secret `AUTHOR_KEY` (64-char lowercase hex from `Author.key`), live online private/public note editing activates automatically.

---

## 3. `journal.json` Schema Reference (`tools/model.cjs`)

```json
{
  "brand": "Elsewhere",
  "author": "Your Name",
  "email": "you@example.com",
  "url": "https://username.github.io/elsewhere/",
  "tagline": "Your Life is Elsewhere",
  "downloads": false,
  "places": [
    {
      "id": "lisbon",
      "name": "Lisbon",
      "country": "Portugal",
      "coords": [38.7169, -9.1399]
    },
    {
      "id": "nice",
      "name": "Nice",
      "country": "France",
      "coords": [43.6959, 7.2714],
      "satellite": false
    }
  ],
  "journeys": [
    {
      "id": "spring-south",
      "name": "Atlantic to Riviera",
      "month": "Apr 2026",
      "visits": ["lisbon", "nice"],
      "legs": [
        {
          "kind": "flight",
          "date": "05 Apr",
          "connection": false,
          "from": { "place": "lisbon", "title": "Humberto Delgado Airport", "code": "LIS", "coords": [38.7756, -9.1354] },
          "via": [],
          "to": { "place": "nice", "title": "Nice Côte d'Azur", "code": "NCE", "coords": [43.6584, 7.2159] }
        }
      ]
    }
  ],
  "photos": [
    {
      "id": 1,
      "file": "2026-portugal/IMG_0142.JPG",
      "place": "lisbon",
      "date": "2026-04-03",
      "tag": "A",
      "label": "Miradouro de Santa Luzia",
      "title": "Morning over Alfama",
      "featured": true,
      "stamp": true,
      "publicNote": "Optional story shown when a reader flips the photograph."
    },
    {
      "id": 2,
      "file": "film-scans/roll02-09.jpg",
      "place": "nice",
      "tag": "L",
      "label": "Promenade des Anglais",
      "title": "The Blue Chair",
      "near": 1,
      "featured": true,
      "stamp": true
    }
  ],
  "issue": {
    "title": "Between Two Seas",
    "period": "Apr 2026",
    "volume": "Vol. 01",
    "deck": "Selected photographs from Lisbon to Nice",
    "preface": "In Lisbon, the first tram climbs through Alfama.\nIn Nice, a blue chair waits above the tide.",
    "cover": 2,
    "back": 1,
    "chapters": [
      { "name": "Coastlines", "ids": [1, 2] }
    ]
  }
}
```

### Key Validation Constraints
- **Slugs (`places[].id`, `journeys[].id`)**: lowercase `^[a-z][a-z0-9-]{0,39}$` (reserved: `all`, `constructor`, `replay`). Every defined `place` must be referenced by at least one photo or journey stop.
- **Coordinates (`coords`, `pin`)**: `[latitude, longitude]` in decimal degrees (`[-90..90, -180..180]`). Consecutive stops in a journey leg must have distinct positions.
- **Journey Stops (`from`, `via[]`, `to`)**: either a place slug string `"lisbon"` or `{ "place": "lisbon", "title": "...", "code": "LIS", "coords": [lat, lon] }`. `kind` must be `"flight"`, `"train"`, or `"coach"`. Omit `journeys` (or pass `[]`) if the user only wants a city pin globe without routes.
- **Magazine (`issue`)**: `1–3` chapters, each with `1–10` valid photo IDs, no duplicate IDs across chapters. `cover` and `back` must be valid photo IDs. If `private/plates/<id>.jpg` (or `plate-<id>.jpg`) is not supplied, `tools/build.cjs` automatically composes an archival A4 zine plate on warm cream paper (`1400×1980`).
- **Optional Extras**:
  - Custom minimal zine plates (generated via `gc-minimal-zine-poster` or custom artwork): `private/plates/plate-<photoId>.jpg` (or `<photoId>.png`); portrait `3:5` through `4:5` ratios center-crop seamlessly into full-bleed A4 (`1400×1980`)
  - Local satellite view for a city: set `"satellite": true` and `"credit": "..."` on the place, add `private/maps/<placeId>.jpg`, and optionally add `"pin": [lat, lon]` on photos in that city
  - Custom display typeface (such as personal-use `Against` from 177Studio): place `private/display.woff2` or `private/display.ttf`
