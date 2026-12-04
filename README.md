# Wyze Security System Bundle Builder

Interactive React + TypeScript + Tailwind CSS implementation of the 4-step security bundle configurator with a live review panel, per-variant quantity tracking, and `localStorage` persistence.

## Run Instructions

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev

# 3. Type-check and build for production
npm run build

# 4. Run unit tests (Node 22+)
npm test
```

## Architecture & Key Files

- `src/data/bundleData.json` — Data-driven catalog defining the 4 steps, camera/sensor/accessory products, color variants, initial seeded state, monitoring plans, and shipping/guarantee copy.
- `src/data/assetMap.ts` — Static ES imports for all local PNG product images, swatch thumbnails, and SVG icons under `src/assets/`.
- `src/utils/bundlePricing.ts` — Pure helpers for initial state seeding, `localStorage` persistence (`wyze-security-bundle:v1`), per-variant quantity keys, distinct product counts, review line grouping, and live bundle totals.
- `src/components/AccordionStep.tsx` — Expandable/collapsible step container with `"STEP X OF 4"` header, selected count indicator, and `"Next: ..."` progression button.
- `src/components/ProductCard.tsx` — Product card with optional discount pill, dynamic variant preview image, `"Learn More"` modal trigger, color variant chip selector (each chip tracks its own independent quantity), and synced stepper.
- `src/components/PlanSelector.tsx` — Plan selection cards for Step 2 (`Cam Unlimited`, `Cam Plus`, `Basic Local Only`).
- `src/components/ReviewPanel.tsx` — Live order summary grouped by category (`Cameras`, `Sensors`, `Accessories`, `Plan`), synced line-item steppers, satisfaction badge, financing estimate, bundle savings, `"Checkout"` preview trigger, and `"Save my system for later"` persistence action.

## Decisions & Tradeoffs

1. **Consistent Unit Pricing vs. Static Figma Copy on `Wyze Cam Pan v3`**:
   In the Figma mockup, the `Wyze Cam Pan v3` card shows `$39.98` (compare-at) / `$34.98`, whereas the review summary for quantity `2` displays `$57.98` / `$47.98` (leading to a static `$238.81 / $187.89` total). Rather than hardcoding non-linear static values, this app derives every review line and total dynamically from `quantity × unitPrice` using the card's unit price (`$39.98 / $34.98`, so qty `2` equals `$79.96 / $69.96` and total `$260.79 / $209.87` with the same `$50.92` savings). That guarantees predictable math when users increment or decrement quantities.
2. **Expanded Steps 2–4 Content**:
   The Figma file leaves Steps 2, 3, and 4 collapsed while pre-populating `Cam Unlimited`, `Wyze Sense Motion Sensor`, `Wyze Sense Hub (Required)`, and `Wyze MicroSD Card (256GB)` in the review panel. To make all 4 accordion steps genuinely usable when expanded or advanced via `"Next: ..."`, Steps 2–4 are populated in `bundleData.json` using the exact items and assets from the review panel, with `Wyze Sense Hub (Required)` locked at quantity `1` (`FREE`) to match the disabled stepper state in the design.
3. **Typography Fallback**:
   The Figma specification references `Gilroy` and `TT Norms Pro` (commercial fonts). `index.html` loads `Plus Jakarta Sans` from Google Fonts as a geometric sans-serif fallback while keeping `'Gilroy'` first in the font stack.
4. **Checkout & Learn More Modals**:
   Both `"Learn More"` and `"Checkout"` open accessible modals (`Esc` or backdrop click to dismiss) so shoppers can inspect product details and preview their configured bundle without leaving the builder.
