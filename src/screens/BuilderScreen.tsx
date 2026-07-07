import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product, StoredTemplate, PageShape } from '../db/types';
import { useBuilder } from '../builder/builderStore';
import { BannerCanvas } from '../builder/BannerCanvas';
import { getBanner } from '../repositories/bannerRepository';
import { listProducts } from '../repositories/productRepository';
import { getTemplateDef } from '../templates/registry';
import { getImportedTemplate } from '../repositories/templateRepository';
import { validateImageFile, downscaleImage } from '../lib/image';
import { ExportDialog } from './ExportDialog';
import { ItemEditor } from './ItemEditor';

const FONT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'System', value: 'system-ui, sans-serif' },
  { label: 'Serif', value: 'Georgia, serif' },
  { label: 'Trebuchet', value: '"Trebuchet MS", sans-serif' },
  { label: 'Impact', value: 'Impact, sans-serif' },
  { label: 'Mono', value: '"Courier New", monospace' },
];

export function BuilderScreen({ bannerId }: { bannerId: string | null }) {
  const { banner, setBanner, addProductToNextSlot, setHeaderText, setTheme, persist } = useBuilder();
  const [products, setProducts] = useState<Product[]>([]);
  // undefined = still loading an imported template; null = built-in (or not found)
  const [imported, setImported] = useState<StoredTemplate | null | undefined>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listProducts().then(setProducts);
    if (bannerId) getBanner(bannerId).then((b) => b && setBanner(b));
  }, [bannerId, setBanner]);

  const def = banner ? getTemplateDef(banner.templateId) : undefined;

  useEffect(() => {
    // Only re-fetch when the template identity changes, not on every banner edit.
    if (!banner || def) { setImported(null); return; }
    setImported(undefined);
    getImportedTemplate(banner.templateId).then((t) => setImported(t ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banner?.templateId, def]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const grid = def?.grid ?? (imported ? imported.grid : undefined);
  const slotCount = grid ? grid.rows * grid.cols : 0;
  const pageShape: PageShape = def?.pageShape ?? imported?.pageShape ?? 'flyer-a4';

  async function onLogoFile(file: File) {
    const check = validateImageFile(file);
    if (!check.ok) return;
    setTheme({ logoBlob: await downscaleImage(file, 400) });
  }

  if (!banner) return <div className="text-sm text-gray-500">Open or create a banner from the Banners tab.</div>;
  if (!def && imported === undefined) return <div className="text-sm text-gray-500">Loading template…</div>;
  if (!def && !imported) return <div className="text-sm text-gray-500">This banner's template is missing.</div>;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div>
        <BannerCanvas ref={canvasRef} banner={banner} products={productMap} />
        <div className="mt-3 flex items-center gap-3">
          <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={persist}>Save</button>
          <ExportDialog getNode={() => canvasRef.current} shape={pageShape} />
        </div>
      </div>

      <aside className="space-y-4">
        <section className="space-y-2 rounded border bg-white p-3">
          <label className="block text-xs font-semibold uppercase text-gray-500">Header text</label>
          <input className="w-full rounded border p-2" value={banner.headerText} onChange={(e) => setHeaderText(e.target.value)} />

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold uppercase text-gray-500">
              Primary
              <input type="color" value={banner.theme.primary} onChange={(e) => setTheme({ primary: e.target.value })} />
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold uppercase text-gray-500">
              Accent
              <input type="color" value={banner.theme.accent} onChange={(e) => setTheme({ accent: e.target.value })} />
            </label>
          </div>

          <label className="block text-xs font-semibold uppercase text-gray-500">Font</label>
          <select className="w-full rounded border p-2" value={banner.theme.fontFamily} onChange={(e) => setTheme({ fontFamily: e.target.value })}>
            {FONT_OPTIONS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>

          <label className="block text-xs font-semibold uppercase text-gray-500">Logo</label>
          <div className="flex items-center gap-2">
            <input type="file" accept="image/*" onChange={(e) => e.target.files && onLogoFile(e.target.files[0])} />
            {banner.theme.logoBlob && (
              <button className="text-xs text-red-600" onClick={() => setTheme({ logoBlob: null })}>Remove</button>
            )}
          </div>
        </section>

        <section className="rounded border bg-white p-3">
          <div className="mb-2 text-xs font-semibold uppercase text-gray-500">Add products ({banner.items.length}/{slotCount})</div>
          <div className="grid max-h-64 grid-cols-3 gap-2 overflow-auto">
            {products.map((p) => (
              <button
                key={p.id}
                className="rounded border p-1 text-[11px] disabled:opacity-40"
                disabled={banner.items.length >= slotCount}
                onClick={() => addProductToNextSlot(p.id, slotCount)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2 rounded border bg-white p-3">
          <div className="text-xs font-semibold uppercase text-gray-500">Placed items</div>
          {banner.items.length === 0 && <div className="text-xs text-gray-400">No products placed yet.</div>}
          {banner.items.map((it) => (
            <ItemEditor key={it.slotIndex} item={it} product={productMap.get(it.productId)} />
          ))}
        </section>
      </aside>
    </div>
  );
}
