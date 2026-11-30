import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.spec.ts'],
    exclude: ['test/integration/**'],
    environment: 'node',
    setupFiles: ['./test/setup-env.ts'],
  },
});