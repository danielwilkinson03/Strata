import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'rules',
          include: ['packages/{engine,match}/test/**/*.test.ts'],
          testTimeout: 60_000,
        },
      },
      'packages/server',
    ],
  },
});
