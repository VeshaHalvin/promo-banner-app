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
