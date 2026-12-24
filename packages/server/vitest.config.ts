import { generateKeyPairSync } from 'node:crypto';
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

/** A throwaway key. The tests answer in Google's place, so nothing is ever sent. */
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
  client_email: 'game@dev.invalid',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
});

/** These tests run inside the same engine Cloudflare uses, with a real database for each match. */
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          DEV_AUTH: '1',
          OWNER_EMAIL: 'owner@dev.invalid',
          FIREBASE_PROJECT_ID: 'test',
          FIREBASE_SERVICE_ACCOUNT,
        },
      },
    }),
  ],
  test: { include: ['test/**/*.test.ts'], testTimeout: 60_000 },
});
