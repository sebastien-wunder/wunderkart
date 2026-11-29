import { defineConfig } from 'vite';

// Static site that works from any folder or sub-path.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 800 },
});
