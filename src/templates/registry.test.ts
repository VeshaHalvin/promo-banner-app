import { describe, it, expect } from 'vitest';
import { BUILT_IN_TEMPLATES, getTemplateDef } from './registry';

describe('template registry', () => {
  it('has the four starter templates with unique ids', () => {
    const ids = BUILT_IN_TEMPLATES.map((t) => t.id);
    expect(ids).toEqual(['classic-grid', 'bold-sale', 'fresh-market', 'compact-deals']);
    expect(new Set(ids).size).toBe(4);
  });

  it('each template has a positive slot count and a component', () => {
    for (const t of BUILT_IN_TEMPLATES) {
      expect(t.grid.rows * t.grid.cols).toBeGreaterThan(0);
      expect(typeof t.Component).toBe('function');
    }
  });

  it('getTemplateDef finds by id', () => {
    expect(getTemplateDef('bold-sale')?.name).toBe('Bold Sale');
    expect(getTemplateDef('nope')).toBeUndefined();
  });
});
