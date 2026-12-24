/** The keys behind the backups. Uses only what both the server and Node have, because `tools/online` needs it too. */
const text = new TextEncoder();
/** The friends list is backed up beside the matches, under this name. A match id is always 12 characters. */
export const PEOPLE_ID = 'people';

const hex = (bytes: ArrayBuffer): string =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Makes a separate key for each purpose. Nobody can work back from one to the secret or to another. */
async function derive(secret: string, purpose: string): Promise<ArrayBuffer> {
  const from = await crypto.subtle.importKey('raw', text.encode(secret), 'HKDF', false, ['deriveBits']);
  const how = {
    name: 'HKDF',
    hash: 'SHA-256',
    salt: new Uint8Array(),
    info: text.encode(`strata ${purpose}`),
  };
  return crypto.subtle.deriveBits(how, from, 256);
}

/** BACKUP_KEY, made from the app's signing key so that there is one secret fewer to keep safe. */
export const backupKey = async (signingKey: string): Promise<string> =>
  hex(await derive(signingKey.replace(/\s/g, ''), 'backups'));

/** What our own automation shows the server to ask about backups. */
export const adminToken = async (key: string): Promise<string> => hex(await derive(key, 'automation'));

/** Compares without revealing, through timing, how much of it was right. */
export async function sameText(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', text.encode(s))));
  return hex(x!) === hex(y!);
}

export interface Keys {
  /** Changes with the key, to tell which backups can still be opened. */
  id: string;
  lock: CryptoKey;
  names: CryptoKey;
}

export async function openKeys(key: string): Promise<Keys> {
  const [id, lock, names] = await Promise.all(['id', 'lock', 'names'].map((p) => derive(key, p)));
  return {
    id: hex(id!).slice(0, 8),
    lock: await crypto.subtle.importKey('raw', lock!, 'AES-GCM', false, ['encrypt', 'decrypt']),
    names: await crypto.subtle.importKey('raw', names!, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
  };
}

/** The name a backup is filed under. A match's id is also its invitation, so it must not be readable there. */
export const labelFor = async (keys: Keys, id: string): Promise<string> =>
  hex(await crypto.subtle.sign('HMAC', keys.names, text.encode(id))).slice(0, 32);

const FORMAT = 1;
const IV = 12;

const through = (bytes: Uint8Array<ArrayBuffer>, change: CompressionStream | DecompressionStream) =>
  new Response(new Blob([bytes]).stream().pipeThrough(change)).arrayBuffer();

/** Packs and encrypts. `where` is sealed in, so a backup moved to another place does not open. */
export async function seal(keys: Keys, where: string, json: string): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const packed = await through(text.encode(json), new CompressionStream('gzip'));
  const how = { name: 'AES-GCM', iv, additionalData: text.encode(where) };
  const locked = await crypto.subtle.encrypt(how, keys.lock, packed);
  const sealed = new Uint8Array(1 + IV + locked.byteLength);
  sealed[0] = FORMAT;
  sealed.set(iv, 1);
  sealed.set(new Uint8Array(locked), 1 + IV);
  return sealed;
}

/** Fails if the backup was altered in any way. */
export async function unseal(keys: Keys, where: string, sealed: Uint8Array<ArrayBuffer>): Promise<string> {
  if (sealed[0] !== FORMAT) throw new Error(`Unknown backup format ${sealed[0]}`);
  const how = { name: 'AES-GCM', iv: sealed.slice(1, 1 + IV), additionalData: text.encode(where) };
  const packed = await crypto.subtle.decrypt(how, keys.lock, sealed.slice(1 + IV));
  return new TextDecoder().decode(await through(new Uint8Array(packed), new DecompressionStream('gzip')));
}
