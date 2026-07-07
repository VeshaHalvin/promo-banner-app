import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export type RawRow = Record<string, string>;
export interface ColumnMap {
  name: string;
  price: string;
  unit?: string;
  category?: string;
}
export interface ProductDraft {
  name: string;
  price: number;
  unit?: string;
  category?: string;
}

export async function parseSpreadsheet(
  file: File,
): Promise<{ headers: string[]; rows: RawRow[] }> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<RawRow>(sheet, { defval: '', raw: false });
    const headers = rows.length ? Object.keys(rows[0]) : [];
    return { headers, rows };
  }
  const text = await file.text();
  const parsed = Papa.parse<RawRow>(text, { header: true, skipEmptyLines: true });
  return { headers: parsed.meta.fields ?? [], rows: parsed.data };
}

function parsePrice(raw: string): number | null {
  const cleaned = (raw ?? '').replace(/[^0-9.\-]/g, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function mapRowsToDrafts(
  rows: RawRow[],
  map: ColumnMap,
): { drafts: ProductDraft[]; errors: Array<{ row: number; reason: string }> } {
  const drafts: ProductDraft[] = [];
  const errors: Array<{ row: number; reason: string }> = [];

  rows.forEach((row, i) => {
    const name = (row[map.name] ?? '').trim();
    if (!name) {
      errors.push({ row: i, reason: 'Missing name' });
      return;
    }
    const price = parsePrice(row[map.price]);
    if (price === null) {
      errors.push({ row: i, reason: 'Invalid price' });
      return;
    }
    drafts.push({
      name,
      price,
      unit: map.unit ? row[map.unit]?.trim() || undefined : undefined,
      category: map.category ? row[map.category]?.trim() || undefined : undefined,
    });
  });

  return { drafts, errors };
}
