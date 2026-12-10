import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`          -> folder dist/ biasa (untuk di-hosting di server/intranet)
// `npm run build:offline`  -> dist-offline/index.html satu file, bisa dibuka langsung tanpa server
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'offline' ? [viteSingleFile()] : [])],
  build: {
    outDir: mode === 'offline' ? 'dist-offline' : 'dist',
    chunkSizeWarningLimit: 2000
  }
}));
