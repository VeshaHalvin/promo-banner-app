# Promo Banner Auto-Layout App — Design Spec

**Date:** 2026-07-07
**Status:** Approved (design), pending implementation plan

## 1. Overview

A single-user web app that automatically lays out **supermarket-style promo banners** (weekly grid flyers). The user maintains a product catalog (image, name, price), picks products, and they flow into template "slots" to produce a finished flyer. Output is a **print-ready PDF** and a **social-media PNG**.

The core idea: **templates are layouts with empty slots; products flow into the slots automatically.** The app does not generate design from scratch — it fills pre-defined slots, which is what makes "auto-layout" tractable.

### Goals
- Pick products from a catalog and auto-fill a grid flyer.
- Per-banner promo styling (discounted price with struck-through original, plus badges/stickers).
- Edit product data and promo text per banner without touching the master catalog.
- Ship with several ready-made templates, tweakable (colors, fonts, logo).
- Let the user **import their own artwork** as a background and drop product slots on top.
- Export to print PDF and social PNG.

### Non-goals (v1)
- No user accounts / multi-tenant (single user, one shop).
- No full drag-and-drop template builder from a blank canvas (phase 2).
- No importing editable design files (PSD/Figma/Canva) — only flat background images.
- No true CMYK print pipeline (high-res raster PDF is sufficient for flyers).

## 2. Users & scale
- **One user, one shop.** No login.
- Catalog size: expected tens to low hundreds of products.
- Data lives locally in the browser; a JSON backup export/import protects against loss.

## 3. Architecture (Approach A — client-side only)

```
UI Layer (React)
  - Catalog manager   - Banner builder
  - Template picker    - Export dialog
Template Engine
  - Template registry (built-in + imported templates)
  - Slot system: data -> layout
  - Theming (colors / fonts / logo overrides)
Data Layer (behind a repository interface)
  - ProductRepository  - BannerRepository  - TemplateRepository
  - CSV import  - backup export/import
  - Dexie/IndexedDB today; swappable to a backend later
Export Service
  - render DOM node -> PNG (social)
  - PNG -> PDF (print, chosen page size)
```

**Key decision:** the Data Layer sits behind a repository interface. Today it is IndexedDB; swapping to a real backend later (a full-stack "Approach B") touches only that layer, not the UI or templates.

### Tech stack
- **React + TypeScript + Vite** — component model fits templates/slots; static build hosts anywhere.
- **Tailwind CSS** — styling for app UI and templates.
- **Dexie.js** (IndexedDB) — local storage of products, banners, templates, and image blobs.
- **modern-screenshot / html-to-image** — render a template DOM node to high-res PNG.
- **jsPDF** — wrap the rendered PNG into a print PDF at a chosen page size.
- **Zustand** — lightweight state for the banner currently being edited.

## 4. Data model

### Product — a catalog item
```
Product {
  id            string
  name          string          // "Fresh Bananas"
  price         number          // regular price, e.g. 2.99
  imageBlob     Blob            // stored in IndexedDB
  unit?         string          // "per kg", "each"
  category?     string          // for catalog filtering
  createdAt     number
}
```

### Banner — one saved flyer
```
Banner {
  id            string
  title         string          // "Weekend Sale — July"
  templateId    string          // which template it uses
  theme         ThemeOverrides  // colors, fonts, logo for this banner
  headerText    string          // "WEEKEND SPECIALS"
  items         BannerItem[]    // products placed into slots
  updatedAt     number
}
```

### BannerItem — a product placed in a slot, with promo overrides
```
BannerItem {
  productId     string          // links to a Product
  slotIndex     number          // grid position
  salePrice?    number          // if set -> old price shows struck-through
  badge?        { text: string; style: 'starburst' | 'tag' }  // "20% OFF"
  nameOverride?  string         // per-banner text edit (catalog unchanged)
  priceOverride? number
}
```

**Design decisions:**
- **Promo lives on `BannerItem`, not `Product`.** The master catalog price is untouched; a specific banner can put an item on sale with a badge.
- **Per-banner overrides** (`nameOverride`, `priceOverride`) let the user tweak text on one flyer without editing the catalog.

### Template
```
Template {
  id            string
  name          string          // "Classic Grid", "Bold Sale"
  kind          'built-in' | 'background-image'
  pageShape     'flyer-a4' | 'square-1080' | 'story-1080x1920'
  grid          { rows: number; cols: number; gap: number }
  header        HeaderConfig    // title/logo placement (built-in kind)
  slotRenderer  component ref   // how ONE product cell looks
  defaultTheme  Theme           // colors, fonts

  // background-image kind only:
  backgroundBlob? Blob          // the uploaded artwork
  slotArea?      { x, y, w, h } // where the grid sits on the image (%)
}
```

## 5. Template engine & slot system

- A **template** arranges N slots in a grid with a header. It does not care what is inside a slot.
- The **slot renderer** is one small component: given a product + its promo, draw one cell (image, name, price; struck-through old price and badge when present). It does not care about the grid or page.
- Adding a built-in template = adding one entry to the **template registry**.
- v1 built-in templates and phase-2 custom templates **share one format**, so no rework later.

### v1 "tweak" scope (middle-ground)
Per banner the user can change: **primary/accent colors, font pairing, logo**, and swap templates. The user **cannot** freely move slots in v1 — that is the phase-2 editor. Exception: the **background-image** import lets the user position the whole grid (rows, cols, position, spacing) over their artwork.

### Starter templates (all four in v1)
1. **Classic Grid** — white cells on a colored board, 3-column, scalable rows. Everyday supermarket look.
2. **Bold Sale** — high-contrast, few large products. Headline promo.
3. **Fresh Market** — soft greens, logo slot in header. Grocers/produce.
4. **Compact Deals** — dense 4-across grid to pack many items.

### Background-image import ("import a design")
The user designs the look elsewhere (Canva/Photoshop/downloaded template), exports a flat image, and uploads it. It becomes a **background-image template**: background artwork + a grid of product slots the user positions over the blank product areas. Reuses the same slot renderer, product/promo data, and export path. Serves as a lightweight "make your own design" path in v1 before the full editor.

## 6. Promo styling
- **Discounted price**: new price prominent, original price struck through (driven by `BannerItem.salePrice`).
- **Badge/sticker**: starburst ("-30%", "NEW") or tag ("2 FOR 1", "HOT"), driven by `BannerItem.badge`.
- Products may also show a plain price with no promo.

## 7. App screens
1. **Catalog** — product list; add/edit/delete (form: image, name, price, unit, category); **spreadsheet import** (CSV/Excel) with a column-mapping step and per-row validation; **backup export/import** (JSON).
2. **Banners** — list of saved flyers; create/duplicate/delete.
3. **Builder** — pick template (or import background), pick products into slots, set per-item sale price/badge, edit header text, tweak theme (colors/font/logo); live preview.
4. **Export** — choose Social PNG (square 1080, story 1080×1920) or Print PDF (A4); pick resolution; download.

## 8. Export flow
```
Builder preview (a DOM node)
  -> render at high scale (e.g. 3x)
  -> modern-screenshot -> PNG blob
       -> download as PNG (social)
       -> jsPDF: place PNG on A4 -> download PDF (print)
```
One rendering path feeds both outputs so PNG and PDF match. Fonts and images are embedded before capture so nothing renders blank.

## 9. Error handling
- **Bad image upload** (too big / wrong type): validate, downscale large images before storing, clear message.
- **Spreadsheet import** with missing columns / bad prices: preview + per-row validation; skip-and-report bad rows rather than failing the whole import.
- **Storage quota (IndexedDB) full**: detect, warn, point to backup/cleanup.
- **Export of a very large flyer**: cap resolution sensibly, show progress state.

## 10. Testing
- **Unit tests**: CSV parsing/mapping, price/discount formatting, slot-filling, template config validation.
- **Component tests**: slot renderer and each template (product + promo -> expected text/badge).
- **Manual/E2E checklist**: export path (PNG/PDF visually correct), since pixel output is hard to assert automatically.

## 11. Phase 2 (out of scope now, but designed for)
- Full drag-and-drop template builder producing the same `Template` format.
- Optional backend (Approach B) behind the existing repository interface, for larger catalogs or multi-shop accounts.
