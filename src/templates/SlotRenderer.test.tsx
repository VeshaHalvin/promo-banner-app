import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SlotRenderer } from './SlotRenderer';
import type { SlotData } from './types';
import type { Product, Theme } from '../db/types';

const theme: Theme = { primary: '#d90429', accent: '#ffd400', fontFamily: 'sans-serif', logoBlob: null };
const product: Product = { id: 'p1', name: 'Bananas', price: 2.99, imageBlob: null, createdAt: 0 };

describe('SlotRenderer', () => {
  it('shows name, sale price and struck-through old price', () => {
    const slot: SlotData = {
      slotIndex: 0, product, displayName: 'Bananas', price: 1.99, oldPrice: 2.99,
      badge: { text: '-33%', style: 'starburst' },
    };
    render(<SlotRenderer slot={slot} theme={theme} />);
    expect(screen.getByText('Bananas')).toBeInTheDocument();
    expect(screen.getByText('$1.99')).toBeInTheDocument();
    expect(screen.getByText('$2.99')).toBeInTheDocument();
    expect(screen.getByText('-33%')).toBeInTheDocument();
  });

  it('renders a placeholder for an empty slot', () => {
    render(<SlotRenderer slot={null} theme={theme} />);
    expect(screen.getByText('empty slot')).toBeInTheDocument();
  });
});
