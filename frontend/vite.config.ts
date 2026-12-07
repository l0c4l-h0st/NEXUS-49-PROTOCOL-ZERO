import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// production: RGS only, no demo transport, no demo books, no dev panel
// demo:       local demo build (fictional credits + dev panel)
// development (vite dev server): everything
export default defineConfig(({ mode }) => {
  const production = mode === 'production';
  return {
    base: './',
    plugins: [svelte()],
    publicDir: production ? false : 'demo-public',
    define: {
      __DEMO__: JSON.stringify(!production),
      __DEV_PANEL__: JSON.stringify(!production),
    },
    server: { fs: { allow: ['..'] } },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.ts'],
    },
  };
});
