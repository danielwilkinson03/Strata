import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The list lets public/sw.js drop the files of older versions.
  build: { manifest: 'files.json', target: 'es2024', chunkSizeWarningLimit: 1500 },
});
