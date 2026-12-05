# Wyze Security System Bundle Builder

Interactive React + TypeScript + Tailwind CSS implementation of the 4-step security bundle configurator with a live review panel, independent per-variant quantity tracking, client + server persistence, and a zero-dependency Node REST API backend.

## Run Instructions

> **Prerequisite:** Node.js `>= 22.6` (uses native TypeScript type stripping via `--experimental-strip-types`).

```bash
# 1. Install dependencies
npm install

# 2. Start both the REST API server (:3001) and Vite frontend (:5173)
npm run dev
```

Open **http://localhost:5173/** in your browser.

### Additional Commands

```bash
# Run all unit and API integration tests
npm test

# Type-check (client + server) and build production bundle
npm run build

# Lint the codebase
npm run lint

# Run single-process production server (serves dist/ + /api/* on :3001)
npm start
```

---

## Backend API (`server/index.ts`)

The optional Node HTTP server provides a complete API with graceful client fallback to local JSON if hosted statically:

- `GET /api/health` — Health check (`{ ok: true, service, timestamp }`).
- `GET /api/bundle` — Serves `src/data/bundleData.json` with `ETag` caching.
- `POST /api/bundle/quote` — Validates configuration, enforces locked required hardware, and returns authoritative server-side totals.
- `GET /api/systems/:id` & `PUT /api/systems/:id` — Persists saved configurations in `server/data/saved-systems.json` alongside browser `localStorage` and updates `?system=<id>` for reload/share persistence.
- `POST /api/checkout` — Validates the bundle and returns a confirmed order preview (`orderId`, line items, plan, and totals).

The browser API does not enable cross-origin access; Vite proxies `/api` during development. Saved-system IDs are random UUID share tokens; anyone with a link can read or update that saved configuration. The JSON file store is intended for this single-process prototype, not a multi-instance deployment.

---

## Architecture & Key Files

- `src/data/bundleData.json` — Data-driven catalog defining the 4 steps, camera/sensor/accessory products, color variants, initial seeded state, monitoring plans, and shipping/guarantee copy.
- `src/data/assetMap.ts` — Static ES imports for all local PNG product images, swatch thumbnails, and SVG icons under `src/assets/`.
- `src/utils/bundlePricing.ts` — Pure isomorphic helpers (shared by React client and Node backend) for initial state seeding, state sanitization, per-variant quantity keys, distinct product counts, review line grouping, and live bundle totals.
- `src/utils/storage.ts` — Browser `localStorage` persistence (`wyze-security-bundle:v1`).
- `src/services/bundleApi.ts` — Typed API client with timeout and seamless local fallback.
- `src/components/AccordionStep.tsx` — Expandable/collapsible step container with `"STEP X OF 4"` header, selected count indicator, and `"Next: ..."` progression button.
- `src/components/ProductCard.tsx` — Product card with optional discount badge, dynamic variant preview image, `"Learn More"` modal trigger, color variant chip selector (each chip tracks its own independent quantity), and synced stepper.
- `src/components/PlanSelector.tsx` — Plan selection cards for Step 2 (`Cam Unlimited`, `Cam Plus`, `Basic Local Only`).
- `src/components/ReviewPanel.tsx` — Live order summary grouped by category (`Cameras`, `Sensors`, `Accessories`, `Plan` / mobile `Home monitoring plan`), synced line-item steppers, satisfaction badge, financing estimate, bundle savings, `"Checkout"` trigger, and `"Save my system for later"` persistence action.
- `server/index.ts` — Node HTTP API + production static file server.

---

## Decisions & Tradeoffs

1. **One Source of Product Pricing:**
   The supplied mockup has different Wyze Cam Pan v3 prices in its card and review panel. This implementation uses the catalog's card prices consistently for review lines, checkout previews, and totals. That avoids showing a shopper one price and calculating another; the resulting initial total is `$260.79` with `$50.92` savings.
2. **Expanded Steps 2–4 Content:**
   The Figma file leaves Steps 2, 3, and 4 collapsed while pre-populating `Cam Unlimited`, `Wyze Sense Motion Sensor`, `Wyze Sense Hub (Required)`, and `Wyze MicroSD Card (256GB)` in the review panel. To make all 4 accordion steps genuinely usable when expanded or advanced via `"Next: ..."`, Steps 2–4 are populated in `bundleData.json` using those exact items and assets, with `Wyze Sense Hub (Required)` locked at quantity `1` (`FREE`) to match the disabled stepper state in the design.
3. **Variant Label Visibility in Review Panel:**
   Because each color variant is tracked independently and renders as its own line when `quantity > 0`, the review panel displays the variant label (`White`, `Black`, `Grey`) beneath each camera name so multiple selected variants of the same product remain clearly distinguishable.
4. **Typography Fallback:**
   The Figma specification references `Gilroy` and `TT Norms Pro` (commercial fonts). `index.html` loads `Plus Jakarta Sans` from Google Fonts as a geometric sans-serif fallback while keeping `'Gilroy'` first in the font stack.
5. **Financing Estimate:**
   The monthly estimate scales from the design's reference quote (`$19.19/mo` at `$187.89`) using values in `bundleData.json`. It is a prototype estimate, not a lender quote.
