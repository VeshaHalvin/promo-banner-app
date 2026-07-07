import { useState } from 'react';
import { parseSpreadsheet, mapRowsToDrafts, type RawRow, type ColumnMap } from '../lib/csv';
import { createProduct } from '../repositories/productRepository';

export function CsvImportDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<RawRow[]>([]);
  const [map, setMap] = useState<ColumnMap>({ name: '', price: '' });
  const [result, setResult] = useState<{ ok: number; bad: number } | null>(null);

  async function onFile(file: File) {
    const parsed = await parseSpreadsheet(file);
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    setMap({ name: parsed.headers[0] ?? '', price: parsed.headers[1] ?? '' });
    setResult(null);
  }

  function preview() {
    const { drafts, errors } = mapRowsToDrafts(rows, map);
    setResult({ ok: drafts.length, bad: errors.length });
  }

  async function doImport() {
    const { drafts } = mapRowsToDrafts(rows, map);
    for (const d of drafts) await createProduct({ ...d, imageBlob: null });
    onDone();
  }

  // `field` (not `key`) — `key` is reserved by React and would not be forwarded.
  const Select = ({ label, field, optional }: { label: string; field: keyof ColumnMap; optional?: boolean }) => (
    <label className="flex items-center justify-between gap-2 text-sm">
      {label}
      <select className="rounded border p-1" value={map[field] ?? ''} onChange={(e) => setMap({ ...map, [field]: e.target.value })}>
        {optional && <option value="">—</option>}
        {headers.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-3 rounded border bg-white p-4">
      <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => e.target.files && onFile(e.target.files[0])} />
      {headers.length > 0 && (
        <div className="space-y-2">
          <Select label="Name column" field="name" />
          <Select label="Price column" field="price" />
          <Select label="Unit column" field="unit" optional />
          <Select label="Category column" field="category" optional />
          <button className="rounded border px-3 py-1 text-sm" onClick={preview}>Preview</button>
          {result && <div className="text-sm text-gray-700">{result.ok} valid, {result.bad} skipped</div>}
        </div>
      )}
      <div className="flex gap-2">
        <button className="rounded bg-red-600 px-4 py-2 text-white disabled:opacity-40" disabled={!map.name || !map.price} onClick={doImport}>Import</button>
        <button className="rounded border px-4 py-2" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
