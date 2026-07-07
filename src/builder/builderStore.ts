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
