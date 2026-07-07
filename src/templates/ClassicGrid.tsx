import type { TemplateRenderProps } from './types';
import { SlotRenderer } from './SlotRenderer';

export function GridTemplate({
  headerText, theme, logoUrl, slots, slotCount, columns, boardColor,
}: TemplateRenderProps & { columns: number; boardColor: string }) {
  const bySlot = new Map(slots.map((s) => [s.slotIndex, s]));
  return (
    <div className="flex h-full w-full flex-col" style={{ fontFamily: theme.fontFamily, background: boardColor }}>
      <div
        className="flex items-center justify-between px-3 py-2 text-lg font-extrabold text-white"
        style={{ background: theme.primary }}
      >
        <span className="flex items-center gap-2">
          {logoUrl && <img src={logoUrl} alt="logo" className="h-6" />}
          {headerText}
        </span>
      </div>
      <div className="grid flex-1 gap-2 p-2" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {Array.from({ length: slotCount }).map((_, i) => (
          <SlotRenderer key={i} slot={bySlot.get(i) ?? null} theme={theme} />
        ))}
      </div>
    </div>
  );
}

export function ClassicGrid(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={3} boardColor={props.theme.primary} />;
}
