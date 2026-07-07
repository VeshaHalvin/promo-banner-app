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
