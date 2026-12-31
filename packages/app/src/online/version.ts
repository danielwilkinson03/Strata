/** Which version of the game this is, and whether there is a newer one. */
export const VERSION = import.meta.env.VITE_VERSION ?? '';
/** Where each kind of player gets the game, so that nobody hears of a version they cannot get yet. */
const PAGE = '/version.json';
const APP = 'https://api.github.com/repos/danielwilkinson03/Strata/releases/latest';

const parts = (version: string) => version.split('.').map(Number);

/** Compares versions such as 1.9.0 and 1.10.0. Anything that is not one never counts as newer. */
export function isNewer(version: string, than: string): boolean {
  if (!/^\d+\.\d+\.\d+$/.test(version)) return false;
  const [a, b] = [parts(version), parts(than)];
  const at = a.findIndex((n, i) => n !== b[i]);
  return at >= 0 && a[at]! > (b[at] ?? 0);
}

/** The newest version if this one is older, or null. Not finding out is harmless: it is tried again later. */
export async function newerVersion(inBrowser: boolean, mine = VERSION): Promise<string | null> {
  try {
    const response = await fetch(inBrowser ? PAGE : APP, {
      cache: 'no-cache',
      signal: AbortSignal.timeout(10_000),
    });
    const found = (await response.json()) as { version?: unknown; tag_name?: unknown };
    const version = String(inBrowser ? found.version : found.tag_name).replace(/^v/, '');
    return isNewer(version, mine) ? version : null;
  } catch {
    return null;
  }
}
