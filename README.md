# Wyze Security System Bundle Builder

A responsive React prototype for building a Wyze home security bundle. Choose cameras and colors, select a monitoring plan, add sensors and accessories, and review the changing system and price in one place.

## Live demo

[Open the live site](https://ecomexperts.vercel.app/)

## Highlights

- Four-step accordion for cameras, plan, sensors, and extra protection.
- Product catalog and initial bundle configuration loaded from JSON.
- Independent quantities for each camera color. The card and review panel stay in sync.
- Live line items, discounts, savings, and total pricing.
- Responsive layout for desktop, tablet, and phone screens.
- Save and restore a configuration with browser `localStorage`.
- Optional Node API for catalog delivery, server-side quote validation, saved systems, and checkout previews.
- Accessible controls with labels and state attributes, plus reduced-motion support.

## Run locally

### Requirements

- Node.js **22.6 or later**. The API uses Node's built-in TypeScript type stripping.
- npm, included with Node.js.

### Install and start

From the project directory, run:

```bash
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The development command starts Vite on port `5173` and the API on port `3001`; Vite forwards `/api` requests to the API.

### Other commands

```bash
npm run build   # Type-check and create the production frontend in dist/
npm test        # Run pricing and API tests
npm run lint    # Check the code with oxlint
npm start       # Serve the built frontend and API on port 3001
```

Run `npm run build` before `npm start`. The production server serves files from `dist/` and handles the API on the same port.

## How to use the builder

1. Adjust a product quantity with its stepper. For products with colors, select a color first; each color keeps its own quantity.
2. Move through the four steps with the **Next** buttons, or open and close any step with its header.
3. Use the review panel to adjust quantities, see the recalculated prices, and choose **Save my system for later**.
4. **Checkout** displays a prototype order confirmation. It does not take payment or create a real order.

The recommended starting bundle includes a camera, plan, sensors, required hub, and microSD cards. The hub is included free and its quantity is locked.

## Saving and API behavior

Saving writes the bundle to browser `localStorage`, so it can be restored on a later visit in the same browser. When the API is available, the app also saves the configuration on the server and adds a `?system=<id>` link that can restore it elsewhere.

The Vercel demo is a static frontend and uses the local browser save when no API is available. Server-side shared saves require running the included Node API. Its JSON file store is intended for a single-process prototype; it is not designed for multi-instance hosting.

### API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API health check |
| `GET` | `/api/bundle` | Return the product catalog |
| `POST` | `/api/bundle/quote` | Validate a bundle and calculate its quote |
| `GET` | `/api/systems/:id` | Load a saved system |
| `PUT` | `/api/systems/:id` | Save a system |
| `POST` | `/api/checkout` | Validate the bundle and return a prototype confirmation |

Shared system IDs act as access links: anyone with a valid link can read or update that saved configuration. Avoid storing private information in a saved system.

## Project structure

```text
src/
  components/       Builder, product cards, review panel, and dialogs
  data/             JSON catalog and local asset map
  services/         API client with local fallbacks
  utils/            Pricing, validation, and browser storage helpers
server/
  index.ts           Node API and production static-file server
```

### Key files

- `src/data/bundleData.json` — Product, variant, plan, step, and seeded bundle data.
- `src/utils/bundlePricing.ts` — Quantity state, review lines, totals, and pricing helpers shared by the client and server.
- `src/utils/catalogValidation.ts` — Catalog validation.
- `src/utils/storage.ts` — Browser save and restore.
- `src/services/bundleApi.ts` — API requests and local fallbacks.
- `src/App.tsx` — Main builder state and step flow.
- `server/index.ts` — API routes and production server.

## Implementation notes

- **Variant quantities:** Each color is stored as a separate quantity. Selecting a color changes which quantity the product card's stepper edits; quantities for other colors remain in the review panel.
- **Seeded steps:** The design starts with Step 1 open and includes selected cameras, a monitoring plan, sensors, a required hub, and accessories in the review panel. Steps 2–4 also contain selectable catalog entries so the prototype remains usable when those steps are opened.
- **Pricing consistency:** The catalog's product prices are used consistently in cards, review lines, totals, and checkout previews. The selected plan's displayed monthly price is included in the prototype total. With the recommended starting bundle, the pre-discount total is `$260.79`, the displayed total is `$209.87`, and the savings are `$50.92`.
- **Financing:** The monthly amount is an illustrative estimate scaled from the reference values in the catalog. It is not a lender quote or payment offer.
- **Typography:** The design references commercial Gilroy and TT Norms Pro fonts. The page uses Plus Jakarta Sans as its available geometric sans-serif fallback.

## Tests

The test suite covers seeded state, independent variant quantities, live totals, browser persistence, catalog/API validation, saved-system routes, and checkout previews.
