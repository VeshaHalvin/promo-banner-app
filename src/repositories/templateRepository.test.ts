import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/schema';
import {
  createImportedTemplate, listImportedTemplates, getImportedTemplate, deleteImportedTemplate,
} from './templateRepository';

beforeEach(async () => {
  await db.templates.clear();
});

const draft = () => ({
  name: 'My Flyer',
  pageShape: 'flyer-a4' as const,
  backgroundBlob: new Blob(['x'], { type: 'image/png' }),
  slotArea: { x: 8, y: 26, w: 84, h: 58 },
  grid: { rows: 2, cols: 2, gap: 5 },
});

describe('templateRepository', () => {
  it('creates an imported template with kind set', async () => {
    const t = await createImportedTemplate(draft());
    expect(t.kind).toBe('background-image');
    expect(t.id).toBeTruthy();
  });

  it('lists and deletes', async () => {
    const t = await createImportedTemplate(draft());
    expect(await getImportedTemplate(t.id)).toBeTruthy();
    expect((await listImportedTemplates()).length).toBe(1);
    await deleteImportedTemplate(t.id);
    expect(await getImportedTemplate(t.id)).toBeUndefined();
  });
});
