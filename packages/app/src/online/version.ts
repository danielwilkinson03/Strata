/** Which version of the game this is, and whether there is a newer one. */
export const VERSION = import.meta.env.VITE_VERSION ?? '';
const SERVER = import.meta.env.VITE_SERVER_URL ?? '';

const parts = (version: string) => version.split('.').map(Number);

/** Compares versions such as 1.9.0 and 1.10.0. Anything that is not one never counts as newer. */
export function isNewer(version: unknown, than: string): boolean {
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) return false;
  const [a, b] = [parts(version), parts(than)];
  const at = a.findIndex((n, i) => n !== b[i]);
  return at >= 0 && a[at]! > (b[at] ?? 0);
}

/** The newest version if this one is older, or null. Needs no sign-in, and tells the server nothing. */
export async function newerVersion(): Promise<string | null> {
  if (!SERVER) return null;
  try {
    const response = await fetch(`${SERVER}/api/health`, { signal: AbortSignal.timeout(10_000) });
    const { version } = (await response.json()) as { version?: unknown };
    return isNewer(version, VERSION) ? (version as string) : null;
  } catch {
    return null;
  }
}
