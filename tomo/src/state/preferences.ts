/** Anything that is worth keeping in this browser. */
export function read(key: string): string | null {
  try {
    return localStorage.getItem(`tomo.${key}`);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string): void {
  try {
    if (value !== read(key)) localStorage.setItem(`tomo.${key}`, value);
  } catch {
    // Storage can be full or turned off. The choice then lasts until the page is closed.
  }
}
