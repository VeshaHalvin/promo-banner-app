export interface Product {
  id: string;
  name: string;
  price: number;        // regular price, major units
  imageBlob: Blob | null;
  unit?: string;        // "per kg", "each"
  category?: string;
  createdAt: number;
}

export type BadgeStyle = 'starburst' | 'tag';

export interface Badge {
  text: string;         // "20% OFF", "NEW"
  style: BadgeStyle;
}

export interface BannerItem {
  productId: string;
  slotIndex: number;
  salePrice?: number;   // if set, old price shows struck-through
  badge?: Badge;
  nameOverride?: string;
  priceOverride?: number;
}

export interface Theme {
  primary: string;      // hex, e.g. "#d90429"
  accent: string;
  fontFamily: string;   // CSS font-family value
  logoBlob?: Blob | null;
}

export interface Banner {
  id: string;
  title: string;
  templateId: string;
  theme: Theme;
  headerText: string;
  items: BannerItem[];
  updatedAt: number;
}

export type PageShape = 'flyer-a4' | 'square-1080' | 'story-1080x1920';

// A user-imported background-image template, persisted in IndexedDB.
export interface StoredTemplate {
  id: string;
  name: string;
  kind: 'background-image';
  pageShape: PageShape;
  backgroundBlob: Blob;
  slotArea: { x: number; y: number; w: number; h: number }; // percentages 0..100
  grid: { rows: number; cols: number; gap: number };
  createdAt: number;
}
