import { useEffect, useState } from 'react';
import type { Banner } from '../db/types';
import { listBanners, createBanner, duplicateBanner, deleteBanner } from '../repositories/bannerRepository';
import { BUILT_IN_TEMPLATES } from '../templates/registry';

export function BannersScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [templateId, setTemplateId] = useState(BUILT_IN_TEMPLATES[0].id);

  const refresh = () => listBanners().then(setBanners);
  useEffect(() => { refresh(); }, []);

  async function create() {
    const b = await createBanner(templateId);
    refresh(); onOpen(b.id);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="rounded border p-2" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          {BUILT_IN_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={create}>New banner</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {banners.map((b) => (
          <div key={b.id} className="rounded border bg-white p-3">
            <div className="font-semibold">{b.title}</div>
            <div className="text-xs text-gray-500">{b.templateId} · {b.items.length} items</div>
            <div className="mt-2 flex gap-3 text-sm">
              <button className="text-blue-600" onClick={() => onOpen(b.id)}>Open</button>
              <button className="text-gray-600" onClick={async () => { await duplicateBanner(b.id); refresh(); }}>Duplicate</button>
              <button className="text-red-600" onClick={async () => { await deleteBanner(b.id); refresh(); }}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
