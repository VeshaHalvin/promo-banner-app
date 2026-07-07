import { useEffect, useState } from 'react';
import type { Product } from '../db/types';
import {
  listProducts, createProduct, updateProduct, deleteProduct,
} from '../repositories/productRepository';
import { exportBackup, importBackup } from '../repositories/backup';
import { triggerDownload } from '../export/exportService';
import { formatPrice } from '../lib/money';
import { useObjectUrl } from '../lib/useObjectUrl';
import { ProductForm, type ProductFormValues } from './ProductForm';
import { CsvImportDialog } from './CsvImportDialog';

function ProductThumb({ blob, name }: { blob: Blob | null; name: string }) {
  const url = useObjectUrl(blob);
  return (
    <div className="mb-2 aspect-square rounded bg-gray-100">
      {url && <img src={url} alt={name} className="h-full w-full rounded object-contain" />}
    </div>
  );
}

export function CatalogScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [importing, setImporting] = useState(false);

  const refresh = () => listProducts().then(setProducts);
  useEffect(() => { refresh(); }, []);

  async function save(v: ProductFormValues) {
    if (editing === 'new') await createProduct(v);
    else if (editing) await updateProduct(editing.id, v);
    setEditing(null); refresh();
  }

  async function onRestore(file: File) {
    await importBackup(await file.text()); refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={() => setEditing('new')}>Add product</button>
        <button className="rounded border px-4 py-2" onClick={() => setImporting(true)}>Import spreadsheet</button>
        <button className="rounded border px-4 py-2" onClick={async () => triggerDownload(await exportBackup(), 'catalog-backup.json')}>Backup</button>
        <label className="cursor-pointer rounded border px-4 py-2">
          Restore
          <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files && onRestore(e.target.files[0])} />
        </label>
      </div>

      {editing && <ProductForm initial={editing === 'new' ? undefined : editing} onSubmit={save} onCancel={() => setEditing(null)} />}
      {importing && <CsvImportDialog onDone={() => { setImporting(false); refresh(); }} onCancel={() => setImporting(false)} />}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {products.map((p) => (
          <div key={p.id} className="rounded border bg-white p-3">
            <ProductThumb blob={p.imageBlob} name={p.name} />
            <div className="text-sm font-semibold">{p.name}</div>
            <div className="text-sm text-gray-600">{formatPrice(p.price)}{p.unit ? ` / ${p.unit}` : ''}</div>
            <div className="mt-2 flex gap-2">
              <button className="text-xs text-blue-600" onClick={() => setEditing(p)}>Edit</button>
              <button className="text-xs text-red-600" onClick={async () => { await deleteProduct(p.id); refresh(); }}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
