import { importPKCS8, SignJWT } from 'jose';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const held = new Map<string, { token: string; until: number }>();

export interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

/** Signs the server in to Google for one purpose (`scope`). Reuses the answer until shortly before it expires. */
export async function googleToken(account: ServiceAccount, scope: string): Promise<string> {
  const name = `${account.client_email} ${scope}`;
  const known = held.get(name);
  if (known && known.until > Date.now()) return known.token;
  const assertion = await new SignJWT({ scope })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(account.client_email)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(await importPKCS8(account.private_key, 'RS256'));
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Google refused the server's sign-in (${response.status})`);
  const { access_token, expires_in } = await response.json<{ access_token: string; expires_in: number }>();
  held.set(name, { token: access_token, until: Date.now() + (expires_in - 300) * 1000 });
  return access_token;
}
