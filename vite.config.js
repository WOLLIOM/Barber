import { defineConfig } from 'vite';

export default defineConfig({
  base: '/barberverse-3d/',
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});