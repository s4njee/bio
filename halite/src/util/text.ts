/** “1 atom”, “4,779 atoms”. */
export function count(n: number, noun: string): string {
  const plural = /(s|x|z|ch|sh)$/.test(noun) ? 'es' : 's';
  return `${n.toLocaleString('en-US')} ${noun}${n === 1 ? '' : plural}`;
}

const DIGITS = '₀₁₂₃₄₅₆₇₈₉';
/** `TiO2` as TiO₂. */
export const subscripts = (text: string): string =>
  text.replace(/(?<=[A-Za-z)\]])[\d.]+/g, (n) =>
    [...n].map((c) => DIGITS[Number(c)] ?? c).join(''),
  );

export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const NUMBERS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' ');
export const numberWord = (n: number): string => NUMBERS[n] ?? String(n);

/** “a, b and c” */
export const list = (words: readonly string[]): string =>
  words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
