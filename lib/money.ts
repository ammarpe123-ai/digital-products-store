const persianNumberFormatter = new Intl.NumberFormat('fa-IR', {
  maximumFractionDigits: 0,
});

export function formatNumberFa(value: number): string {
  if (!Number.isFinite(value)) {
    throw new TypeError('formatNumberFa expects a finite number');
  }
  return persianNumberFormatter.format(Math.trunc(value));
}

/** Prices are stored as integer Toman amounts; this is the only display formatter. */
export function formatToman(value: number): string {
  return `${formatNumberFa(value)} تومان`;
}
