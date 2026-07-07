import { forwardRef, useEffect, useMemo, useState } from 'react';
import type { Banner, PageShape, Product, StoredTemplate } from '../db/types';
import { resolveItems } from '../templates/fillSlots';
import { getTemplateDef } from '../templates/registry';
import { getImportedTemplate } from '../repositories/templateRepository';
import { BackgroundImageTemplate } from '../templates/BackgroundImage';

const ASPECT: Record<PageShape, string> = {
  'flyer-a4': '210 / 297',
  'square-1080': '1 / 1',
  'story-1080x1920': '9 / 16',
};

export const BannerCanvas = forwardRef<HTMLDivElement, { banner: Banner; products: Map<string, Product> }>(
  function BannerCanvas({ banner, products }, ref) {
    const def = getTemplateDef(banner.templateId);
    const [imported, setImported] = useState<StoredTemplate | null>(null);
    const slots = useMemo(() => resolveItems(banner.items, products), [banner.items, products]);
    const logoUrl = useMemo(
      () => (banner.theme.logoBlob ? URL.createObjectURL(banner.theme.logoBlob) : undefined),
      [banner.theme.logoBlob],
    );

    useEffect(() => {
      if (!def) getImportedTemplate(banner.templateId).then((t) => setImported(t ?? null));
      else setImported(null);
    }, [def, banner.templateId]);

    const shape: PageShape = def?.pageShape ?? imported?.pageShape ?? 'flyer-a4';

    return (
      <div
        ref={ref}
        id="banner-canvas"
        className="mx-auto w-full max-w-[520px] overflow-hidden rounded shadow"
        style={{ aspectRatio: ASPECT[shape] }}
      >
        {def && (
          <def.Component
            headerText={banner.headerText}
            theme={banner.theme}
            logoUrl={logoUrl}
            slots={slots}
            slotCount={def.grid.rows * def.grid.cols}
          />
        )}
        {!def && imported && <BackgroundImageTemplate template={imported} theme={banner.theme} slots={slots} />}
        {!def && !imported && <div className="p-4 text-sm text-gray-500">Loading template…</div>}
      </div>
    );
  },
);
