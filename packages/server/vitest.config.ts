import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

/** These tests run inside the same engine Cloudflare uses, with a real database for each match. */
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: { bindings: { DEV_AUTH: '1', OWNER_EMAIL: 'owner@dev.invalid' } },
    }),
  ],
  test: { include: ['test/**/*.test.ts'], testTimeout: 60_000 },
});
