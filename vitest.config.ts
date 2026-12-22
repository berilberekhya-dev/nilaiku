import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['src/**/*.test.{ts,tsx}', 'neon/tests/**/*.test.ts', 'api/**/*.test.ts'],
      environment: 'node',
      setupFiles: ['fake-indexeddb/auto'],
      coverage: {
        provider: 'v8',
        include: ['src/lib/grading/**/*.ts'],
        exclude: ['src/lib/grading/__tests__/**', 'src/lib/grading/index.ts'],
        thresholds: { branches: 95 },
      },
    },
  }),
);
