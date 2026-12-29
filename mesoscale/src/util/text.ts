export const thousands = (n: number): string => Math.round(n).toLocaleString('en-GB');

export const count = (n: number, word: string): string =>
  `${thousands(n)} ${word}${Math.round(n) === 1 ? '' : 's'}`;

export const percent = (part: number): string =>
  `${part > 0 && part < 0.095 ? Math.round(1000 * part) / 10 : Math.round(100 * part)} %`;

/** With as many digits as mean something: 0.43, 4.3, 43. */
export function short(x: number): string {
  if (x === 0) return '0';
  const digits = Math.max(0, 1 - Math.floor(Math.log10(Math.abs(x))));
  return x.toFixed(Math.min(4, digits));
}

/** A value and its error, both cut where the error begins: “12.3 ± 0.4”. */
export function withError(x: number, error: number): string {
  if (!(error > 0)) return short(x);
  const digits = Math.min(4, Math.max(0, -Math.floor(Math.log10(error))));
  return `${x.toFixed(digits)} ± ${error.toFixed(digits)}`;
}

/** Nanoseconds in the unit that suits them. */
export function duration(ns: number): string {
  if (ns < 1000) return `${short(ns)} ns`;
  return `${(ns / 1000).toFixed(ns < 10_000 ? 1 : 0)} µs`;
}
