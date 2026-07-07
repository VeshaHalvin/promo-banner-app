export function formatPrice(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function discountPercent(regular: number, sale: number): number {
  if (regular <= 0 || sale >= regular) return 0;
  const pct = Math.floor((1 - sale / regular) * 100);
  return Math.min(99, Math.max(0, pct));
}
