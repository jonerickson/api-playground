/** Rounded, because the server and the browser write long decimals differently. */
export const percent = (share: number) => `${Number((share * 100).toFixed(2))}%`;

export type LogScale = { position: (value: number) => number; ticks: number[] };

/** A log scale over whole powers of ten. Positions run from 0 to 1. */
export function logScale(values: number[]): LogScale {
  const logs = values.filter((value) => value > 0).map(Math.log10);
  const low = logs.length ? Math.floor(Math.min(...logs)) : 0;
  const high = Math.max(logs.length ? Math.ceil(Math.max(...logs)) : 2, low + 1);
  return {
    position: (value) => (Math.log10(Math.max(value, 10 ** low)) - low) / (high - low),
    ticks: Array.from({ length: high - low + 1 }, (_, index) => Number((10 ** (low + index)).toPrecision(1))),
  };
}

/** The smallest value that at least this share of the values are no larger than. */
export function percentile(values: number[], share: number) {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.max(Math.ceil(share * sorted.length), 1) - 1];
}
