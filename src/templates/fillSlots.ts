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
