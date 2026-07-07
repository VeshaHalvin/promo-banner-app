import { useMemo, useState } from 'react';
import { validateImageFile, downscaleImage } from '../lib/image';
import { createImportedTemplate } from '../repositories/templateRepository';
import type { PageShape } from '../db/types';

export function ImportTemplateDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [name, setName] = useState('My Design');
  const [pageShape, setPageShape] = useState<PageShape>('flyer-a4');
  const [grid, setGrid] = useState({ rows: 2, cols: 2, gap: 4 });
  const [area, setArea] = useState({ x: 8, y: 26, w: 84, h: 58 });
  const [error, setError] = useState<string | null>(null);

  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);

  async function onFile(file: File) {
    const check = validateImageFile(file);
    if (!check.ok) { setError(check.reason); return; }
    setError(null); setBlob(await downscaleImage(file, 1600));
  }

  async function save() {
    if (!blob) { setError('Please upload a background image.'); return; }
    await createImportedTemplate({ name, pageShape, backgroundBlob: blob, slotArea: area, grid });
    onDone();
  }

  const num = (label: string, value: number, set: (n: number) => void) => (
    <label className="flex items-center justify-between gap-2 text-sm">{label}
      <input type="number" className="w-20 rounded border p-1" value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <div className="grid gap-4 rounded border bg-white p-4 lg:grid-cols-2">
      <div className="space-y-2">
        {error && <div className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</div>}
        <input type="file" accept="image/*" onChange={(e) => e.target.files && onFile(e.target.files[0])} />
        <input className="w-full rounded border p-2" value={name} onChange={(e) => setName(e.target.value)} placeholder="Template name" />
        <select className="w-full rounded border p-2" value={pageShape} onChange={(e) => setPageShape(e.target.value as PageShape)}>
          <option value="flyer-a4">Flyer (A4)</option>
          <option value="square-1080">Square</option>
          <option value="story-1080x1920">Story</option>
        </select>
        {num('Rows', grid.rows, (n) => setGrid({ ...grid, rows: n }))}
        {num('Cols', grid.cols, (n) => setGrid({ ...grid, cols: n }))}
        {num('Gap %', grid.gap, (n) => setGrid({ ...grid, gap: n }))}
        {num('Area X %', area.x, (n) => setArea({ ...area, x: n }))}
        {num('Area Y %', area.y, (n) => setArea({ ...area, y: n }))}
        {num('Area W %', area.w, (n) => setArea({ ...area, w: n }))}
        {num('Area H %', area.h, (n) => setArea({ ...area, h: n }))}
        <div className="flex gap-2">
          <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={save}>Save template</button>
          <button className="rounded border px-4 py-2" onClick={onCancel}>Cancel</button>
        </div>
      </div>
      <div className="relative aspect-[210/297] w-full overflow-hidden rounded border bg-gray-100">
        {url && <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute border-2 border-dashed border-red-500" style={{ left: `${area.x}%`, top: `${area.y}%`, width: `${area.w}%`, height: `${area.h}%` }}>
          <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${grid.cols}, 1fr)`, gridTemplateRows: `repeat(${grid.rows}, 1fr)`, gap: `${grid.gap}%` }}>
            {Array.from({ length: grid.rows * grid.cols }).map((_, i) => <div key={i} className="border border-red-400/60" />)}
          </div>
        </div>
      </div>
    </div>
  );
}
