import path from 'node:path';
import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

export default defineConfig({
  plugins: [
    swc.vite({
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: 'es2022',
      },
    }),
  ],
  test: {
    include: ['test/integration/**/*.integration.spec.ts'],
    environment: 'node',
    globalSetup: path.resolve(__dirname, 'test/integration/global-setup.ts'),
    setupFiles: [path.resolve(__dirname, 'test/integration/load-env.ts')],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    pool: 'forks',
    maxWorkers: 1,
    fileParallelism: false,
  },
});