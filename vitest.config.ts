import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // The card games play thousands of full hands, which is slow on CI.
    testTimeout: 120_000,
    include: ['src/**/*.test.{ts,js}'],
  },
});
