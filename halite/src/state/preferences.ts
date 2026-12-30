/** Anything that is worth keeping in this browser, such as what a student has answered. */
export function read(key: string): string | null {
  try {
    return localStorage.getItem(`halite.${key}`);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string): void {
  try {
    if (value !== read(key)) localStorage.setItem(`halite.${key}`, value);
  } catch {
    // Storage can be full or turned off. The choice then lasts until the page is closed.
  }
}

/** What was opened last from the library, the latest first. */
export const opened = (): string[] => read('opened')?.split(' ') ?? [];

export function rememberOpened(id: string): void {
  const before = opened();
  if (before[0] !== id)
    remember('opened', [id, ...before.filter((one) => one !== id)].slice(0, 4).join(' '));
}
