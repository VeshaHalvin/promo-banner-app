import type { BannerItem, BadgeStyle, Product } from '../db/types';
import { useBuilder } from '../builder/builderStore';
import { discountPercent } from '../lib/money';

const num = (v: string): number | undefined => (v === '' ? undefined : Number(v));

// Per-slot editor: name/price overrides, sale price, and badge (text + style).
export function ItemEditor({ item, product }: { item: BannerItem; product?: Product }) {
  const { setItemPromo, setItemOverrides, removeItem } = useBuilder();
  const base = item.priceOverride ?? product?.price ?? 0;

  return (
    <div className="space-y-1 rounded border border-gray-200 p-2">
      <div className="flex items-center gap-2 text-sm">
        <span className="w-8 text-gray-400">#{item.slotIndex}</span>
        <span className="flex-1 truncate font-medium">{product?.name ?? '— missing —'}</span>
        <button className="text-xs text-red-600" onClick={() => removeItem(item.slotIndex)}>Remove</button>
      </div>
      <div className="grid grid-cols-2 gap-1">
        <input
          className="rounded border p-1 text-xs" placeholder={product?.name ?? 'name override'}
          value={item.nameOverride ?? ''}
          onChange={(e) => setItemOverrides(item.slotIndex, { nameOverride: e.target.value || undefined, priceOverride: item.priceOverride })}
        />
        <input
          className="rounded border p-1 text-xs" type="number" placeholder={`price (${base})`}
          value={item.priceOverride ?? ''}
          onChange={(e) => setItemOverrides(item.slotIndex, { nameOverride: item.nameOverride, priceOverride: num(e.target.value) })}
        />
        <input
          className="rounded border p-1 text-xs" type="number" placeholder="sale price"
          value={item.salePrice ?? ''}
          onChange={(e) => setItemPromo(item.slotIndex, { salePrice: num(e.target.value), badge: item.badge })}
        />
        <button
          className="rounded border p-1 text-xs disabled:opacity-40" type="button" disabled={item.salePrice == null}
          onClick={() => {
            if (item.salePrice == null) return;
            const pct = discountPercent(base, item.salePrice);
            if (pct > 0) setItemPromo(item.slotIndex, { salePrice: item.salePrice, badge: { text: `-${pct}%`, style: 'starburst' } });
          }}
        >
          Auto %
        </button>
        <input
          className="rounded border p-1 text-xs" placeholder="badge text"
          value={item.badge?.text ?? ''}
          onChange={(e) => setItemPromo(item.slotIndex, {
            salePrice: item.salePrice,
            badge: e.target.value ? { text: e.target.value, style: item.badge?.style ?? 'starburst' } : undefined,
          })}
        />
        <select
          className="rounded border p-1 text-xs" value={item.badge?.style ?? 'starburst'} disabled={!item.badge}
          onChange={(e) => item.badge && setItemPromo(item.slotIndex, {
            salePrice: item.salePrice,
            badge: { text: item.badge.text, style: e.target.value as BadgeStyle },
          })}
        >
          <option value="starburst">starburst</option>
          <option value="tag">tag</option>
        </select>
      </div>
    </div>
  );
}
