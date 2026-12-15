import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // the simulation tests run full 2-million-period sessions
    testTimeout: 120_000,
    hookTimeout: 120_000
  }
})
