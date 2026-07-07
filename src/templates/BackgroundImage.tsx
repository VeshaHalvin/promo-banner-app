import { useMemo } from 'react';
import type { StoredTemplate, Theme } from '../db/types';
import type { SlotData } from './types';
import { SlotRenderer } from './SlotRenderer';
import { useObjectUrl } from '../lib/useObjectUrl';

export function BackgroundImageTemplate({ template, theme, slots }: {
  template: StoredTemplate; theme: Theme; slots: SlotData[];
}) {
  const bgUrl = useObjectUrl(template.backgroundBlob);
  const bySlot = useMemo(() => new Map(slots.map((s) => [s.slotIndex, s])), [slots]);
  const slotCount = template.grid.rows * template.grid.cols;
  const { x, y, w, h } = template.slotArea;

  return (
    <div className="relative h-full w-full" style={{ fontFamily: theme.fontFamily }}>
      <img src={bgUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div
        className="absolute grid"
        style={{
          left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`,
          gridTemplateColumns: `repeat(${template.grid.cols}, 1fr)`,
          gridTemplateRows: `repeat(${template.grid.rows}, 1fr)`,
          gap: `${template.grid.gap}%`,
        }}
      >
        {Array.from({ length: slotCount }).map((_, i) => (
          <SlotRenderer key={i} slot={bySlot.get(i) ?? null} theme={theme} />
        ))}
      </div>
    </div>
  );
}
