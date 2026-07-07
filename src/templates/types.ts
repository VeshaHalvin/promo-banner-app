import type { ComponentType } from 'react';
import type { Badge, PageShape, Product, Theme } from '../db/types';

// Fully-resolved data for one slot, ready to render.
export interface SlotData {
  slotIndex: number;
  product: Product;
  displayName: string;
  price: number;         // the price to show large
  oldPrice?: number;     // struck-through, only when discounted
  badge?: Badge;
}

export interface HeaderConfig {
  showLogo: boolean;
}

export interface TemplateRenderProps {
  headerText: string;
  theme: Theme;
  logoUrl?: string;       // object URL for the logo, if any
  slots: SlotData[];      // resolved slots, keyed by slotIndex
  slotCount: number;      // rows*cols
}

// A built-in template definition (code-defined, not persisted).
export interface TemplateDef {
  id: string;
  name: string;
  kind: 'built-in';
  pageShape: PageShape;
  grid: { rows: number; cols: number; gap: number };
  header: HeaderConfig;
  defaultTheme: Theme;
  // React component that renders the whole flyer given resolved slots.
  Component: ComponentType<TemplateRenderProps>;
}
