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
