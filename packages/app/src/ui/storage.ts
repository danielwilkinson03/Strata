/**
 * Small notes this phone keeps for itself, such as settings and which tips were read. Never match progress:
 * losing any of this must be harmless, so a full or blocked storage is ignored.
 */
const PREFIX = 'strata.';

export function recall<T>(key: string, fallback: T): T {
  try {
    const text = localStorage.getItem(PREFIX + key);
    return text === null ? fallback : (JSON.parse(text) as T);
  } catch {
    return fallback;
  }
}
export function remember(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // The setting still works until the app is closed.
  }
}
