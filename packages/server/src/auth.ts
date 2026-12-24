import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { Env } from './env.ts';

/** Google's public keys for Firebase sign-in tokens. */
const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let googleKeys: JWTVerifyGetKey | undefined;

/** Checks a Firebase sign-in token and returns the account id, or null if it is not genuine. */
export async function verifyFirebase(
  token: string,
  project: string,
  keys: JWTVerifyGetKey,
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      audience: project,
      issuer: `https://securetoken.google.com/${project}`,
      requiredClaims: ['sub', 'exp', 'iat'],
    });
    return payload.sub ? `google:${payload.sub}` : null;
  } catch {
    return null;
  }
}

const isThisComputer = (host: string): boolean => host === 'localhost' || host === '127.0.0.1';

/** The signed-in account behind a request, or null. Fails closed when sign-in is not set up. */
export async function whoIs(request: Request, env: Env): Promise<string | null> {
  const token = tokenFrom(request);
  if (!token || token.length > 4096) return null;
  if (env.DEV_AUTH === '1' && isThisComputer(new URL(request.url).hostname)) {
    const name = /^dev\.([a-z0-9]{1,20})$/.exec(token)?.[1];
    if (name) return `dev:${name}`;
  }
  if (!env.FIREBASE_PROJECT_ID) return null;
  googleKeys ??= createRemoteJWKSet(new URL(KEYS_URL));
  return verifyFirebase(token, env.FIREBASE_PROJECT_ID, googleKeys);
}

/** Browsers cannot add headers to a live connection, so there the token travels as a second protocol name. */
function tokenFrom(request: Request): string | undefined {
  const header = request.headers.get('Authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7);
  const [name, token] = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map((s) => s.trim());
  return name === 'strata' ? token : undefined;
}
