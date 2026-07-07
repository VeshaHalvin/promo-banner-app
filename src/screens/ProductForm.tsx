import { useState } from 'react';
import { validateImageFile, downscaleImage } from '../lib/image';
import type { Product } from '../db/types';

export interface ProductFormValues {
  name: string; price: number; unit?: string; category?: string; imageBlob: Blob | null;
}

export function ProductForm({ initial, onSubmit, onCancel }: {
  initial?: Product;
  onSubmit: (v: ProductFormValues) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [price, setPrice] = useState(String(initial?.price ?? ''));
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [imageBlob, setImageBlob] = useState<Blob | null>(initial?.imageBlob ?? null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File) {
    const check = validateImageFile(file);
    if (!check.ok) { setError(check.reason); return; }
    setError(null);
    setImageBlob(await downscaleImage(file));
  }

  function submit() {
    const p = Number(price);
    if (!name.trim() || !Number.isFinite(p)) { setError('Name and a valid price are required.'); return; }
    onSubmit({ name: name.trim(), price: p, unit: unit || undefined, category: category || undefined, imageBlob });
  }

  return (
    <div className="space-y-2 rounded border bg-white p-4">
      {error && <div className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</div>}
      <input className="w-full rounded border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="w-full rounded border p-2" placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} />
      <input className="w-full rounded border p-2" placeholder="Unit (optional)" value={unit} onChange={(e) => setUnit(e.target.value)} />
      <input className="w-full rounded border p-2" placeholder="Category (optional)" value={category} onChange={(e) => setCategory(e.target.value)} />
      <input type="file" accept="image/*" onChange={(e) => e.target.files && onFile(e.target.files[0])} />
      <div className="flex gap-2">
        <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={submit}>Save</button>
        <button className="rounded border px-4 py-2" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
