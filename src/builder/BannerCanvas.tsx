import { forwardRef, useMemo } from 'react';
import type { Banner, PageShape, Product } from '../db/types';
import { resolveItems } from '../templates/fillSlots';
import { getTemplateDef } from '../templates/registry';

const ASPECT: Record<PageShape, string> = {
  'flyer-a4': '210 / 297',
  'square-1080': '1 / 1',
  'story-1080x1920': '9 / 16',
};

export const BannerCanvas = forwardRef<HTMLDivElement, { banner: Banner; products: Map<string, Product> }>(
  function BannerCanvas({ banner, products }, ref) {
    const def = getTemplateDef(banner.templateId);
    const slots = useMemo(() => resolveItems(banner.items, products), [banner.items, products]);
    const logoUrl = useMemo(
      () => (banner.theme.logoBlob ? URL.createObjectURL(banner.theme.logoBlob) : undefined),
      [banner.theme.logoBlob],
    );

    if (!def) {
      return <div ref={ref} className="p-4 text-sm text-gray-500">Unknown template: {banner.templateId}</div>;
    }

    const slotCount = def.grid.rows * def.grid.cols;
    const Template = def.Component;

    return (
      <div
        ref={ref}
        id="banner-canvas"
        className="mx-auto w-full max-w-[520px] overflow-hidden rounded shadow"
        style={{ aspectRatio: ASPECT[def.pageShape] }}
      >
        <Template
          headerText={banner.headerText}
          theme={banner.theme}
          logoUrl={logoUrl}
          slots={slots}
          slotCount={slotCount}
        />
      </div>
    );
  },
);
