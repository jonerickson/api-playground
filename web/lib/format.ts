export const number = (value: number, digits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Short enough to sit beside a point: 0.45, 7.9, 340 or 10.4k. */
export const brief = (value: number) => {
  if (value >= 1000) return `${number(value / 1000, value < 100_000 ? 1 : 0)}k`;
  return number(value, value < 1 ? 2 : value < 10 ? 1 : 0);
};

export const ms = (value: number) => `${number(value, value < 1 ? 2 : value < 10 ? 1 : 0)} ms`;

export const share = (value: number) => {
  const percentage = value * 100;
  return percentage > 0 && percentage < 0.1 ? "under 0.1%" : `${number(percentage, percentage < 10 && percentage > 0 ? 1 : 0)}%`;
};
