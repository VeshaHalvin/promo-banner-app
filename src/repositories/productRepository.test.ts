import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import {
  createProduct, updateProduct, deleteProduct, getProduct, listProducts,
} from './productRepository';

beforeEach(async () => {
  await db.products.clear();
});

describe('productRepository', () => {
  it('creates and reads a product', async () => {
    const p = await createProduct({ name: 'Bananas', price: 2.99, imageBlob: null });
    expect(p.id).toBeTruthy();
    const got = await getProduct(p.id);
    expect(got?.name).toBe('Bananas');
  });

  it('updates a product', async () => {
    const p = await createProduct({ name: 'Milk', price: 2.5, imageBlob: null });
    await updateProduct(p.id, { price: 2.0 });
    expect((await getProduct(p.id))?.price).toBe(2.0);
  });

  it('deletes a product', async () => {
    const p = await createProduct({ name: 'Eggs', price: 3.2, imageBlob: null });
    await deleteProduct(p.id);
    expect(await getProduct(p.id)).toBeUndefined();
  });

  it('lists newest first', async () => {
    const a = await createProduct({ name: 'A', price: 1, imageBlob: null });
    await new Promise((r) => setTimeout(r, 2));
    const b = await createProduct({ name: 'B', price: 1, imageBlob: null });
    const list = await listProducts();
    expect(list[0].id).toBe(b.id);
    expect(list[1].id).toBe(a.id);
  });
});
