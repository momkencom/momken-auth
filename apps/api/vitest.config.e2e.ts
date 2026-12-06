import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    fileParallelism: false,
    maxWorkers: 1,
    include: ['**/*.e2e-spec.ts'],
  },
});
