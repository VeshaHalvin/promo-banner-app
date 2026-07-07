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
