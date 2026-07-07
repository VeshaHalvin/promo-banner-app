import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import { exportBackup, importBackup, blobToDataUrl, dataUrlToBlob } from './backup';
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

  // Note: a Blob cannot be round-tripped through fake-indexeddb (its
  // structured-clone reduces jsdom Blobs to plain objects), so the image
  // codec is verified directly here. Real browser IndexedDB preserves Blobs.
  it('round-trips a blob through the data-url codec', async () => {
    const original = new Blob(['imgbytes'], { type: 'image/png' });
    const dataUrl = await blobToDataUrl(original);
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    const restored = await dataUrlToBlob(dataUrl);
    expect(restored.type).toBe('image/png');
    expect(await restored.text()).toBe('imgbytes');
  });
});
