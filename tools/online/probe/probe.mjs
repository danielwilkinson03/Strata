/** Throwaway, read-only: what may the Firebase account do about storage? Prints only yes/no and status names. */
import { createSign } from 'node:crypto';
const key = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const aud = 'https://oauth2.googleapis.com/token';
const claim = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud, iat: now, exp: now + 600 })}`;
const assertion = `${claim}.${createSign('RSA-SHA256').update(claim).sign(key.private_key, 'base64url')}`;
const { access_token } = await (await fetch(aud, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) })).json();
const say = (t) => console.log(`::notice title=Probe::${t}`);
const ask = async (name, url, body) => {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const d = await r.json().catch(() => ({}));
  const reasons = d.error?.details?.map((x) => x.reason).filter(Boolean);
  say(`${name}: ${r.status} ${d.error?.status ?? ''} ${reasons ?? ''}`);
  return d;
};
const p = key.project_id;
const perms = await ask('permissions', `https://cloudresourcemanager.googleapis.com/v1/projects/${p}:testIamPermissions`, { permissions: ['datastore.databases.create', 'datastore.databases.get', 'datastore.entities.create', 'datastore.entities.get', 'datastore.entities.delete', 'firebasedatabase.instances.create', 'firebasedatabase.instances.get', 'firebasedatabase.instances.update', 'serviceusage.services.enable', 'serviceusage.services.get', 'firebaserules.releases.create', 'firebaserules.releases.update', 'firebaserules.rulesets.create', 'cloudmessaging.messages.create', 'resourcemanager.projects.get'] });
say(`allowed: ${perms.permissions?.join(' ')}`);
for (const s of ['firestore', 'firebasedatabase', 'firebaserules', 'fcm'])
  say(`${s} is ${(await ask(`${s} service`, `https://serviceusage.googleapis.com/v1/projects/${p}/services/${s}.googleapis.com`)).state}`);
say(`firestore databases: ${(await ask('firestore', `https://firestore.googleapis.com/v1/projects/${p}/databases`)).databases?.length ?? 0}`);
say(`realtime databases: ${(await ask('rtdb', `https://firebasedatabase.googleapis.com/v1beta/projects/${p}/locations/-/instances`)).instances?.length ?? 0}`);
