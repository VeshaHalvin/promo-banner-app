import { useMemo } from 'react';
import type { SlotData } from './types';
import type { Theme } from '../db/types';
import { formatPrice } from '../lib/money';

export function SlotRenderer({ slot, theme }: { slot: SlotData | null; theme: Theme }) {
  const imageUrl = useMemo(
    () => (slot?.product.imageBlob ? URL.createObjectURL(slot.product.imageBlob) : null),
    [slot?.product.imageBlob],
  );

  if (!slot) {
    return (
      <div className="flex items-center justify-center rounded border border-dashed border-gray-300 bg-black/5 text-xs text-gray-400">
        empty slot
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-start rounded bg-white p-2 shadow-sm">
      {slot.badge && (
        slot.badge.style === 'starburst' ? (
          <span
            className="absolute right-1 top-1 flex h-8 w-8 rotate-6 items-center justify-center rounded-full text-[10px] font-black text-white"
            style={{ background: theme.primary }}
          >
            {slot.badge.text}
          </span>
        ) : (
          <span
            className="absolute left-1 top-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
            style={{ background: theme.primary }}
          >
            {slot.badge.text}
          </span>
        )
      )}
      {imageUrl ? (
        <img src={imageUrl} alt={slot.displayName} className="mb-1 aspect-square w-3/4 rounded object-contain" />
      ) : (
        <div className="mb-1 aspect-square w-3/4 rounded bg-gradient-to-br from-slate-200 to-slate-300" />
      )}
      <div className="text-center text-xs font-semibold text-gray-800">{slot.displayName}</div>
      <div className="text-lg font-black leading-none" style={{ color: theme.primary }}>
        {formatPrice(slot.price)}
      </div>
      {slot.oldPrice != null && (
        <div className="text-xs text-gray-400 line-through">{formatPrice(slot.oldPrice)}</div>
      )}
    </div>
  );
}
