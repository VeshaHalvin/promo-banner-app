import { db } from '../db/schema';
import type { Banner, Product, StoredTemplate } from '../db/types';

// Encode a Blob as a base64 data URL. Uses arrayBuffer + btoa so it behaves
// identically in the browser, jsdom, and Node (avoids FileReader/fetch quirks
// with structured-cloned blobs).
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const type = blob.type || 'application/octet-stream';
  return `data:${type};base64,${btoa(binary)}`;
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const comma = dataUrl.indexOf(',');
  const meta = dataUrl.slice(0, comma);
  const base64 = dataUrl.slice(comma + 1);
  const typeMatch = /data:([^;]+)/.exec(meta);
  const type = typeMatch ? typeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

interface BackupShape {
  version: 1;
  products: Array<Omit<Product, 'imageBlob'> & { image: string | null }>;
  banners: Array<Omit<Banner, 'theme'> & { theme: Record<string, unknown> }>;
  templates: Array<Omit<StoredTemplate, 'backgroundBlob'> & { background: string }>;
}

export async function exportBackup(): Promise<Blob> {
  const products = await db.products.toArray();
  const banners = await db.banners.toArray();
  const templates = await db.templates.toArray();

  const payload: BackupShape = {
    version: 1,
    products: await Promise.all(
      products.map(async ({ imageBlob, ...rest }) => ({
        ...rest,
        image: imageBlob ? await blobToDataUrl(imageBlob) : null,
      })),
    ),
    banners: await Promise.all(
      banners.map(async (b) => ({
        ...b,
        theme: {
          primary: b.theme.primary,
          accent: b.theme.accent,
          fontFamily: b.theme.fontFamily,
          logo: b.theme.logoBlob ? await blobToDataUrl(b.theme.logoBlob) : null,
        },
      })),
    ),
    templates: await Promise.all(
      templates.map(async ({ backgroundBlob, ...rest }) => ({
        ...rest,
        background: await blobToDataUrl(backgroundBlob),
      })),
    ),
  };

  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

export async function importBackup(json: string): Promise<void> {
  const data = JSON.parse(json) as BackupShape;

  const products: Product[] = await Promise.all(
    data.products.map(async ({ image, ...rest }) => ({
      ...(rest as Omit<Product, 'imageBlob'>),
      imageBlob: image ? await dataUrlToBlob(image) : null,
    })),
  );

  const banners: Banner[] = await Promise.all(
    data.banners.map(async ({ theme, ...rest }) => ({
      ...(rest as Omit<Banner, 'theme'>),
      theme: {
        primary: theme.primary as string,
        accent: theme.accent as string,
        fontFamily: theme.fontFamily as string,
        logoBlob: theme.logo ? await dataUrlToBlob(theme.logo as string) : null,
      },
    })),
  );

  const templates: StoredTemplate[] = await Promise.all(
    data.templates.map(async ({ background, ...rest }) => ({
      ...(rest as Omit<StoredTemplate, 'backgroundBlob'>),
      backgroundBlob: await dataUrlToBlob(background),
    })),
  );

  await db.transaction('rw', db.products, db.banners, db.templates, async () => {
    await db.products.clear();
    await db.banners.clear();
    await db.templates.clear();
    await db.products.bulkAdd(products);
    await db.banners.bulkAdd(banners);
    await db.templates.bulkAdd(templates);
  });
}
