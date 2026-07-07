export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function validateImageFile(
  file: File,
): { ok: true } | { ok: false; reason: string } {
  if (!file.type.startsWith('image/')) {
    return { ok: false, reason: 'File must be an image.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: 'Image must be 8 MB or smaller.' };
  }
  return { ok: true };
}

export async function downscaleImage(file: File, maxDim = 1000): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, w, h);
  return await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.9),
  );
}
