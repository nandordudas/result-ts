import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

const sources: Record<string, string> = {
  '@nandordudas/result-ts': './src/result.ts',
  '@nandordudas/result-ts/messages': './src/messages.ts',
}

export default defineConfig({
  plugins: [
    {
      // Examples, benchmarks and docs import the package by name, as users do; run them against the source.
      // Except test/: test/dist.test.ts must keep resolving the built package.
      name: 'package-name-to-source',
      enforce: 'pre',
      resolveId(id, importer) {
        const source = sources[id]
        return source && !importer?.includes('/test/') ? fileURLToPath(new URL(source, import.meta.url)) : null
      },
    },
  ],
  test: {
    include: ['src/**/*.test.ts', 'examples/**/*.test.{ts,tsx}', 'test/**/*.test.ts', 'docs/snippets/*.test.ts'],
    // A test that asserts nothing passes for the wrong reason.
    expect: { requireAssertions: true },
    // Shuffled, so no test can rely on what an earlier one left behind. A failing run prints its seed.
    sequence: { shuffle: true },
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*{.test,.type-test}.ts'],
      thresholds: { 100: true },
    },
  },
})
