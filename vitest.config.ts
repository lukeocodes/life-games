import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['{games,packages}/*/src/**/*.test.ts', 'graphics-maker/src/**/*.test.ts'] },
})
