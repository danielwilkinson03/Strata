import { createRemoteJWKSet, errors, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { Env } from './env.ts';

/** Google's public keys for Firebase sign-in tokens. */
const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let googleKeys: JWTVerifyGetKey | undefined;

const NOT_GENUINE = [
  errors.JWTClaimValidationFailed,
  errors.JWTExpired,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
  errors.JWKSNoMatchingKey,
];

export interface Account {
  uid: string;
  /** Only used to recognise the owner. Never stored, logged or sent to anyone. */
  email: string | null;
}

/** Checks a Firebase sign-in token and returns whose it is, or null if it is not a genuine Google sign-in. */
export async function verifyFirebase(
  token: string,
  project: string,
  keys: JWTVerifyGetKey,
): Promise<Account | null> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      audience: project,
      issuer: `https://securetoken.google.com/${project}`,
      requiredClaims: ['sub', 'exp', 'iat'],
    });
    const { sign_in_provider } = (payload.firebase ?? {}) as { sign_in_provider?: unknown };
    if (!payload.sub || sign_in_provider !== 'google.com') return null;
    const email = payload.email_verified === true && typeof payload.email === 'string' ? payload.email : null;
    return { uid: `google:${payload.sub}`, email };
  } catch (error) {
    if (NOT_GENUINE.some((kind) => error instanceof kind)) return null;
    // Google's keys could not be fetched. That says nothing about the token, so the app should try again.
    throw error;
  }
}

/** Gmail ignores capitals and dots, so the owner may write their address either way. */
function sameEmail(a: string, b: string): boolean {
  const plain = (email: string) => {
    const [name = '', host = ''] = email.trim().toLowerCase().split('@');
    return `${/^(gmail|googlemail)\.com$/.test(host) ? name.replaceAll('.', '') : name}@${host}`;
  };
  return plain(a) === plain(b);
}

/** The owner runs the group: always allowed in, and the only one who can remove people. */
export const isOwner = (account: Account, env: Env): boolean =>
  !!env.OWNER_EMAIL?.includes('@') && account.email !== null && sameEmail(account.email, env.OWNER_EMAIL);

const isThisComputer = (host: string): boolean => host === 'localhost' || host === '127.0.0.1';

/** The signed-in account behind a request, or null. Fails closed when sign-in is not set up. */
export async function whoIs(request: Request, env: Env): Promise<Account | null> {
  const token = tokenFrom(request);
  if (!token || token.length > 4096) return null;
  if (env.DEV_AUTH === '1' && isThisComputer(new URL(request.url).hostname)) {
    const name = /^dev\.([a-z0-9]{1,20})$/.exec(token)?.[1];
    if (name) return { uid: `dev:${name}`, email: `${name}@dev.invalid` };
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
