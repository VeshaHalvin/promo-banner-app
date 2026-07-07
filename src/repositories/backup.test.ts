import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import { exportBackup, importBackup } from './backup';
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

  it('round-trips a product image blob', async () => {
    await createProduct({
      name: 'WithImage',
      price: 1,
      imageBlob: new Blob(['imgbytes'], { type: 'image/png' }),
    });
    const json = await (await exportBackup()).text();
    await importBackup(json);
    const [p] = await db.products.toArray();
    expect(p.imageBlob).toBeInstanceOf(Blob);
    expect(await (p.imageBlob as Blob).text()).toBe('imgbytes');
  });
});
