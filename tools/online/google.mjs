import { createSign } from 'node:crypto';

/** Signs in to Google as the service account, for ten minutes. */
export async function googleToken(key) {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const aud = 'https://oauth2.googleapis.com/token';
  const scope = 'https://www.googleapis.com/auth/cloud-platform';
  const claim = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: key.client_email, scope, aud, iat: now, exp: now + 600 })}`;
  const assertion = `${claim}.${createSign('RSA-SHA256').update(claim).sign(key.private_key, 'base64url')}`;
  const grant_type = 'urn:ietf:params:oauth:grant-type:jwt-bearer';
  const response = await fetch(aud, {
    method: 'POST',
    body: new URLSearchParams({ grant_type, assertion }),
  });
  if (!response.ok) throw new Error(`Google refused the service account key (${response.status})`);
  return (await response.json()).access_token;
}
