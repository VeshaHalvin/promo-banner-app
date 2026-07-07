# Promo Banner Auto-Layout App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a client-side web app that lets one shop keep a product catalog and auto-lay-out supermarket-style grid promo flyers, exporting them as social PNG and print PDF.

**Architecture:** A React + TypeScript + Vite single-page app. All data (products, banners, imported templates, image blobs) lives locally in IndexedDB via Dexie, behind a repository interface so a backend can replace it later. Templates are layouts with "slots"; a single `SlotRenderer` draws one product cell (image, name, price, struck-through old price, promo badge), and each template arranges N slots plus a header. Export renders the live preview DOM node to a high-res PNG, then wraps it in a PDF.

**Tech Stack:** React 18, TypeScript, Vite, Tailwind CSS, Dexie (IndexedDB), Zustand, PapaParse (CSV), SheetJS/`xlsx` (Excel), `modern-screenshot` (DOM→PNG), jsPDF (PNG→PDF). Tests: Vitest + @testing-library/react + jsdom + fake-indexeddb.

## Global Constraints

- Runtime: browser only. No backend, no network calls for core features.
- Single user, one shop. No auth, no accounts.
- All persistence goes through repository modules in `src/repositories/`. UI and templates never touch Dexie directly.
- Money is stored as a JS `number` in major units (e.g. `2.99`), formatted for display with a fixed currency prefix `$` and 2 decimals via `formatPrice`.
- IDs are generated only via `newId()` (`src/lib/id.ts`).
- Package manager: `npm`. Node 18+.
- Every task ends by running its tests green and committing.

---

## File Structure

```
src/
  main.tsx                     app entry
  App.tsx                      tab routing (Catalog / Banners / Builder)
  index.css                    tailwind entry
  lib/
    id.ts                      newId()
    money.ts                   formatPrice(), discountPercent()
    image.ts                   validateImageFile(), downscaleImage()
    csv.ts                     parseSpreadsheet(), mapRowsToDrafts()
  db/
    types.ts                   Product, Banner, BannerItem, Badge, Theme, StoredTemplate
    schema.ts                  Dexie subclass + tables
  repositories/
    productRepository.ts
    bannerRepository.ts
    templateRepository.ts
    backup.ts                  exportBackup(), importBackup()
  templates/
    types.ts                   TemplateDef, SlotData, HeaderConfig
    fillSlots.ts               resolveItems()
    SlotRenderer.tsx           one product cell
    registry.ts                BUILT_IN_TEMPLATES
    ClassicGrid.tsx
    BoldSale.tsx
    FreshMarket.tsx
    CompactDeals.tsx
    BackgroundImage.tsx
  builder/
    builderStore.ts            Zustand store for the active banner
    BannerCanvas.tsx           renders active template + theme (the export target)
  export/
    exportService.ts           renderNodeToPng(), pngBlobToPdf()
  screens/
    CatalogScreen.tsx
    ProductForm.tsx
    CsvImportDialog.tsx
    BannersScreen.tsx
    BuilderScreen.tsx
    ExportDialog.tsx
```

Tests live next to their module as `*.test.ts(x)`.

---

## Phase 0 — Project scaffold

### Task 1: Scaffold Vite + React + TS + Tailwind + Vitest

**Files:**
- Create: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/setupTests.ts`
- Test: `src/lib/smoke.test.ts`

**Interfaces:**
- Produces: a runnable dev server (`npm run dev`), a test runner (`npm test`), Tailwind classes available app-wide.

- [ ] **Step 1: Create the Vite React-TS project and install deps**

```bash
cd "D:/auto layout"
npm create vite@latest . -- --template react-ts
npm install
npm install dexie zustand papaparse xlsx modern-screenshot jspdf
npm install -D tailwindcss postcss autoprefixer vitest @testing-library/react @testing-library/jest-dom jsdom fake-indexeddb @types/papaparse
npx tailwindcss init -p
```

- [ ] **Step 2: Configure Tailwind**

Set `tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: [],
};
```

Replace `src/index.css` with:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 3: Configure Vitest**

Create `vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
  },
});
```

Create `src/setupTests.ts`:
```ts
import '@testing-library/jest-dom';
```

Add scripts to `package.json`:
```json
"scripts": {
  "dev": "vite",
  "build": "tsc -b && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "test:watch": "vitest"
}
```

- [ ] **Step 4: Write a smoke test**

Create `src/lib/smoke.test.ts`:
```ts
import { describe, it, expect } from 'vitest';

describe('smoke', () => {
  it('runs the test runner', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 5: Run tests and build**

Run: `npm test`
Expected: 1 passing test.
Run: `npm run build`
Expected: build succeeds, no type errors.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite React TS app with Tailwind and Vitest"
```

---

## Phase 1 — Core utilities & data layer

### Task 2: Domain types

**Files:**
- Create: `src/db/types.ts`, `src/templates/types.ts`

**Interfaces:**
- Produces: all shared types used across the app.

- [ ] **Step 1: Write `src/db/types.ts`**

```ts
export interface Product {
  id: string;
  name: string;
  price: number;        // regular price, major units
  imageBlob: Blob | null;
  unit?: string;        // "per kg", "each"
  category?: string;
  createdAt: number;
}

export type BadgeStyle = 'starburst' | 'tag';

export interface Badge {
  text: string;         // "20% OFF", "NEW"
  style: BadgeStyle;
}

export interface BannerItem {
  productId: string;
  slotIndex: number;
  salePrice?: number;   // if set, old price shows struck-through
  badge?: Badge;
  nameOverride?: string;
  priceOverride?: number;
}

export interface Theme {
  primary: string;      // hex, e.g. "#d90429"
  accent: string;
  fontFamily: string;   // CSS font-family value
  logoBlob?: Blob | null;
}

export interface Banner {
  id: string;
  title: string;
  templateId: string;
  theme: Theme;
  headerText: string;
  items: BannerItem[];
  updatedAt: number;
}

// A user-imported background-image template, persisted in IndexedDB.
export interface StoredTemplate {
  id: string;
  name: string;
  kind: 'background-image';
  pageShape: PageShape;
  backgroundBlob: Blob;
  slotArea: { x: number; y: number; w: number; h: number }; // percentages 0..100
  grid: { rows: number; cols: number; gap: number };
  createdAt: number;
}

export type PageShape = 'flyer-a4' | 'square-1080' | 'story-1080x1920';
```

- [ ] **Step 2: Write `src/templates/types.ts`**

```ts
import type { Badge, PageShape, Product, Theme } from '../db/types';

// Fully-resolved data for one slot, ready to render.
export interface SlotData {
  slotIndex: number;
  product: Product;
  displayName: string;
  price: number;         // the price to show large
  oldPrice?: number;     // struck-through, only when discounted
  badge?: Badge;
}

export interface HeaderConfig {
  showLogo: boolean;
}

// A built-in template definition (code-defined, not persisted).
export interface TemplateDef {
  id: string;
  name: string;
  kind: 'built-in';
  pageShape: PageShape;
  grid: { rows: number; cols: number; gap: number };
  header: HeaderConfig;
  defaultTheme: Theme;
  // React component that renders the whole flyer given resolved slots.
  Component: React.ComponentType<TemplateRenderProps>;
}

export interface TemplateRenderProps {
  headerText: string;
  theme: Theme;
  logoUrl?: string;       // object URL for the logo, if any
  slots: SlotData[];      // length === rows*cols; may include gaps? No—see fillSlots
  slotCount: number;      // rows*cols
}
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/db/types.ts src/templates/types.ts
git commit -m "feat: add domain types"
```

---

### Task 3: Money helpers (`formatPrice`, `discountPercent`)

**Files:**
- Create: `src/lib/money.ts`, `src/lib/money.test.ts`

**Interfaces:**
- Produces:
  - `formatPrice(value: number): string` → `"$2.99"`
  - `discountPercent(regular: number, sale: number): number` → integer percent, floored, clamped to `0..99`; returns `0` if `regular <= 0` or `sale >= regular`.

- [ ] **Step 1: Write the failing test**

`src/lib/money.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { formatPrice, discountPercent } from './money';

describe('formatPrice', () => {
  it('formats to 2 decimals with $', () => {
    expect(formatPrice(2.9)).toBe('$2.90');
    expect(formatPrice(2)).toBe('$2.00');
    expect(formatPrice(1234.5)).toBe('$1234.50');
  });
});

describe('discountPercent', () => {
  it('floors the percent', () => {
    expect(discountPercent(2.99, 1.99)).toBe(33);
  });
  it('returns 0 when no real discount', () => {
    expect(discountPercent(2.99, 2.99)).toBe(0);
    expect(discountPercent(2.99, 3.5)).toBe(0);
    expect(discountPercent(0, 1)).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- money`
Expected: FAIL, `formatPrice` not defined.

- [ ] **Step 3: Write minimal implementation**

`src/lib/money.ts`:
```ts
export function formatPrice(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function discountPercent(regular: number, sale: number): number {
  if (regular <= 0 || sale >= regular) return 0;
  const pct = Math.floor((1 - sale / regular) * 100);
  return Math.min(99, Math.max(0, pct));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- money`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/money.ts src/lib/money.test.ts
git commit -m "feat: add money formatting and discount helpers"
```

---

### Task 4: ID helper

**Files:**
- Create: `src/lib/id.ts`, `src/lib/id.test.ts`

**Interfaces:**
- Produces: `newId(): string` — a unique string id (UUID v4 when available).

- [ ] **Step 1: Write the failing test**

`src/lib/id.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { newId } from './id';

describe('newId', () => {
  it('produces unique non-empty strings', () => {
    const a = newId();
    const b = newId();
    expect(a).toBeTruthy();
    expect(typeof a).toBe('string');
    expect(a).not.toBe(b);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- id`
Expected: FAIL, `newId` not defined.

- [ ] **Step 3: Write minimal implementation**

`src/lib/id.ts`:
```ts
export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- id`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/id.ts src/lib/id.test.ts
git commit -m "feat: add id helper"
```

---

### Task 5: Image validation & downscale

**Files:**
- Create: `src/lib/image.ts`, `src/lib/image.test.ts`

**Interfaces:**
- Produces:
  - `validateImageFile(file: File): { ok: true } | { ok: false; reason: string }` — rejects non-images and files over `MAX_UPLOAD_BYTES` (8 MB).
  - `MAX_UPLOAD_BYTES: number`
  - `downscaleImage(file: File, maxDim?: number): Promise<Blob>` — resizes so the longest side ≤ `maxDim` (default 1000) using a canvas; returns a JPEG/PNG blob. (Not unit-tested — depends on real canvas; validated manually.)

- [ ] **Step 1: Write the failing test (validation logic only)**

`src/lib/image.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { validateImageFile, MAX_UPLOAD_BYTES } from './image';

function fakeFile(type: string, size: number): File {
  const blob = new Blob([new Uint8Array(0)], { type });
  return new File([blob], 'x', { type, lastModified: Date.now(), ...{} } as any) &&
    Object.defineProperty(new File([blob], 'x', { type }), 'size', { value: size });
}

describe('validateImageFile', () => {
  it('accepts a small image', () => {
    expect(validateImageFile(fakeFile('image/png', 1000)).ok).toBe(true);
  });
  it('rejects non-images', () => {
    const r = validateImageFile(fakeFile('application/pdf', 1000));
    expect(r.ok).toBe(false);
  });
  it('rejects oversized files', () => {
    const r = validateImageFile(fakeFile('image/png', MAX_UPLOAD_BYTES + 1));
    expect(r.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- image`
Expected: FAIL, `validateImageFile` not defined.

- [ ] **Step 3: Write minimal implementation**

`src/lib/image.ts`:
```ts
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function validateImageFile(
  file: File,
): { ok: true } | { ok: false; reason: string } {
  if (!file.type.startsWith('image/')) {
    return { ok: false, reason: 'File must be an image.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: 'Image must be 8 MB or smaller.' };
  }
  return { ok: true };
}

export async function downscaleImage(file: File, maxDim = 1000): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, w, h);
  return await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.9),
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- image`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/image.ts src/lib/image.test.ts
git commit -m "feat: add image validation and downscale helpers"
```

---

### Task 6: Dexie schema

**Files:**
- Create: `src/db/schema.ts`

**Interfaces:**
- Produces: `db` — a Dexie instance with tables `products`, `banners`, `templates`, typed via `Product`, `Banner`, `StoredTemplate`.

- [ ] **Step 1: Write `src/db/schema.ts`**

```ts
import Dexie, { type Table } from 'dexie';
import type { Product, Banner, StoredTemplate } from './types';

export class AppDb extends Dexie {
  products!: Table<Product, string>;
  banners!: Table<Banner, string>;
  templates!: Table<StoredTemplate, string>;

  constructor() {
    super('promo-banner-db');
    this.version(1).stores({
      products: 'id, name, category, createdAt',
      banners: 'id, title, updatedAt',
      templates: 'id, name, createdAt',
    });
  }
}

export const db = new AppDb();
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/db/schema.ts
git commit -m "feat: add Dexie schema"
```

---

### Task 7: Product repository

**Files:**
- Create: `src/repositories/productRepository.ts`, `src/repositories/productRepository.test.ts`

**Interfaces:**
- Consumes: `db` (Task 6), `newId` (Task 4), `Product` (Task 2).
- Produces:
  - `createProduct(draft: Omit<Product,'id'|'createdAt'>): Promise<Product>`
  - `updateProduct(id: string, patch: Partial<Omit<Product,'id'>>): Promise<void>`
  - `deleteProduct(id: string): Promise<void>`
  - `getProduct(id: string): Promise<Product | undefined>`
  - `listProducts(): Promise<Product[]>` (sorted by `createdAt` desc)

- [ ] **Step 1: Write the failing test**

`src/repositories/productRepository.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import {
  createProduct, updateProduct, deleteProduct, getProduct, listProducts,
} from './productRepository';

beforeEach(async () => {
  await db.products.clear();
});

describe('productRepository', () => {
  it('creates and reads a product', async () => {
    const p = await createProduct({ name: 'Bananas', price: 2.99, imageBlob: null });
    expect(p.id).toBeTruthy();
    const got = await getProduct(p.id);
    expect(got?.name).toBe('Bananas');
  });

  it('updates a product', async () => {
    const p = await createProduct({ name: 'Milk', price: 2.5, imageBlob: null });
    await updateProduct(p.id, { price: 2.0 });
    expect((await getProduct(p.id))?.price).toBe(2.0);
  });

  it('deletes a product', async () => {
    const p = await createProduct({ name: 'Eggs', price: 3.2, imageBlob: null });
    await deleteProduct(p.id);
    expect(await getProduct(p.id)).toBeUndefined();
  });

  it('lists newest first', async () => {
    const a = await createProduct({ name: 'A', price: 1, imageBlob: null });
    const b = await createProduct({ name: 'B', price: 1, imageBlob: null });
    const list = await listProducts();
    expect(list[0].id).toBe(b.id);
    expect(list[1].id).toBe(a.id);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- productRepository`
Expected: FAIL, functions not defined.

- [ ] **Step 3: Write minimal implementation**

`src/repositories/productRepository.ts`:
```ts
import { db } from '../db/schema';
import { newId } from '../lib/id';
import type { Product } from '../db/types';

export async function createProduct(
  draft: Omit<Product, 'id' | 'createdAt'>,
): Promise<Product> {
  const product: Product = { ...draft, id: newId(), createdAt: Date.now() };
  await db.products.add(product);
  return product;
}

export async function updateProduct(
  id: string,
  patch: Partial<Omit<Product, 'id'>>,
): Promise<void> {
  await db.products.update(id, patch);
}

export async function deleteProduct(id: string): Promise<void> {
  await db.products.delete(id);
}

export async function getProduct(id: string): Promise<Product | undefined> {
  return db.products.get(id);
}

export async function listProducts(): Promise<Product[]> {
  const all = await db.products.toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- productRepository`
Expected: PASS (all 4).

- [ ] **Step 5: Commit**

```bash
git add src/repositories/productRepository.ts src/repositories/productRepository.test.ts
git commit -m "feat: add product repository"
```

---

### Task 8: Banner repository

**Files:**
- Create: `src/repositories/bannerRepository.ts`, `src/repositories/bannerRepository.test.ts`

**Interfaces:**
- Consumes: `db`, `newId`, `Banner`, `Theme` (Task 2).
- Produces:
  - `DEFAULT_THEME: Theme`
  - `createBanner(templateId: string): Promise<Banner>` — new empty banner with default theme, `headerText: 'WEEKLY SPECIALS'`, `title: 'Untitled banner'`, `items: []`.
  - `saveBanner(banner: Banner): Promise<void>` — upsert, sets `updatedAt`.
  - `getBanner(id: string): Promise<Banner | undefined>`
  - `listBanners(): Promise<Banner[]>` (newest `updatedAt` first)
  - `deleteBanner(id: string): Promise<void>`
  - `duplicateBanner(id: string): Promise<Banner>`

- [ ] **Step 1: Write the failing test**

`src/repositories/bannerRepository.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import {
  createBanner, saveBanner, getBanner, listBanners, deleteBanner, duplicateBanner,
} from './bannerRepository';

beforeEach(async () => {
  await db.banners.clear();
});

describe('bannerRepository', () => {
  it('creates a banner with defaults', async () => {
    const b = await createBanner('classic-grid');
    expect(b.templateId).toBe('classic-grid');
    expect(b.items).toEqual([]);
    expect(b.theme.primary).toBeTruthy();
  });

  it('saves and reads', async () => {
    const b = await createBanner('classic-grid');
    b.title = 'Sale';
    await saveBanner(b);
    expect((await getBanner(b.id))?.title).toBe('Sale');
  });

  it('duplicates with a new id', async () => {
    const b = await createBanner('classic-grid');
    await saveBanner(b);
    const copy = await duplicateBanner(b.id);
    expect(copy.id).not.toBe(b.id);
    expect(copy.templateId).toBe(b.templateId);
    expect(await getBanner(copy.id)).toBeTruthy();
  });

  it('deletes', async () => {
    const b = await createBanner('classic-grid');
    await saveBanner(b);
    await deleteBanner(b.id);
    expect(await getBanner(b.id)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- bannerRepository`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/repositories/bannerRepository.ts`:
```ts
import { db } from '../db/schema';
import { newId } from '../lib/id';
import type { Banner, Theme } from '../db/types';

export const DEFAULT_THEME: Theme = {
  primary: '#d90429',
  accent: '#ffd400',
  fontFamily: 'system-ui, sans-serif',
  logoBlob: null,
};

export async function createBanner(templateId: string): Promise<Banner> {
  const banner: Banner = {
    id: newId(),
    title: 'Untitled banner',
    templateId,
    theme: { ...DEFAULT_THEME },
    headerText: 'WEEKLY SPECIALS',
    items: [],
    updatedAt: Date.now(),
  };
  await db.banners.add(banner);
  return banner;
}

export async function saveBanner(banner: Banner): Promise<void> {
  await db.banners.put({ ...banner, updatedAt: Date.now() });
}

export async function getBanner(id: string): Promise<Banner | undefined> {
  return db.banners.get(id);
}

export async function listBanners(): Promise<Banner[]> {
  const all = await db.banners.toArray();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteBanner(id: string): Promise<void> {
  await db.banners.delete(id);
}

export async function duplicateBanner(id: string): Promise<Banner> {
  const src = await db.banners.get(id);
  if (!src) throw new Error('Banner not found');
  const copy: Banner = {
    ...src,
    id: newId(),
    title: `${src.title} (copy)`,
    items: src.items.map((i) => ({ ...i })),
    theme: { ...src.theme },
    updatedAt: Date.now(),
  };
  await db.banners.add(copy);
  return copy;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- bannerRepository`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/repositories/bannerRepository.ts src/repositories/bannerRepository.test.ts
git commit -m "feat: add banner repository"
```

---

### Task 9: Template repository (imported background templates)

**Files:**
- Create: `src/repositories/templateRepository.ts`, `src/repositories/templateRepository.test.ts`

**Interfaces:**
- Consumes: `db`, `newId`, `StoredTemplate` (Task 2).
- Produces:
  - `createImportedTemplate(draft: Omit<StoredTemplate,'id'|'createdAt'|'kind'>): Promise<StoredTemplate>` (sets `kind: 'background-image'`)
  - `listImportedTemplates(): Promise<StoredTemplate[]>`
  - `getImportedTemplate(id: string): Promise<StoredTemplate | undefined>`
  - `deleteImportedTemplate(id: string): Promise<void>`

- [ ] **Step 1: Write the failing test**

`src/repositories/templateRepository.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import {
  createImportedTemplate, listImportedTemplates, getImportedTemplate, deleteImportedTemplate,
} from './templateRepository';

beforeEach(async () => {
  await db.templates.clear();
});

const draft = () => ({
  name: 'My Flyer',
  pageShape: 'flyer-a4' as const,
  backgroundBlob: new Blob(['x'], { type: 'image/png' }),
  slotArea: { x: 8, y: 26, w: 84, h: 58 },
  grid: { rows: 2, cols: 2, gap: 5 },
});

describe('templateRepository', () => {
  it('creates an imported template with kind set', async () => {
    const t = await createImportedTemplate(draft());
    expect(t.kind).toBe('background-image');
    expect(t.id).toBeTruthy();
  });

  it('lists and deletes', async () => {
    const t = await createImportedTemplate(draft());
    expect(await getImportedTemplate(t.id)).toBeTruthy();
    expect((await listImportedTemplates()).length).toBe(1);
    await deleteImportedTemplate(t.id);
    expect(await getImportedTemplate(t.id)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- templateRepository`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/repositories/templateRepository.ts`:
```ts
import { db } from '../db/schema';
import { newId } from '../lib/id';
import type { StoredTemplate } from '../db/types';

export async function createImportedTemplate(
  draft: Omit<StoredTemplate, 'id' | 'createdAt' | 'kind'>,
): Promise<StoredTemplate> {
  const t: StoredTemplate = {
    ...draft,
    kind: 'background-image',
    id: newId(),
    createdAt: Date.now(),
  };
  await db.templates.add(t);
  return t;
}

export async function listImportedTemplates(): Promise<StoredTemplate[]> {
  const all = await db.templates.toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getImportedTemplate(
  id: string,
): Promise<StoredTemplate | undefined> {
  return db.templates.get(id);
}

export async function deleteImportedTemplate(id: string): Promise<void> {
  await db.templates.delete(id);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- templateRepository`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/repositories/templateRepository.ts src/repositories/templateRepository.test.ts
git commit -m "feat: add imported-template repository"
```

---

### Task 10: Backup export/import (JSON)

**Files:**
- Create: `src/repositories/backup.ts`, `src/repositories/backup.test.ts`

**Interfaces:**
- Consumes: `db`.
- Produces:
  - `exportBackup(): Promise<Blob>` — JSON blob with products (images base64), banners, templates.
  - `importBackup(json: string): Promise<void>` — replaces all tables from a backup JSON string.
  - Internal helpers `blobToDataUrl`, `dataUrlToBlob` (exported for testing).

- [ ] **Step 1: Write the failing test**

`src/repositories/backup.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import { exportBackup, importBackup } from './backup';
import { createProduct } from './productRepository';

beforeEach(async () => {
  await db.products.clear();
  await db.banners.clear();
  await db.templates.clear();
});

describe('backup', () => {
  it('round-trips products through export/import', async () => {
    await createProduct({ name: 'Bananas', price: 2.99, imageBlob: null });
    const blob = await exportBackup();
    const json = await blob.text();

    await db.products.clear();
    expect((await db.products.toArray()).length).toBe(0);

    await importBackup(json);
    const products = await db.products.toArray();
    expect(products.length).toBe(1);
    expect(products[0].name).toBe('Bananas');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- backup`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/repositories/backup.ts`:
```ts
import { db } from '../db/schema';
import type { Banner, Product, StoredTemplate } from '../db/types';

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

interface BackupShape {
  version: 1;
  products: Array<Omit<Product, 'imageBlob'> & { image: string | null }>;
  banners: Array<Omit<Banner, 'theme'> & { theme: any }>;
  templates: Array<Omit<StoredTemplate, 'backgroundBlob'> & { background: string }>;
}

export async function exportBackup(): Promise<Blob> {
  const products = await db.products.toArray();
  const banners = await db.banners.toArray();
  const templates = await db.templates.toArray();

  const payload: BackupShape = {
    version: 1,
    products: await Promise.all(
      products.map(async (p) => ({
        ...p,
        image: p.imageBlob ? await blobToDataUrl(p.imageBlob) : null,
        imageBlob: undefined as never,
      })),
    ),
    banners: await Promise.all(
      banners.map(async (b) => ({
        ...b,
        theme: {
          ...b.theme,
          logoBlob: undefined,
          logo: b.theme.logoBlob ? await blobToDataUrl(b.theme.logoBlob) : null,
        },
      })),
    ),
    templates: await Promise.all(
      templates.map(async (t) => ({
        ...t,
        background: await blobToDataUrl(t.backgroundBlob),
        backgroundBlob: undefined as never,
      })),
    ),
  };

  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

export async function importBackup(json: string): Promise<void> {
  const data = JSON.parse(json) as BackupShape;

  const products: Product[] = await Promise.all(
    data.products.map(async ({ image, ...rest }) => ({
      ...(rest as any),
      imageBlob: image ? await dataUrlToBlob(image) : null,
    })),
  );

  const banners: Banner[] = await Promise.all(
    data.banners.map(async ({ theme, ...rest }) => ({
      ...(rest as any),
      theme: {
        primary: theme.primary,
        accent: theme.accent,
        fontFamily: theme.fontFamily,
        logoBlob: theme.logo ? await dataUrlToBlob(theme.logo) : null,
      },
    })),
  );

  const templates: StoredTemplate[] = await Promise.all(
    data.templates.map(async ({ background, ...rest }) => ({
      ...(rest as any),
      backgroundBlob: await dataUrlToBlob(background),
    })),
  );

  await db.transaction('rw', db.products, db.banners, db.templates, async () => {
    await db.products.clear();
    await db.banners.clear();
    await db.templates.clear();
    await db.products.bulkAdd(products);
    await db.banners.bulkAdd(banners);
    await db.templates.bulkAdd(templates);
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- backup`
Expected: PASS.

> Note: `fetch` on data URLs works in jsdom via `whatwg-fetch`/undici in Node 18. If the test environment lacks it, add `import 'whatwg-fetch'` to `src/setupTests.ts`.

- [ ] **Step 5: Commit**

```bash
git add src/repositories/backup.ts src/repositories/backup.test.ts src/setupTests.ts
git commit -m "feat: add JSON backup export/import"
```

---

### Task 11: Spreadsheet parsing & row mapping

**Files:**
- Create: `src/lib/csv.ts`, `src/lib/csv.test.ts`

**Interfaces:**
- Consumes: PapaParse, `xlsx`.
- Produces:
  - `type RawRow = Record<string, string>`
  - `type ColumnMap = { name: string; price: string; unit?: string; category?: string }` (values are source column headers)
  - `type ProductDraft = { name: string; price: number; unit?: string; category?: string }`
  - `parseSpreadsheet(file: File): Promise<{ headers: string[]; rows: RawRow[] }>` — supports CSV (PapaParse) and .xlsx/.xls (SheetJS), chosen by file extension.
  - `mapRowsToDrafts(rows: RawRow[], map: ColumnMap): { drafts: ProductDraft[]; errors: Array<{ row: number; reason: string }> }` — skips-and-reports rows with empty name or unparseable price.

- [ ] **Step 1: Write the failing test (mapping logic)**

`src/lib/csv.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { mapRowsToDrafts } from './csv';

describe('mapRowsToDrafts', () => {
  const rows = [
    { Name: 'Bananas', Price: '2.99', Unit: 'per kg' },
    { Name: '', Price: '1.00', Unit: '' },        // bad: no name
    { Name: 'Milk', Price: 'free', Unit: 'each' }, // bad: bad price
    { Name: 'Eggs', Price: '$3.20', Unit: '' },    // ok: currency stripped
  ];

  it('maps valid rows and reports bad ones', () => {
    const { drafts, errors } = mapRowsToDrafts(rows, {
      name: 'Name', price: 'Price', unit: 'Unit',
    });
    expect(drafts).toEqual([
      { name: 'Bananas', price: 2.99, unit: 'per kg', category: undefined },
      { name: 'Eggs', price: 3.2, unit: undefined, category: undefined },
    ]);
    expect(errors.map((e) => e.row)).toEqual([2, 3]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- csv`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/lib/csv.ts`:
```ts
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export type RawRow = Record<string, string>;
export interface ColumnMap {
  name: string;
  price: string;
  unit?: string;
  category?: string;
}
export interface ProductDraft {
  name: string;
  price: number;
  unit?: string;
  category?: string;
}

export async function parseSpreadsheet(
  file: File,
): Promise<{ headers: string[]; rows: RawRow[] }> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<RawRow>(sheet, { defval: '', raw: false });
    const headers = rows.length ? Object.keys(rows[0]) : [];
    return { headers, rows };
  }
  const text = await file.text();
  const parsed = Papa.parse<RawRow>(text, { header: true, skipEmptyLines: true });
  return { headers: parsed.meta.fields ?? [], rows: parsed.data };
}

function parsePrice(raw: string): number | null {
  const cleaned = (raw ?? '').replace(/[^0-9.\-]/g, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function mapRowsToDrafts(
  rows: RawRow[],
  map: ColumnMap,
): { drafts: ProductDraft[]; errors: Array<{ row: number; reason: string }> } {
  const drafts: ProductDraft[] = [];
  const errors: Array<{ row: number; reason: string }> = [];

  rows.forEach((row, i) => {
    const name = (row[map.name] ?? '').trim();
    if (!name) {
      errors.push({ row: i, reason: 'Missing name' });
      return;
    }
    const price = parsePrice(row[map.price]);
    if (price === null) {
      errors.push({ row: i, reason: 'Invalid price' });
      return;
    }
    drafts.push({
      name,
      price,
      unit: map.unit ? row[map.unit]?.trim() || undefined : undefined,
      category: map.category ? row[map.category]?.trim() || undefined : undefined,
    });
  });

  return { drafts, errors };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- csv`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/csv.ts src/lib/csv.test.ts
git commit -m "feat: add spreadsheet parsing and row mapping"
```

---

## Phase 2 — Template engine

### Task 12: Slot resolution (`resolveItems`)

**Files:**
- Create: `src/templates/fillSlots.ts`, `src/templates/fillSlots.test.ts`

**Interfaces:**
- Consumes: `BannerItem`, `Product` (Task 2), `SlotData` (Task 2 templates/types), `discountPercent` (Task 3).
- Produces:
  - `resolveItems(items: BannerItem[], products: Map<string, Product>): SlotData[]` — for each item whose product exists, produce `SlotData`: `displayName` from `nameOverride ?? product.name`; base price from `priceOverride ?? product.price`; if `salePrice` set and `< base`, then `price = salePrice`, `oldPrice = base`, else `price = base`, no `oldPrice`. Sorted by `slotIndex`. Items with missing products are dropped.

- [ ] **Step 1: Write the failing test**

`src/templates/fillSlots.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { resolveItems } from './fillSlots';
import type { Product, BannerItem } from '../db/types';

const product = (id: string, name: string, price: number): Product => ({
  id, name, price, imageBlob: null, createdAt: 0,
});

describe('resolveItems', () => {
  const products = new Map<string, Product>([
    ['p1', product('p1', 'Bananas', 2.99)],
    ['p2', product('p2', 'Milk', 2.5)],
  ]);

  it('applies sale price and old price', () => {
    const items: BannerItem[] = [{ productId: 'p1', slotIndex: 0, salePrice: 1.99 }];
    const [slot] = resolveItems(items, products);
    expect(slot.price).toBe(1.99);
    expect(slot.oldPrice).toBe(2.99);
    expect(slot.displayName).toBe('Bananas');
  });

  it('uses overrides and drops missing products, sorts by slotIndex', () => {
    const items: BannerItem[] = [
      { productId: 'p2', slotIndex: 2, nameOverride: 'Fresh Milk', priceOverride: 2.0 },
      { productId: 'missing', slotIndex: 1 },
      { productId: 'p1', slotIndex: 0 },
    ];
    const slots = resolveItems(items, products);
    expect(slots.map((s) => s.slotIndex)).toEqual([0, 2]);
    expect(slots[1].displayName).toBe('Fresh Milk');
    expect(slots[1].price).toBe(2.0);
    expect(slots[1].oldPrice).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- fillSlots`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/templates/fillSlots.ts`:
```ts
import type { BannerItem, Product } from '../db/types';
import type { SlotData } from './types';

export function resolveItems(
  items: BannerItem[],
  products: Map<string, Product>,
): SlotData[] {
  const resolved: SlotData[] = [];
  for (const item of items) {
    const product = products.get(item.productId);
    if (!product) continue;
    const base = item.priceOverride ?? product.price;
    const hasSale = item.salePrice != null && item.salePrice < base;
    resolved.push({
      slotIndex: item.slotIndex,
      product,
      displayName: item.nameOverride ?? product.name,
      price: hasSale ? (item.salePrice as number) : base,
      oldPrice: hasSale ? base : undefined,
      badge: item.badge,
    });
  }
  return resolved.sort((a, b) => a.slotIndex - b.slotIndex);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- fillSlots`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/templates/fillSlots.ts src/templates/fillSlots.test.ts
git commit -m "feat: add slot resolution logic"
```

---

### Task 13: SlotRenderer component

**Files:**
- Create: `src/templates/SlotRenderer.tsx`, `src/templates/SlotRenderer.test.tsx`

**Interfaces:**
- Consumes: `SlotData` (Task 2), `formatPrice` (Task 3), `Theme` (Task 2).
- Produces: `SlotRenderer({ slot, theme }: { slot: SlotData; theme: Theme })` — renders image (object URL from `slot.product.imageBlob`), name, price; if `oldPrice`, shows it struck-through; if `badge`, renders a starburst (circle) or tag. Uses `theme.primary` for the price color. An empty slot renders a placeholder when `slot` is `null`.

- [ ] **Step 1: Write the failing test**

`src/templates/SlotRenderer.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SlotRenderer } from './SlotRenderer';
import type { SlotData } from './types';
import type { Product, Theme } from '../db/types';

const theme: Theme = { primary: '#d90429', accent: '#ffd400', fontFamily: 'sans-serif', logoBlob: null };
const product: Product = { id: 'p1', name: 'Bananas', price: 2.99, imageBlob: null, createdAt: 0 };

describe('SlotRenderer', () => {
  it('shows name, sale price and struck-through old price', () => {
    const slot: SlotData = {
      slotIndex: 0, product, displayName: 'Bananas', price: 1.99, oldPrice: 2.99,
      badge: { text: '-33%', style: 'starburst' },
    };
    render(<SlotRenderer slot={slot} theme={theme} />);
    expect(screen.getByText('Bananas')).toBeInTheDocument();
    expect(screen.getByText('$1.99')).toBeInTheDocument();
    expect(screen.getByText('$2.99')).toBeInTheDocument();
    expect(screen.getByText('-33%')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- SlotRenderer`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/templates/SlotRenderer.tsx`:
```tsx
import { useMemo } from 'react';
import type { SlotData } from './types';
import type { Theme } from '../db/types';
import { formatPrice } from '../lib/money';

export function SlotRenderer({ slot, theme }: { slot: SlotData | null; theme: Theme }) {
  const imageUrl = useMemo(
    () => (slot?.product.imageBlob ? URL.createObjectURL(slot.product.imageBlob) : null),
    [slot?.product.imageBlob],
  );

  if (!slot) {
    return (
      <div className="flex items-center justify-center rounded border border-dashed border-gray-300 bg-black/5 text-xs text-gray-400">
        empty slot
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-start rounded bg-white p-2 shadow-sm">
      {slot.badge && (
        slot.badge.style === 'starburst' ? (
          <span
            className="absolute right-1 top-1 flex h-8 w-8 rotate-6 items-center justify-center rounded-full text-[10px] font-black text-white"
            style={{ background: theme.primary }}
          >
            {slot.badge.text}
          </span>
        ) : (
          <span
            className="absolute left-1 top-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
            style={{ background: theme.primary }}
          >
            {slot.badge.text}
          </span>
        )
      )}
      {imageUrl ? (
        <img src={imageUrl} alt={slot.displayName} className="mb-1 aspect-square w-3/4 rounded object-contain" />
      ) : (
        <div className="mb-1 aspect-square w-3/4 rounded bg-gradient-to-br from-slate-200 to-slate-300" />
      )}
      <div className="text-center text-xs font-semibold text-gray-800">{slot.displayName}</div>
      <div className="text-lg font-black leading-none" style={{ color: theme.primary }}>
        {formatPrice(slot.price)}
      </div>
      {slot.oldPrice != null && (
        <div className="text-xs text-gray-400 line-through">{formatPrice(slot.oldPrice)}</div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- SlotRenderer`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/templates/SlotRenderer.tsx src/templates/SlotRenderer.test.tsx
git commit -m "feat: add SlotRenderer component"
```

---

### Task 14: Four built-in templates + registry

**Files:**
- Create: `src/templates/ClassicGrid.tsx`, `src/templates/BoldSale.tsx`, `src/templates/FreshMarket.tsx`, `src/templates/CompactDeals.tsx`, `src/templates/registry.ts`, `src/templates/registry.test.ts`

**Interfaces:**
- Consumes: `TemplateDef`, `TemplateRenderProps`, `SlotData` (Task 2), `SlotRenderer` (Task 13), `Theme` (Task 2).
- Produces:
  - Each template file exports a React component of type `React.ComponentType<TemplateRenderProps>` that renders a header (title + optional logo) and a CSS grid of `slotCount` cells, filling from `slots` by `slotIndex` and rendering empty cells otherwise.
  - `registry.ts` exports `BUILT_IN_TEMPLATES: TemplateDef[]` and `getTemplateDef(id: string): TemplateDef | undefined`.

- [ ] **Step 1: Write the failing test (registry shape)**

`src/templates/registry.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { BUILT_IN_TEMPLATES, getTemplateDef } from './registry';

describe('template registry', () => {
  it('has the four starter templates with unique ids', () => {
    const ids = BUILT_IN_TEMPLATES.map((t) => t.id);
    expect(ids).toEqual(['classic-grid', 'bold-sale', 'fresh-market', 'compact-deals']);
    expect(new Set(ids).size).toBe(4);
  });

  it('each template has a positive slot count and a component', () => {
    for (const t of BUILT_IN_TEMPLATES) {
      expect(t.grid.rows * t.grid.cols).toBeGreaterThan(0);
      expect(typeof t.Component).toBe('function');
    }
  });

  it('getTemplateDef finds by id', () => {
    expect(getTemplateDef('bold-sale')?.name).toBe('Bold Sale');
    expect(getTemplateDef('nope')).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- registry`
Expected: FAIL.

- [ ] **Step 3: Write a shared grid template and the four variants**

Create `src/templates/ClassicGrid.tsx`:
```tsx
import type { TemplateRenderProps } from './types';
import { SlotRenderer } from './SlotRenderer';

export function GridTemplate({
  headerText, theme, logoUrl, slots, slotCount, columns, boardColor,
}: TemplateRenderProps & { columns: number; boardColor: string }) {
  const bySlot = new Map(slots.map((s) => [s.slotIndex, s]));
  return (
    <div className="flex h-full w-full flex-col" style={{ fontFamily: theme.fontFamily, background: boardColor }}>
      <div className="flex items-center justify-between px-3 py-2 text-lg font-extrabold text-white" style={{ background: theme.primary }}>
        <span className="flex items-center gap-2">
          {logoUrl && <img src={logoUrl} alt="logo" className="h-6" />}
          {headerText}
        </span>
      </div>
      <div className="grid flex-1 gap-2 p-2" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {Array.from({ length: slotCount }).map((_, i) => (
          <SlotRenderer key={i} slot={bySlot.get(i) ?? null} theme={theme} />
        ))}
      </div>
    </div>
  );
}

export function ClassicGrid(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={3} boardColor={props.theme.primary} />;
}
```

Create `src/templates/BoldSale.tsx`:
```tsx
import type { TemplateRenderProps } from './types';
import { GridTemplate } from './ClassicGrid';

export function BoldSale(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={2} boardColor="#111111" />;
}
```

Create `src/templates/FreshMarket.tsx`:
```tsx
import type { TemplateRenderProps } from './types';
import { GridTemplate } from './ClassicGrid';

export function FreshMarket(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={3} boardColor="#f7faf5" />;
}
```

Create `src/templates/CompactDeals.tsx`:
```tsx
import type { TemplateRenderProps } from './types';
import { GridTemplate } from './ClassicGrid';

export function CompactDeals(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={4} boardColor="#1d3557" />;
}
```

- [ ] **Step 4: Write the registry**

`src/templates/registry.ts`:
```ts
import type { TemplateDef, Theme } from './types';
import type { Theme as ThemeType } from '../db/types';
import { ClassicGrid } from './ClassicGrid';
import { BoldSale } from './BoldSale';
import { FreshMarket } from './FreshMarket';
import { CompactDeals } from './CompactDeals';

const baseTheme = (primary: string, accent: string): ThemeType => ({
  primary, accent, fontFamily: 'system-ui, sans-serif', logoBlob: null,
});

export const BUILT_IN_TEMPLATES: TemplateDef[] = [
  {
    id: 'classic-grid', name: 'Classic Grid', kind: 'built-in',
    pageShape: 'flyer-a4', grid: { rows: 3, cols: 3, gap: 8 },
    header: { showLogo: true }, defaultTheme: baseTheme('#d90429', '#ffd400'),
    Component: ClassicGrid,
  },
  {
    id: 'bold-sale', name: 'Bold Sale', kind: 'built-in',
    pageShape: 'square-1080', grid: { rows: 2, cols: 2, gap: 8 },
    header: { showLogo: false }, defaultTheme: baseTheme('#ffd400', '#111111'),
    Component: BoldSale,
  },
  {
    id: 'fresh-market', name: 'Fresh Market', kind: 'built-in',
    pageShape: 'flyer-a4', grid: { rows: 3, cols: 3, gap: 8 },
    header: { showLogo: true }, defaultTheme: baseTheme('#2e7d32', '#a5d6a7'),
    Component: FreshMarket,
  },
  {
    id: 'compact-deals', name: 'Compact Deals', kind: 'built-in',
    pageShape: 'flyer-a4', grid: { rows: 2, cols: 4, gap: 6 },
    header: { showLogo: false }, defaultTheme: baseTheme('#1d3557', '#457b9d'),
    Component: CompactDeals,
  },
];

export function getTemplateDef(id: string): TemplateDef | undefined {
  return BUILT_IN_TEMPLATES.find((t) => t.id === id);
}
```

> Note: remove the unused `Theme` import from `types` if `tsc` warns; keep only what compiles.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- registry`
Run: `npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 6: Commit**

```bash
git add src/templates/*.tsx src/templates/registry.ts src/templates/registry.test.ts
git commit -m "feat: add four built-in templates and registry"
```

---

## Phase 3 — Builder

### Task 15: Builder store (Zustand)

**Files:**
- Create: `src/builder/builderStore.ts`, `src/builder/builderStore.test.ts`

**Interfaces:**
- Consumes: `Banner`, `BannerItem`, `Badge`, `Theme` (Task 2), `saveBanner` (Task 8).
- Produces a Zustand store with state `{ banner: Banner | null }` and actions:
  - `setBanner(b: Banner): void`
  - `addProductToNextSlot(productId: string, slotCount: number): void` — fills the lowest free `slotIndex` in `0..slotCount-1`; no-op if full.
  - `removeItem(slotIndex: number): void`
  - `setItemPromo(slotIndex: number, patch: Pick<BannerItem,'salePrice'|'badge'>): void`
  - `setItemOverrides(slotIndex: number, patch: Pick<BannerItem,'nameOverride'|'priceOverride'>): void`
  - `setHeaderText(text: string): void`
  - `setTheme(patch: Partial<Theme>): void`
  - `persist(): Promise<void>` — calls `saveBanner`.
  - Selector helper `firstFreeSlot(items: BannerItem[], slotCount: number): number | null` (exported for testing).

- [ ] **Step 1: Write the failing test**

`src/builder/builderStore.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useBuilder, firstFreeSlot } from './builderStore';
import type { Banner } from '../db/types';

const banner = (): Banner => ({
  id: 'b1', title: 't', templateId: 'classic-grid',
  theme: { primary: '#000', accent: '#fff', fontFamily: 'sans-serif', logoBlob: null },
  headerText: 'HELLO', items: [], updatedAt: 0,
});

beforeEach(() => useBuilder.getState().setBanner(banner()));

describe('firstFreeSlot', () => {
  it('finds the lowest free slot', () => {
    expect(firstFreeSlot([{ productId: 'p', slotIndex: 0 }], 4)).toBe(1);
    expect(firstFreeSlot([{ productId: 'p', slotIndex: 0 }, { productId: 'q', slotIndex: 1 }], 2)).toBeNull();
  });
});

describe('builderStore', () => {
  it('adds a product to the next free slot', () => {
    useBuilder.getState().addProductToNextSlot('p1', 4);
    useBuilder.getState().addProductToNextSlot('p2', 4);
    const items = useBuilder.getState().banner!.items;
    expect(items.map((i) => [i.productId, i.slotIndex])).toEqual([['p1', 0], ['p2', 1]]);
  });

  it('sets promo on a slot', () => {
    useBuilder.getState().addProductToNextSlot('p1', 4);
    useBuilder.getState().setItemPromo(0, { salePrice: 1.5, badge: { text: '-50%', style: 'starburst' } });
    expect(useBuilder.getState().banner!.items[0].salePrice).toBe(1.5);
  });

  it('removes an item', () => {
    useBuilder.getState().addProductToNextSlot('p1', 4);
    useBuilder.getState().removeItem(0);
    expect(useBuilder.getState().banner!.items).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- builderStore`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/builder/builderStore.ts`:
```ts
import { create } from 'zustand';
import type { Banner, BannerItem, Theme } from '../db/types';
import { saveBanner } from '../repositories/bannerRepository';

export function firstFreeSlot(items: BannerItem[], slotCount: number): number | null {
  const used = new Set(items.map((i) => i.slotIndex));
  for (let i = 0; i < slotCount; i++) if (!used.has(i)) return i;
  return null;
}

interface BuilderState {
  banner: Banner | null;
  setBanner: (b: Banner) => void;
  addProductToNextSlot: (productId: string, slotCount: number) => void;
  removeItem: (slotIndex: number) => void;
  setItemPromo: (slotIndex: number, patch: Pick<BannerItem, 'salePrice' | 'badge'>) => void;
  setItemOverrides: (slotIndex: number, patch: Pick<BannerItem, 'nameOverride' | 'priceOverride'>) => void;
  setHeaderText: (text: string) => void;
  setTheme: (patch: Partial<Theme>) => void;
  persist: () => Promise<void>;
}

function mutate(banner: Banner | null, fn: (b: Banner) => void): Banner | null {
  if (!banner) return banner;
  const copy: Banner = { ...banner, items: banner.items.map((i) => ({ ...i })), theme: { ...banner.theme } };
  fn(copy);
  return copy;
}

export const useBuilder = create<BuilderState>((set, get) => ({
  banner: null,
  setBanner: (b) => set({ banner: b }),
  addProductToNextSlot: (productId, slotCount) =>
    set((s) => ({
      banner: mutate(s.banner, (b) => {
        const slot = firstFreeSlot(b.items, slotCount);
        if (slot === null) return;
        b.items.push({ productId, slotIndex: slot });
      }),
    })),
  removeItem: (slotIndex) =>
    set((s) => ({ banner: mutate(s.banner, (b) => { b.items = b.items.filter((i) => i.slotIndex !== slotIndex); }) })),
  setItemPromo: (slotIndex, patch) =>
    set((s) => ({ banner: mutate(s.banner, (b) => {
      const item = b.items.find((i) => i.slotIndex === slotIndex);
      if (item) Object.assign(item, patch);
    }) })),
  setItemOverrides: (slotIndex, patch) =>
    set((s) => ({ banner: mutate(s.banner, (b) => {
      const item = b.items.find((i) => i.slotIndex === slotIndex);
      if (item) Object.assign(item, patch);
    }) })),
  setHeaderText: (text) => set((s) => ({ banner: mutate(s.banner, (b) => { b.headerText = text; }) })),
  setTheme: (patch) => set((s) => ({ banner: mutate(s.banner, (b) => { b.theme = { ...b.theme, ...patch }; }) })),
  persist: async () => { const b = get().banner; if (b) await saveBanner(b); },
}));
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- builderStore`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/builder/builderStore.ts src/builder/builderStore.test.ts
git commit -m "feat: add builder store"
```

---

### Task 16: BannerCanvas (the export target)

**Files:**
- Create: `src/builder/BannerCanvas.tsx`

**Interfaces:**
- Consumes: `Banner`, `Product` (Task 2), `resolveItems` (Task 12), `getTemplateDef` (Task 14), `getImportedTemplate` (Task 9), `SlotRenderer` (Task 13).
- Produces: `BannerCanvas({ banner, products, forwardRef }: { banner: Banner; products: Map<string,Product>; forwardRef?: React.Ref<HTMLDivElement> })` — renders the resolved template into a fixed-aspect box with `id="banner-canvas"` (the node the export service captures). Handles both built-in templates (via registry component) and imported background templates (Task 18).

- [ ] **Step 1: Write the component**

`src/builder/BannerCanvas.tsx`:
```tsx
import { forwardRef, useMemo } from 'react';
import type { Banner, PageShape, Product } from '../db/types';
import { resolveItems } from '../templates/fillSlots';
import { getTemplateDef } from '../templates/registry';

const ASPECT: Record<PageShape, string> = {
  'flyer-a4': '210 / 297',
  'square-1080': '1 / 1',
  'story-1080x1920': '9 / 16',
};

export const BannerCanvas = forwardRef<HTMLDivElement, { banner: Banner; products: Map<string, Product> }>(
  function BannerCanvas({ banner, products }, ref) {
    const def = getTemplateDef(banner.templateId);
    const slots = useMemo(() => resolveItems(banner.items, products), [banner.items, products]);
    const logoUrl = useMemo(
      () => (banner.theme.logoBlob ? URL.createObjectURL(banner.theme.logoBlob) : undefined),
      [banner.theme.logoBlob],
    );

    if (!def) {
      return <div ref={ref} className="p-4 text-sm text-gray-500">Unknown template: {banner.templateId}</div>;
    }

    const slotCount = def.grid.rows * def.grid.cols;
    const Template = def.Component;

    return (
      <div
        ref={ref}
        id="banner-canvas"
        className="mx-auto w-full max-w-[520px] overflow-hidden rounded shadow"
        style={{ aspectRatio: ASPECT[def.pageShape] }}
      >
        <Template
          headerText={banner.headerText}
          theme={banner.theme}
          logoUrl={logoUrl}
          slots={slots}
          slotCount={slotCount}
        />
      </div>
    );
  },
);
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/builder/BannerCanvas.tsx
git commit -m "feat: add BannerCanvas render target"
```

---

## Phase 4 — Export

### Task 17: Export service (PNG + PDF)

**Files:**
- Create: `src/export/exportService.ts`, `src/export/exportService.test.ts`

**Interfaces:**
- Consumes: `modern-screenshot` (`domToPng`), `jsPDF`, `PageShape` (Task 2).
- Produces:
  - `renderNodeToPng(node: HTMLElement, scale?: number): Promise<string>` — returns a PNG data URL at `scale` (default 3).
  - `pngDataUrlToPdf(dataUrl: string, shape: PageShape): Promise<Blob>` — places the PNG on a page sized for the shape (A4 for flyer, square/story fit) and returns a PDF blob.
  - `triggerDownload(data: Blob | string, filename: string): void`
  - Tests mock `modern-screenshot` and `jspdf`; they assert the service calls them with expected arguments and returns their outputs.

- [ ] **Step 1: Write the failing test**

`src/export/exportService.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const domToPng = vi.fn(async () => 'data:image/png;base64,AAAA');
vi.mock('modern-screenshot', () => ({ domToPng: (...a: any[]) => domToPng(...a) }));

const addImage = vi.fn();
const output = vi.fn(() => new Blob(['pdf'], { type: 'application/pdf' }));
vi.mock('jspdf', () => ({
  jsPDF: vi.fn(() => ({
    addImage, output,
    internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
  })),
}));

import { renderNodeToPng, pngDataUrlToPdf } from './exportService';

beforeEach(() => { domToPng.mockClear(); addImage.mockClear(); output.mockClear(); });

describe('exportService', () => {
  it('renders a node to a png data url at the given scale', async () => {
    const node = document.createElement('div');
    const url = await renderNodeToPng(node, 2);
    expect(domToPng).toHaveBeenCalledWith(node, expect.objectContaining({ scale: 2 }));
    expect(url).toBe('data:image/png;base64,AAAA');
  });

  it('builds a pdf from a png', async () => {
    const blob = await pngDataUrlToPdf('data:image/png;base64,AAAA', 'flyer-a4');
    expect(addImage).toHaveBeenCalled();
    expect(blob.type).toBe('application/pdf');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- exportService`
Expected: FAIL.

- [ ] **Step 3: Write minimal implementation**

`src/export/exportService.ts`:
```ts
import { domToPng } from 'modern-screenshot';
import { jsPDF } from 'jspdf';
import type { PageShape } from '../db/types';

export async function renderNodeToPng(node: HTMLElement, scale = 3): Promise<string> {
  return domToPng(node, { scale, backgroundColor: '#ffffff' });
}

export async function pngDataUrlToPdf(dataUrl: string, shape: PageShape): Promise<Blob> {
  const orientation = shape === 'story-1080x1920' ? 'portrait' : shape === 'flyer-a4' ? 'portrait' : 'portrait';
  const format = shape === 'flyer-a4' ? 'a4' : shape === 'square-1080' ? [210, 210] : [148, 263];
  const pdf = new jsPDF({ orientation, unit: 'mm', format: format as any });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();
  pdf.addImage(dataUrl, 'PNG', 0, 0, w, h);
  return pdf.output('blob');
}

export function triggerDownload(data: Blob | string, filename: string): void {
  const url = typeof data === 'string' ? data : URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  if (typeof data !== 'string') URL.revokeObjectURL(url);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- exportService`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/export/exportService.ts src/export/exportService.test.ts
git commit -m "feat: add export service (PNG + PDF)"
```

---

## Phase 5 — UI screens (manual-tested)

> These tasks assemble the tested modules into screens. They rely on the unit-tested logic above; verification is a manual checklist plus `npx tsc --noEmit`. Each ends with a commit.

### Task 18: App shell with tab routing

**Files:**
- Create/replace: `src/App.tsx`, `src/main.tsx`

**Interfaces:**
- Consumes: the three screens (Tasks 19–21).
- Produces: a tabbed shell switching between Catalog / Banners / Builder using local state; no router dependency.

- [ ] **Step 1: Write `src/App.tsx`**

```tsx
import { useState } from 'react';
import { CatalogScreen } from './screens/CatalogScreen';
import { BannersScreen } from './screens/BannersScreen';
import { BuilderScreen } from './screens/BuilderScreen';

type Tab = 'catalog' | 'banners' | 'builder';

export default function App() {
  const [tab, setTab] = useState<Tab>('catalog');
  const [activeBannerId, setActiveBannerId] = useState<string | null>(null);

  const openBuilder = (bannerId: string) => { setActiveBannerId(bannerId); setTab('builder'); };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <nav className="flex gap-1 border-b bg-white px-4">
        {(['catalog', 'banners', 'builder'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-3 text-sm font-semibold capitalize ${tab === t ? 'border-b-2 border-red-600 text-red-600' : 'text-gray-500'}`}
          >
            {t}
          </button>
        ))}
      </nav>
      <main className="p-4">
        {tab === 'catalog' && <CatalogScreen />}
        {tab === 'banners' && <BannersScreen onOpen={openBuilder} />}
        {tab === 'builder' && <BuilderScreen bannerId={activeBannerId} />}
      </main>
    </div>
  );
}
```

Ensure `src/main.tsx` imports `./index.css` and renders `<App />` (default from Vite scaffold; add the CSS import if missing).

- [ ] **Step 2: Type-check (screens are stubbed next; create temporary stubs if needed to compile)**

Create minimal stub files if the screens don't exist yet so the app compiles:
```tsx
// e.g. src/screens/CatalogScreen.tsx
export function CatalogScreen() { return <div>Catalog</div>; }
```
(Repeat for `BannersScreen({ onOpen }: { onOpen: (id: string) => void })` and `BuilderScreen({ bannerId }: { bannerId: string | null })`; they are fully implemented in Tasks 19–21.)

Run: `npx tsc --noEmit && npm run build`
Expected: builds.

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx src/main.tsx src/screens/*.tsx
git commit -m "feat: add tabbed app shell"
```

---

### Task 19: Catalog screen (product CRUD + image + backup)

**Files:**
- Create: `src/screens/ProductForm.tsx`; replace stub `src/screens/CatalogScreen.tsx`

**Interfaces:**
- Consumes: product repository (Task 7), `validateImageFile`/`downscaleImage` (Task 5), `formatPrice` (Task 3), `exportBackup`/`importBackup` (Task 10), `CsvImportDialog` (Task 20).
- Produces: a screen listing products with add/edit/delete, an image picker (validated + downscaled), and Backup/Restore buttons.

- [ ] **Step 1: Implement `ProductForm.tsx`**

```tsx
import { useState } from 'react';
import { validateImageFile, downscaleImage } from '../lib/image';
import type { Product } from '../db/types';

export interface ProductFormValues {
  name: string; price: number; unit?: string; category?: string; imageBlob: Blob | null;
}

export function ProductForm({ initial, onSubmit, onCancel }: {
  initial?: Product;
  onSubmit: (v: ProductFormValues) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [price, setPrice] = useState(String(initial?.price ?? ''));
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [imageBlob, setImageBlob] = useState<Blob | null>(initial?.imageBlob ?? null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File) {
    const check = validateImageFile(file);
    if (!check.ok) { setError(check.reason); return; }
    setError(null);
    setImageBlob(await downscaleImage(file));
  }

  function submit() {
    const p = Number(price);
    if (!name.trim() || !Number.isFinite(p)) { setError('Name and a valid price are required.'); return; }
    onSubmit({ name: name.trim(), price: p, unit: unit || undefined, category: category || undefined, imageBlob });
  }

  return (
    <div className="space-y-2 rounded border bg-white p-4">
      {error && <div className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</div>}
      <input className="w-full rounded border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="w-full rounded border p-2" placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} />
      <input className="w-full rounded border p-2" placeholder="Unit (optional)" value={unit} onChange={(e) => setUnit(e.target.value)} />
      <input className="w-full rounded border p-2" placeholder="Category (optional)" value={category} onChange={(e) => setCategory(e.target.value)} />
      <input type="file" accept="image/*" onChange={(e) => e.target.files && onFile(e.target.files[0])} />
      <div className="flex gap-2">
        <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={submit}>Save</button>
        <button className="rounded border px-4 py-2" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Implement `CatalogScreen.tsx`**

```tsx
import { useEffect, useState } from 'react';
import type { Product } from '../db/types';
import {
  listProducts, createProduct, updateProduct, deleteProduct,
} from '../repositories/productRepository';
import { exportBackup, importBackup } from '../repositories/backup';
import { triggerDownload } from '../export/exportService';
import { formatPrice } from '../lib/money';
import { ProductForm, type ProductFormValues } from './ProductForm';
import { CsvImportDialog } from './CsvImportDialog';

export function CatalogScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [importing, setImporting] = useState(false);

  const refresh = () => listProducts().then(setProducts);
  useEffect(() => { refresh(); }, []);

  async function save(v: ProductFormValues) {
    if (editing === 'new') await createProduct(v);
    else if (editing) await updateProduct(editing.id, v);
    setEditing(null); refresh();
  }

  async function onRestore(file: File) {
    await importBackup(await file.text()); refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={() => setEditing('new')}>Add product</button>
        <button className="rounded border px-4 py-2" onClick={() => setImporting(true)}>Import spreadsheet</button>
        <button className="rounded border px-4 py-2" onClick={async () => triggerDownload(await exportBackup(), 'catalog-backup.json')}>Backup</button>
        <label className="cursor-pointer rounded border px-4 py-2">
          Restore
          <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files && onRestore(e.target.files[0])} />
        </label>
      </div>

      {editing && <ProductForm initial={editing === 'new' ? undefined : editing} onSubmit={save} onCancel={() => setEditing(null)} />}
      {importing && <CsvImportDialog onDone={() => { setImporting(false); refresh(); }} onCancel={() => setImporting(false)} />}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {products.map((p) => (
          <div key={p.id} className="rounded border bg-white p-3">
            <div className="mb-2 aspect-square rounded bg-gray-100">
              {p.imageBlob && <img src={URL.createObjectURL(p.imageBlob)} alt={p.name} className="h-full w-full rounded object-contain" />}
            </div>
            <div className="text-sm font-semibold">{p.name}</div>
            <div className="text-sm text-gray-600">{formatPrice(p.price)}{p.unit ? ` / ${p.unit}` : ''}</div>
            <div className="mt-2 flex gap-2">
              <button className="text-xs text-blue-600" onClick={() => setEditing(p)}>Edit</button>
              <button className="text-xs text-red-600" onClick={async () => { await deleteProduct(p.id); refresh(); }}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Manual test**

Run: `npm run dev`. In Catalog: add a product with an image, edit its price, delete it, Backup (downloads JSON), Restore it back.
Run: `npx tsc --noEmit`
Expected: compiles; behaviors work.

- [ ] **Step 4: Commit**

```bash
git add src/screens/CatalogScreen.tsx src/screens/ProductForm.tsx
git commit -m "feat: add catalog screen with product CRUD and backup"
```

---

### Task 20: CSV import dialog (column mapping)

**Files:**
- Replace stub/create: `src/screens/CsvImportDialog.tsx`

**Interfaces:**
- Consumes: `parseSpreadsheet`, `mapRowsToDrafts`, `ColumnMap` (Task 11), `createProduct` (Task 7).
- Produces: `CsvImportDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void })` — pick file → show detected headers → map name/price/unit/category → preview valid/invalid counts → import valid drafts as products.

- [ ] **Step 1: Implement the dialog**

```tsx
import { useState } from 'react';
import { parseSpreadsheet, mapRowsToDrafts, type RawRow, type ColumnMap } from '../lib/csv';
import { createProduct } from '../repositories/productRepository';

export function CsvImportDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<RawRow[]>([]);
  const [map, setMap] = useState<ColumnMap>({ name: '', price: '' });
  const [result, setResult] = useState<{ ok: number; bad: number } | null>(null);

  async function onFile(file: File) {
    const { headers, rows } = await parseSpreadsheet(file);
    setHeaders(headers); setRows(rows);
    setMap({ name: headers[0] ?? '', price: headers[1] ?? '' });
  }

  function preview() {
    const { drafts, errors } = mapRowsToDrafts(rows, map);
    setResult({ ok: drafts.length, bad: errors.length });
  }

  async function doImport() {
    const { drafts } = mapRowsToDrafts(rows, map);
    for (const d of drafts) await createProduct({ ...d, imageBlob: null });
    onDone();
  }

  const Select = ({ label, key, optional }: { label: string; key: keyof ColumnMap; optional?: boolean }) => (
    <label className="flex items-center justify-between gap-2 text-sm">
      {label}
      <select className="rounded border p-1" value={map[key] ?? ''} onChange={(e) => setMap({ ...map, [key]: e.target.value })}>
        {optional && <option value="">—</option>}
        {headers.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-3 rounded border bg-white p-4">
      <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => e.target.files && onFile(e.target.files[0])} />
      {headers.length > 0 && (
        <div className="space-y-2">
          <Select label="Name column" key="name" />
          <Select label="Price column" key="price" />
          <Select label="Unit column" key="unit" optional />
          <Select label="Category column" key="category" optional />
          <button className="rounded border px-3 py-1 text-sm" onClick={preview}>Preview</button>
          {result && <div className="text-sm text-gray-700">{result.ok} valid, {result.bad} skipped</div>}
        </div>
      )}
      <div className="flex gap-2">
        <button className="rounded bg-red-600 px-4 py-2 text-white disabled:opacity-40" disabled={!map.name || !map.price} onClick={doImport}>Import</button>
        <button className="rounded border px-4 py-2" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Manual test**

Create a small CSV with `Name,Price,Unit` including one blank-name and one bad-price row. Import → preview shows correct valid/skipped counts → import adds only valid products.
Run: `npx tsc --noEmit`
Expected: compiles; behaviors work.

- [ ] **Step 3: Commit**

```bash
git add src/screens/CsvImportDialog.tsx
git commit -m "feat: add CSV/Excel import dialog"
```

---

### Task 21: Builder screen + Export dialog

**Files:**
- Replace stub: `src/screens/BuilderScreen.tsx`; create `src/screens/ExportDialog.tsx`

**Interfaces:**
- Consumes: `useBuilder` (Task 15), `BannerCanvas` (Task 16), `getBanner` (Task 8), `listProducts` (Task 7), `getTemplateDef` (Task 14), export service (Task 17).
- Produces:
  - `BuilderScreen({ bannerId })` — loads the banner + products, shows the product picker (adds to next slot), a per-slot promo/override panel, header text field, theme color pickers, and the live `BannerCanvas`; a Save button persists.
  - `ExportDialog({ node, shape }: { node: HTMLElement; shape: PageShape })` — buttons: "Download PNG" and "Download PDF".

- [ ] **Step 1: Implement `ExportDialog.tsx`**

```tsx
import { useState } from 'react';
import type { PageShape } from '../db/types';
import { renderNodeToPng, pngDataUrlToPdf, triggerDownload } from '../export/exportService';

export function ExportDialog({ getNode, shape }: { getNode: () => HTMLElement | null; shape: PageShape }) {
  const [busy, setBusy] = useState(false);

  async function png() {
    const node = getNode(); if (!node) return;
    setBusy(true);
    try { triggerDownload(await renderNodeToPng(node), 'banner.png'); } finally { setBusy(false); }
  }
  async function pdf() {
    const node = getNode(); if (!node) return;
    setBusy(true);
    try {
      const url = await renderNodeToPng(node);
      triggerDownload(await pngDataUrlToPdf(url, shape), 'banner.pdf');
    } finally { setBusy(false); }
  }

  return (
    <div className="flex gap-2">
      <button className="rounded border px-3 py-2 text-sm disabled:opacity-40" disabled={busy} onClick={png}>Download PNG</button>
      <button className="rounded border px-3 py-2 text-sm disabled:opacity-40" disabled={busy} onClick={pdf}>Download PDF</button>
    </div>
  );
}
```

- [ ] **Step 2: Implement `BuilderScreen.tsx`**

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../db/types';
import { useBuilder } from '../builder/builderStore';
import { BannerCanvas } from '../builder/BannerCanvas';
import { getBanner } from '../repositories/bannerRepository';
import { listProducts } from '../repositories/productRepository';
import { getTemplateDef } from '../templates/registry';
import { ExportDialog } from './ExportDialog';

export function BuilderScreen({ bannerId }: { bannerId: string | null }) {
  const { banner, setBanner, addProductToNextSlot, setHeaderText, setTheme, setItemPromo, removeItem, persist } = useBuilder();
  const [products, setProducts] = useState<Product[]>([]);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listProducts().then(setProducts);
    if (bannerId) getBanner(bannerId).then((b) => b && setBanner(b));
  }, [bannerId, setBanner]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const def = banner ? getTemplateDef(banner.templateId) : undefined;
  const slotCount = def ? def.grid.rows * def.grid.cols : 0;

  if (!banner || !def) return <div className="text-sm text-gray-500">Open or create a banner from the Banners tab.</div>;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div>
        <BannerCanvas ref={canvasRef} banner={banner} products={productMap} />
        <div className="mt-3 flex items-center gap-3">
          <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={persist}>Save</button>
          <ExportDialog getNode={() => canvasRef.current} shape={def.pageShape} />
        </div>
      </div>

      <aside className="space-y-4">
        <section className="space-y-2 rounded border bg-white p-3">
          <label className="block text-xs font-semibold uppercase text-gray-500">Header text</label>
          <input className="w-full rounded border p-2" value={banner.headerText} onChange={(e) => setHeaderText(e.target.value)} />
          <label className="block text-xs font-semibold uppercase text-gray-500">Primary color</label>
          <input type="color" value={banner.theme.primary} onChange={(e) => setTheme({ primary: e.target.value })} />
        </section>

        <section className="rounded border bg-white p-3">
          <div className="mb-2 text-xs font-semibold uppercase text-gray-500">Add products ({banner.items.length}/{slotCount})</div>
          <div className="grid max-h-64 grid-cols-3 gap-2 overflow-auto">
            {products.map((p) => (
              <button key={p.id} className="rounded border p-1 text-[11px]" onClick={() => addProductToNextSlot(p.id, slotCount)}>
                {p.name}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2 rounded border bg-white p-3">
          <div className="text-xs font-semibold uppercase text-gray-500">Placed items</div>
          {banner.items.map((it) => (
            <div key={it.slotIndex} className="flex items-center gap-2 text-sm">
              <span className="w-8 text-gray-400">#{it.slotIndex}</span>
              <span className="flex-1 truncate">{productMap.get(it.productId)?.name ?? '—'}</span>
              <input
                className="w-16 rounded border p-1 text-xs" placeholder="sale"
                onChange={(e) => setItemPromo(it.slotIndex, { salePrice: Number(e.target.value) || undefined, badge: it.badge })}
              />
              <button className="text-xs text-red-600" onClick={() => removeItem(it.slotIndex)}>×</button>
            </div>
          ))}
        </section>
      </aside>
    </div>
  );
}
```

- [ ] **Step 3: Manual test**

Run: `npm run dev`. Create a banner (Task 22), open it, add products (they fill slots and appear on the canvas), set a header, set a sale price (old price strikes through), change primary color, Save, then Download PNG and Download PDF and confirm the files look correct.
Run: `npx tsc --noEmit`
Expected: compiles; behaviors work.

- [ ] **Step 4: Commit**

```bash
git add src/screens/BuilderScreen.tsx src/screens/ExportDialog.tsx
git commit -m "feat: add builder screen and export dialog"
```

---

### Task 22: Banners screen (list / create / duplicate / delete)

**Files:**
- Replace stub: `src/screens/BannersScreen.tsx`

**Interfaces:**
- Consumes: banner repository (Task 8), `BUILT_IN_TEMPLATES` (Task 14).
- Produces: `BannersScreen({ onOpen }: { onOpen: (id: string) => void })` — a "New banner" control that picks a template and creates a banner, a list of existing banners with Open/Duplicate/Delete.

- [ ] **Step 1: Implement the screen**

```tsx
import { useEffect, useState } from 'react';
import type { Banner } from '../db/types';
import { listBanners, createBanner, duplicateBanner, deleteBanner } from '../repositories/bannerRepository';
import { BUILT_IN_TEMPLATES } from '../templates/registry';

export function BannersScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [templateId, setTemplateId] = useState(BUILT_IN_TEMPLATES[0].id);

  const refresh = () => listBanners().then(setBanners);
  useEffect(() => { refresh(); }, []);

  async function create() {
    const b = await createBanner(templateId);
    refresh(); onOpen(b.id);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="rounded border p-2" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          {BUILT_IN_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={create}>New banner</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {banners.map((b) => (
          <div key={b.id} className="rounded border bg-white p-3">
            <div className="font-semibold">{b.title}</div>
            <div className="text-xs text-gray-500">{b.templateId} · {b.items.length} items</div>
            <div className="mt-2 flex gap-3 text-sm">
              <button className="text-blue-600" onClick={() => onOpen(b.id)}>Open</button>
              <button className="text-gray-600" onClick={async () => { await duplicateBanner(b.id); refresh(); }}>Duplicate</button>
              <button className="text-red-600" onClick={async () => { await deleteBanner(b.id); refresh(); }}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Manual test**

Run: `npm run dev`. Create a banner from each template, open one (lands in Builder), duplicate, delete.
Run: `npx tsc --noEmit && npm run build`
Expected: compiles and builds.

- [ ] **Step 3: Commit**

```bash
git add src/screens/BannersScreen.tsx
git commit -m "feat: add banners screen"
```

---

## Phase 6 — Background-image import

### Task 23: Background-image template renderer

**Files:**
- Create: `src/templates/BackgroundImage.tsx`

**Interfaces:**
- Consumes: `StoredTemplate` (Task 2), `SlotData` (Task 2), `SlotRenderer` (Task 13), `Theme` (Task 2).
- Produces: `BackgroundImageTemplate({ template, theme, slots }: { template: StoredTemplate; theme: Theme; slots: SlotData[] })` — renders the background image full-bleed and overlays a positioned CSS grid (`slotArea` percentages, `grid` rows/cols/gap) of `SlotRenderer` cells.

- [ ] **Step 1: Implement the component**

```tsx
import { useMemo } from 'react';
import type { StoredTemplate, Theme } from '../db/types';
import type { SlotData } from './types';
import { SlotRenderer } from './SlotRenderer';

export function BackgroundImageTemplate({ template, theme, slots }: {
  template: StoredTemplate; theme: Theme; slots: SlotData[];
}) {
  const bgUrl = useMemo(() => URL.createObjectURL(template.backgroundBlob), [template.backgroundBlob]);
  const bySlot = new Map(slots.map((s) => [s.slotIndex, s]));
  const slotCount = template.grid.rows * template.grid.cols;
  const { x, y, w, h } = template.slotArea;

  return (
    <div className="relative h-full w-full" style={{ fontFamily: theme.fontFamily }}>
      <img src={bgUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div
        className="absolute grid"
        style={{
          left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`,
          gridTemplateColumns: `repeat(${template.grid.cols}, 1fr)`,
          gridTemplateRows: `repeat(${template.grid.rows}, 1fr)`,
          gap: `${template.grid.gap}%`,
        }}
      >
        {Array.from({ length: slotCount }).map((_, i) => (
          <SlotRenderer key={i} slot={bySlot.get(i) ?? null} theme={theme} />
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/templates/BackgroundImage.tsx
git commit -m "feat: add background-image template renderer"
```

---

### Task 24: Import-background flow + wire into BannerCanvas & Banners

**Files:**
- Create: `src/screens/ImportTemplateDialog.tsx`
- Modify: `src/builder/BannerCanvas.tsx` (render imported templates), `src/screens/BannersScreen.tsx` (offer imported templates when creating a banner)

**Interfaces:**
- Consumes: `validateImageFile`/`downscaleImage` (Task 5), `createImportedTemplate`/`listImportedTemplates` (Task 9), `BackgroundImageTemplate` (Task 23), `resolveItems` (Task 12).
- Produces:
  - `ImportTemplateDialog({ onDone, onCancel })` — upload background image, set grid rows/cols/gap and slotArea (x/y/w/h) via number inputs with a live overlay preview, save as a `StoredTemplate`.
  - `BannerCanvas` now resolves `banner.templateId` against imported templates too: if not a built-in, load the `StoredTemplate` and render `BackgroundImageTemplate`.
  - `BannersScreen`'s template `<select>` includes imported templates.

- [ ] **Step 1: Implement `ImportTemplateDialog.tsx`**

```tsx
import { useMemo, useState } from 'react';
import { validateImageFile, downscaleImage } from '../lib/image';
import { createImportedTemplate } from '../repositories/templateRepository';
import type { PageShape } from '../db/types';

export function ImportTemplateDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [name, setName] = useState('My Design');
  const [pageShape, setPageShape] = useState<PageShape>('flyer-a4');
  const [grid, setGrid] = useState({ rows: 2, cols: 2, gap: 4 });
  const [area, setArea] = useState({ x: 8, y: 26, w: 84, h: 58 });
  const [error, setError] = useState<string | null>(null);

  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);

  async function onFile(file: File) {
    const check = validateImageFile(file);
    if (!check.ok) { setError(check.reason); return; }
    setError(null); setBlob(await downscaleImage(file, 1600));
  }

  async function save() {
    if (!blob) { setError('Please upload a background image.'); return; }
    await createImportedTemplate({ name, pageShape, backgroundBlob: blob, slotArea: area, grid });
    onDone();
  }

  const num = (label: string, value: number, set: (n: number) => void) => (
    <label className="flex items-center justify-between gap-2 text-sm">{label}
      <input type="number" className="w-20 rounded border p-1" value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <div className="grid gap-4 rounded border bg-white p-4 lg:grid-cols-2">
      <div className="space-y-2">
        {error && <div className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</div>}
        <input type="file" accept="image/*" onChange={(e) => e.target.files && onFile(e.target.files[0])} />
        <input className="w-full rounded border p-2" value={name} onChange={(e) => setName(e.target.value)} placeholder="Template name" />
        <select className="w-full rounded border p-2" value={pageShape} onChange={(e) => setPageShape(e.target.value as PageShape)}>
          <option value="flyer-a4">Flyer (A4)</option>
          <option value="square-1080">Square</option>
          <option value="story-1080x1920">Story</option>
        </select>
        {num('Rows', grid.rows, (n) => setGrid({ ...grid, rows: n }))}
        {num('Cols', grid.cols, (n) => setGrid({ ...grid, cols: n }))}
        {num('Gap %', grid.gap, (n) => setGrid({ ...grid, gap: n }))}
        {num('Area X %', area.x, (n) => setArea({ ...area, x: n }))}
        {num('Area Y %', area.y, (n) => setArea({ ...area, y: n }))}
        {num('Area W %', area.w, (n) => setArea({ ...area, w: n }))}
        {num('Area H %', area.h, (n) => setArea({ ...area, h: n }))}
        <div className="flex gap-2">
          <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={save}>Save template</button>
          <button className="rounded border px-4 py-2" onClick={onCancel}>Cancel</button>
        </div>
      </div>
      <div className="relative aspect-[210/297] w-full overflow-hidden rounded border bg-gray-100">
        {url && <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute border-2 border-dashed border-red-500" style={{ left: `${area.x}%`, top: `${area.y}%`, width: `${area.w}%`, height: `${area.h}%` }}>
          <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${grid.cols}, 1fr)`, gridTemplateRows: `repeat(${grid.rows}, 1fr)`, gap: `${grid.gap}%` }}>
            {Array.from({ length: grid.rows * grid.cols }).map((_, i) => <div key={i} className="border border-red-400/60" />)}
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Extend `BannerCanvas.tsx` to render imported templates**

Add imported-template support. Replace the body of `BannerCanvas` with a version that, when `getTemplateDef` returns undefined, loads a `StoredTemplate` and renders `BackgroundImageTemplate`:
```tsx
import { forwardRef, useEffect, useMemo, useState } from 'react';
import type { Banner, PageShape, Product, StoredTemplate } from '../db/types';
import { resolveItems } from '../templates/fillSlots';
import { getTemplateDef } from '../templates/registry';
import { getImportedTemplate } from '../repositories/templateRepository';
import { BackgroundImageTemplate } from '../templates/BackgroundImage';

const ASPECT: Record<PageShape, string> = {
  'flyer-a4': '210 / 297', 'square-1080': '1 / 1', 'story-1080x1920': '9 / 16',
};

export const BannerCanvas = forwardRef<HTMLDivElement, { banner: Banner; products: Map<string, Product> }>(
  function BannerCanvas({ banner, products }, ref) {
    const def = getTemplateDef(banner.templateId);
    const [imported, setImported] = useState<StoredTemplate | null>(null);
    const slots = useMemo(() => resolveItems(banner.items, products), [banner.items, products]);
    const logoUrl = useMemo(() => (banner.theme.logoBlob ? URL.createObjectURL(banner.theme.logoBlob) : undefined), [banner.theme.logoBlob]);

    useEffect(() => {
      if (!def) getImportedTemplate(banner.templateId).then((t) => setImported(t ?? null));
      else setImported(null);
    }, [def, banner.templateId]);

    const shape: PageShape = def?.pageShape ?? imported?.pageShape ?? 'flyer-a4';

    return (
      <div ref={ref} id="banner-canvas" className="mx-auto w-full max-w-[520px] overflow-hidden rounded shadow" style={{ aspectRatio: ASPECT[shape] }}>
        {def && (
          <def.Component headerText={banner.headerText} theme={banner.theme} logoUrl={logoUrl} slots={slots} slotCount={def.grid.rows * def.grid.cols} />
        )}
        {!def && imported && <BackgroundImageTemplate template={imported} theme={banner.theme} slots={slots} />}
        {!def && !imported && <div className="p-4 text-sm text-gray-500">Loading template…</div>}
      </div>
    );
  },
);
```

- [ ] **Step 3: Wire imported templates into `BannersScreen.tsx`**

Load imported templates and merge into the create-select:
```tsx
// add near other imports
import { listImportedTemplates } from '../repositories/templateRepository';
import { ImportTemplateDialog } from './ImportTemplateDialog';
```
Add state and effect inside the component:
```tsx
const [imported, setImported] = useState<{ id: string; name: string }[]>([]);
const [importing, setImporting] = useState(false);
useEffect(() => { listImportedTemplates().then((ts) => setImported(ts.map((t) => ({ id: t.id, name: `${t.name} (imported)` })))); }, []);
```
Extend the `<select>` options with `imported`, add an "Import a design" button that opens `ImportTemplateDialog`, and on its `onDone` refresh the imported list:
```tsx
<button className="rounded border px-4 py-2" onClick={() => setImporting(true)}>Import a design</button>
{importing && <ImportTemplateDialog onDone={() => { setImporting(false); listImportedTemplates().then((ts) => setImported(ts.map((t) => ({ id: t.id, name: `${t.name} (imported)` })))); }} onCancel={() => setImporting(false)} />}
```
And in the `<select>`:
```tsx
{[...BUILT_IN_TEMPLATES.map((t) => ({ id: t.id, name: t.name })), ...imported].map((t) => (
  <option key={t.id} value={t.id}>{t.name}</option>
))}
```

- [ ] **Step 4: Manual test**

Run: `npm run dev`. Banners → "Import a design": upload an image, adjust rows/cols and the area box (preview updates), Save. Create a new banner using the imported template, add products (they land in the positioned grid over your artwork), export PNG/PDF.
Run: `npx tsc --noEmit && npm run build`
Expected: compiles and builds; imported flyer renders and exports.

- [ ] **Step 5: Commit**

```bash
git add src/screens/ImportTemplateDialog.tsx src/builder/BannerCanvas.tsx src/screens/BannersScreen.tsx
git commit -m "feat: add background-image import flow"
```

---

## Phase 7 — Final verification

### Task 25: Full test pass, build, and manual E2E checklist

**Files:** none (verification only).

- [ ] **Step 1: Run the whole test suite**

Run: `npm test`
Expected: all unit/component tests pass.

- [ ] **Step 2: Type-check and production build**

Run: `npx tsc --noEmit && npm run build`
Expected: no type errors; build succeeds.

- [ ] **Step 3: Manual E2E checklist (run `npm run preview`)**

- [ ] Add 6 products (with images) via the form.
- [ ] Import 3 more via a CSV with one bad row → only good rows import; skipped count shown.
- [ ] Backup to JSON, delete all products, Restore → products return with images.
- [ ] Create a banner with each of the 4 templates; add products; set a sale price → old price strikes through; add a badge.
- [ ] Change primary color and header text → live preview updates.
- [ ] Import a background design, build a banner on it.
- [ ] Export PNG (opens/looks correct) and PDF (correct page size) for both a built-in and an imported banner.

- [ ] **Step 4: Commit any fixes found during the checklist**

```bash
git add -A
git commit -m "fix: address issues found during E2E verification"
```

---

## Self-Review notes (author)

- **Spec coverage:** product DB + manual entry (Tasks 7, 19) ✓; spreadsheet import (Tasks 11, 20) ✓; backup export/import to avoid single-browser lock-in (Tasks 10, 19) ✓; multi-product grid flyers (Tasks 13–16) ✓; promo = discount-with-strikethrough + badges (Tasks 12, 13) ✓; per-banner name/price overrides (Tasks 12, 15) ✓; theme tweak colors/font/logo (Tasks 15, 16) ✓; four starter templates (Task 14) ✓; background-image import (Tasks 23, 24) ✓; PNG + PDF export (Tasks 17, 21) ✓; single-user/no-auth (whole plan) ✓; repository interface so backend is swappable later (Tasks 6–10) ✓; error handling for bad images / bad CSV rows / (image size) (Tasks 5, 11, 19, 20) ✓; testing strategy: unit for logic, component for SlotRenderer, manual E2E for export (throughout, Task 25) ✓.
- **Deferred (correctly out of v1 scope per spec):** full drag-and-drop template builder; storage-quota UX beyond backup; font-pairing UI (theme carries `fontFamily`, exposed minimally). These are phase-2 per the spec and intentionally not tasked.
- **Type consistency:** `Theme`, `Banner`, `BannerItem`, `SlotData`, `TemplateRenderProps`, `StoredTemplate` names/fields are used identically across tasks; `getNode`/`shape` props on `ExportDialog` match its consumer in `BuilderScreen`.
```
