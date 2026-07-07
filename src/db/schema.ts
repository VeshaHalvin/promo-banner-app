import Dexie, { type Table } from 'dexie';
import type { Product, Banner, StoredTemplate } from './types';

export class AppDb extends Dexie {
  products!: Table<Product, string>;
  banners!: Table<Banner, string>;
  templates!: Table<StoredTemplate, string>;

  constructor() {
    super('promo-banner-db');
    this.version(1).stores({
      products: 'id, name, category, createdAt',
      banners: 'id, title, updatedAt',
      templates: 'id, name, createdAt',
    });
  }
}

export const db = new AppDb();
