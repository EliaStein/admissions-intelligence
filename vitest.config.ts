import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';

export default defineConfig({
  // Component tests (tests/*.test.tsx) render JSX; Next compiles it in the app,
  // esbuild does here.
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      // `server-only` throws when imported outside an RSC bundler; stub it so
      // server modules can be unit-tested in Node.
      'server-only': fileURLToPath(new URL('./tests/stubs/empty.ts', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Node by default. A component test opts into a browser-like environment
    // with a `// @vitest-environment jsdom` line at its top.
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
