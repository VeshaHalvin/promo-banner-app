import type { TemplateDef } from './types';
import type { Theme } from '../db/types';
import { ClassicGrid } from './ClassicGrid';
import { BoldSale } from './BoldSale';
import { FreshMarket } from './FreshMarket';
import { CompactDeals } from './CompactDeals';

const baseTheme = (primary: string, accent: string): Theme => ({
  primary, accent, fontFamily: 'system-ui, sans-serif', logoBlob: null,
});

export const BUILT_IN_TEMPLATES: TemplateDef[] = [
  {
    id: 'classic-grid', name: 'Classic Grid', kind: 'built-in',
    pageShape: 'flyer-a4', grid: { rows: 3, cols: 3, gap: 8 },
    header: { showLogo: true }, defaultTheme: baseTheme('#d90429', '#ffd400'),
    Component: ClassicGrid,
  },
  {
    id: 'bold-sale', name: 'Bold Sale', kind: 'built-in',
    pageShape: 'square-1080', grid: { rows: 2, cols: 2, gap: 8 },
    header: { showLogo: false }, defaultTheme: baseTheme('#ffd400', '#111111'),
    Component: BoldSale,
  },
  {
    id: 'fresh-market', name: 'Fresh Market', kind: 'built-in',
    pageShape: 'flyer-a4', grid: { rows: 3, cols: 3, gap: 8 },
    header: { showLogo: true }, defaultTheme: baseTheme('#2e7d32', '#a5d6a7'),
    Component: FreshMarket,
  },
  {
    id: 'compact-deals', name: 'Compact Deals', kind: 'built-in',
    pageShape: 'flyer-a4', grid: { rows: 2, cols: 4, gap: 6 },
    header: { showLogo: false }, defaultTheme: baseTheme('#1d3557', '#457b9d'),
    Component: CompactDeals,
  },
];

export function getTemplateDef(id: string): TemplateDef | undefined {
  return BUILT_IN_TEMPLATES.find((t) => t.id === id);
}
