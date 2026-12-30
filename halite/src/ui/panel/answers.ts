/** Numbers are right within one percent, and words without regard to case and signs. */
export function isRight(given: string, answer: string): boolean {
  const plain = (text: string) =>
    text
      .toLowerCase()
      .replace(',', '.')
      .replace(/[^\p{L}\p{N}.+-]/gu, '')
      .replace(/\.$/, '');
  const [x, y] = [parseFloat(plain(given)), parseFloat(plain(answer))];
  if (Number.isFinite(x) && Number.isFinite(y))
    return Math.abs(x - y) <= Math.max(1e-9, Math.abs(y) * 0.01);
  return plain(given) !== '' && plain(given) === plain(answer);
}
