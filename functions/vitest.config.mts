import { defineConfig } from 'vitest/config';

export default defineConfig({
  // H-831: files run one after another, because the username tests clear the shared emulators between cases.
  test: { include: ['test/**/*.test.ts'], testTimeout: 30000, fileParallelism: false },
});
