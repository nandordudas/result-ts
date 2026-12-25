import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    {
      // Examples, benchmarks and docs import the package by name, as users do; run them against the source.
      // Except test/: test/dist.test.ts must keep resolving the built package.
      name: 'package-name-to-source',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id === '@nandordudas/result-ts' && !importer?.includes('/test/'))
          return fileURLToPath(new URL('./src/result.ts', import.meta.url))
        return null
      },
    },
  ],
  test: {
    include: ['src/**/*.test.ts', 'examples/**/*.test.{ts,tsx}', 'test/**/*.test.ts', 'docs/snippets/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/result.ts'],
      thresholds: { 100: true },
    },
  },
})
