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

  it('lists newest updated first', async () => {
    const a = await createBanner('classic-grid');
    await new Promise((r) => setTimeout(r, 2));
    const b = await createBanner('bold-sale');
    const list = await listBanners();
    expect(list[0].id).toBe(b.id);
    expect(list[1].id).toBe(a.id);
  });
});
