/** Signs in to Google as the game's own service account, for the few Google services the server uses. */
import { importPKCS8, SignJWT } from 'jose';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';

/** Passes last an hour. They are kept in memory only, one for each thing the server may do. */
const passes = new Map<string, { token: string; until: number }>();

/** A pass that allows only what `scope` names. Throws if Google cannot be reached or refuses. */
export async function googleToken(serviceAccountJson: string, scope: string): Promise<string> {
  const known = passes.get(scope);
  if (known && Date.now() < known.until) return known.token;
  const { client_email, private_key } = JSON.parse(serviceAccountJson) as {
    client_email: string;
    private_key: string;
  };
  const assertion = await new SignJWT({ scope })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(client_email)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(await importPKCS8(private_key, 'RS256'));
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Google refused the server's key (${response.status})`);
  const { access_token, expires_in } = (await response.json()) as {
    access_token: string;
    expires_in: number;
  };
  passes.set(scope, { token: access_token, until: Date.now() + (expires_in - 300) * 1000 });
  return access_token;
}
