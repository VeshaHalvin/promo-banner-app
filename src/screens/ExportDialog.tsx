import { useState } from 'react';
import type { PageShape } from '../db/types';
import { renderNodeToPng, pngDataUrlToPdf, triggerDownload } from '../export/exportService';

export function ExportDialog({ getNode, shape }: { getNode: () => HTMLElement | null; shape: PageShape }) {
  const [busy, setBusy] = useState(false);

  async function png() {
    const node = getNode(); if (!node) return;
    setBusy(true);
    try { triggerDownload(await renderNodeToPng(node), 'banner.png'); } finally { setBusy(false); }
  }
  async function pdf() {
    const node = getNode(); if (!node) return;
    setBusy(true);
    try {
      const url = await renderNodeToPng(node);
      triggerDownload(await pngDataUrlToPdf(url, shape), 'banner.pdf');
    } finally { setBusy(false); }
  }

  return (
    <div className="flex gap-2">
      <button className="rounded border px-3 py-2 text-sm disabled:opacity-40" disabled={busy} onClick={png}>Download PNG</button>
      <button className="rounded border px-3 py-2 text-sm disabled:opacity-40" disabled={busy} onClick={pdf}>Download PDF</button>
    </div>
  );
}
