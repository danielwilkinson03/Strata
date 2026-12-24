import { randomBytes } from 'node:crypto';

async function cloudflare(path, body) {
  const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method: body ? 'PUT' : 'GET',
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN.trim()}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return response.json();
}

/** The game server's web address. Chooses one if the account has none yet. */
export async function serverAddress() {
  const accounts = await cloudflare('/accounts');
  if (!accounts.success || accounts.result.length !== 1)
    throw new Error(`Cloudflare did not list one account (${accounts.errors?.map((e) => e.code)})`);
  const account = accounts.result[0].id;
  let found = await cloudflare(`/accounts/${account}/workers/subdomain`);
  if (!found.result?.subdomain) {
    // Code 10007 means the account has no address yet. Anything else must not lead to choosing a new one.
    if (!found.errors?.some((e) => e.code === 10007)) throw new Error('Cloudflare did not give the address');
    const subdomain = `strata-${randomBytes(4).toString('hex')}`;
    found = await cloudflare(`/accounts/${account}/workers/subdomain`, { subdomain });
    if (!found.success)
      throw new Error(`Cloudflare refused the address (${found.errors?.map((e) => e.code)})`);
  }
  return `https://strata.${found.result.subdomain}.workers.dev`;
}
