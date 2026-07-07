import { db } from '../db/schema';
import { newId } from '../lib/id';
import type { StoredTemplate } from '../db/types';

export async function createImportedTemplate(
  draft: Omit<StoredTemplate, 'id' | 'createdAt' | 'kind'>,
): Promise<StoredTemplate> {
  const t: StoredTemplate = {
    ...draft,
    kind: 'background-image',
    id: newId(),
    createdAt: Date.now(),
  };
  await db.templates.add(t);
  return t;
}

export async function listImportedTemplates(): Promise<StoredTemplate[]> {
  const all = await db.templates.toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getImportedTemplate(
  id: string,
): Promise<StoredTemplate | undefined> {
  return db.templates.get(id);
}

export async function deleteImportedTemplate(id: string): Promise<void> {
  await db.templates.delete(id);
}
