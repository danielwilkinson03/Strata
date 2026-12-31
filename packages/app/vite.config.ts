import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { version } from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    react(),
    {
      // The page of an older web version reads this to learn that there is a newer one.
      name: 'version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
      },
    },
  ],
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(version) },
  // The list lets public/sw.js drop the files of older versions.
  build: { manifest: 'files.json', target: 'es2024', chunkSizeWarningLimit: 1500 },
});
