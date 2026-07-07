import { db } from '../db/schema';
import { newId } from '../lib/id';
import type { Product } from '../db/types';

export async function createProduct(
  draft: Omit<Product, 'id' | 'createdAt'>,
): Promise<Product> {
  const product: Product = { ...draft, id: newId(), createdAt: Date.now() };
  await db.products.add(product);
  return product;
}

export async function updateProduct(
  id: string,
  patch: Partial<Omit<Product, 'id'>>,
): Promise<void> {
  await db.products.update(id, patch);
}

export async function deleteProduct(id: string): Promise<void> {
  await db.products.delete(id);
}

export async function getProduct(id: string): Promise<Product | undefined> {
  return db.products.get(id);
}

export async function listProducts(): Promise<Product[]> {
  const all = await db.products.toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}
