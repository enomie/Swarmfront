/** What the player has chosen, kept in the browser; without storage nothing is remembered. */
export const readStored = (key: string): string | null => globalThis.localStorage?.getItem(key) ?? null;

export const writeStored = (key: string, value: string): void => globalThis.localStorage?.setItem(key, value);
