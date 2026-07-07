import { describe, it, expect } from 'vitest';
import { mapRowsToDrafts } from './csv';

describe('mapRowsToDrafts', () => {
  const rows = [
    { Name: 'Bananas', Price: '2.99', Unit: 'per kg' },
    { Name: '', Price: '1.00', Unit: '' },        // bad: no name
    { Name: 'Milk', Price: 'free', Unit: 'each' }, // bad: bad price
    { Name: 'Eggs', Price: '$3.20', Unit: '' },    // ok: currency stripped
  ];

  it('maps valid rows and reports bad ones', () => {
    const { drafts, errors } = mapRowsToDrafts(rows, {
      name: 'Name', price: 'Price', unit: 'Unit',
    });
    expect(drafts).toEqual([
      { name: 'Bananas', price: 2.99, unit: 'per kg', category: undefined },
      { name: 'Eggs', price: 3.2, unit: undefined, category: undefined },
    ]);
    expect(errors.map((e) => e.row)).toEqual([1, 2]); // 0-based row indices
  });
});
