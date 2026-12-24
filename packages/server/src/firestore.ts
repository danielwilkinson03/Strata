/**
 * Where backups are kept: a Firestore database in the group's Firebase account, which is a different company and
 * a different account from the live server. Only this server can read or write it, and what it holds is encrypted.
 */
import { googleToken, type ServiceAccount } from './google.ts';

const HOST = 'https://firestore.googleapis.com/v1';
const SCOPE = 'https://www.googleapis.com/auth/datastore';
/** Firestore's own limit is 1,048,576 bytes for a whole document. */
const MAX_BYTES = 1_000_000;

/** One match, or the friends list. Holds nothing that says whose it is. */
export interface Shelf {
  label: string;
  /** Which key locked it. */
  key: string;
  /** The copies kept, from oldest to newest. */
  versions: number[];
  /** How many people are on the friends list. */
  size: number;
}

/** The backup database has not been created, or was deleted. Only Daniel can fix that. */
export class NoDatabase extends Error {}
/** Nothing can be filed for now. Any other error is about the one backup that was being handled. */
export class Unreachable extends Error {}

interface Doc {
  name: string;
  fields?: Record<
    string,
    {
      stringValue?: string;
      integerValue?: string;
      bytesValue?: string;
      arrayValue?: { values?: Doc['fields'][] };
    }
  >;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

function toShelf(doc: Doc): Shelf {
  const { key, versions, size } = doc.fields ?? {};
  const list = (versions?.arrayValue?.values ?? []) as { integerValue?: string }[];
  return {
    label: doc.name.split('/').at(-1)!,
    key: key?.stringValue ?? '',
    versions: list.map((v) => Number(v.integerValue)),
    size: Number(size?.integerValue ?? 0),
  };
}

export class Firestore {
  private readonly root: string;
  constructor(private readonly account: ServiceAccount) {
    this.root = `projects/${account.project_id}/databases/(default)/documents`;
  }

  private async ask(path: string, body?: unknown): Promise<unknown> {
    let response: Response;
    let answer: string;
    try {
      response = await fetch(`${HOST}/${this.root}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${await googleToken(this.account, SCOPE)}` },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(20_000),
      });
      answer = await response.text();
    } catch (error) {
      throw new Unreachable('Google did not answer', { cause: error });
    }
    if (response.ok) return JSON.parse(answer);
    if (/SERVICE_DISABLED|database \S+ does not exist/i.test(answer))
      throw new NoDatabase('The backup database does not exist');
    if (response.status === 404 && !body) return null;
    // Google's message can name the project, so only its status is passed on.
    const text = `Firestore answered ${response.status} ${/"status": *"(\w+)"/.exec(answer)?.[1] ?? ''}`;
    const general = response.status >= 500 || [401, 403, 429].includes(response.status);
    throw general ? new Unreachable(text) : new Error(text);
  }

  async shelf(label: string): Promise<Shelf | null> {
    const doc = (await this.ask(`/shelves/${label}`)) as Doc | null;
    return doc && toShelf(doc);
  }

  async shelves(pageSize: number, page?: string): Promise<{ shelves: Shelf[]; next?: string }> {
    const query = new URLSearchParams({ pageSize: String(pageSize), ...(page ? { pageToken: page } : {}) });
    const found = (await this.ask(`/shelves?${query}`)) as {
      documents?: Doc[];
      nextPageToken?: string;
    } | null;
    return {
      shelves: (found?.documents ?? []).map(toShelf),
      ...(found?.nextPageToken ? { next: found.nextPageToken } : {}),
    };
  }

  async copy(label: string, version: number): Promise<Uint8Array<ArrayBuffer> | null> {
    const doc = (await this.ask(`/shelves/${label}/copies/${version}`)) as Doc | null;
    const data = doc?.fields?.data?.bytesValue;
    return data === undefined ? null : Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  }

  private clearing({ label, versions }: Shelf): { delete: string }[] {
    const name = `${this.root}/shelves/${label}`;
    return [...versions.map((v) => ({ delete: `${name}/copies/${v}` })), { delete: name }];
  }

  /** Throws out a shelf and everything on it. */
  async clear(shelf: Shelf): Promise<void> {
    await this.ask(':commit', { writes: this.clearing(shelf) });
  }

  /**
   * Files a copy, updates the list of copies and throws out old ones, along with the shelf this one replaces:
   * all of it, or none of it.
   */
  async file(
    shelf: Shelf,
    version: number,
    data: Uint8Array,
    thrownOut: number[],
    replaces: Shelf | null,
  ): Promise<void> {
    if (data.length > MAX_BYTES) throw new Error(`This backup is too big to file (${data.length} bytes)`);
    const name = `${this.root}/shelves/${shelf.label}`;
    const at = { timestampValue: new Date().toISOString() };
    const values = shelf.versions.map((v) => ({ integerValue: String(v) }));
    await this.ask(':commit', {
      writes: [
        {
          update: { name: `${name}/copies/${version}`, fields: { at, data: { bytesValue: toBase64(data) } } },
        },
        {
          update: {
            name,
            fields: {
              at,
              key: { stringValue: shelf.key },
              versions: { arrayValue: { values } },
              size: { integerValue: String(shelf.size) },
            },
          },
        },
        ...thrownOut.map((v) => ({ delete: `${name}/copies/${v}` })),
        ...(replaces ? this.clearing(replaces) : []),
      ],
    });
  }

  /** Whether someone without any key is turned away, as they must be. */
  async isPrivate(): Promise<boolean> {
    const response = await fetch(`${HOST}/${this.root}/shelves?pageSize=1`, {
      signal: AbortSignal.timeout(20_000),
    });
    return response.status === 401 || response.status === 403;
  }
}
