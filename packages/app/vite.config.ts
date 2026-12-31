import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { version } from './package.json';

export default defineConfig({
  plugins: [react()],
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(version) },
  // The list lets public/sw.js drop the files of older versions.
  build: { manifest: 'files.json', target: 'es2024', chunkSizeWarningLimit: 1500 },
});
