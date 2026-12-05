import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    {
      // Docs snippets import the package by name, as users do; run them against the source.
      // Scoped to docs/snippets: test/dist.test.ts must keep resolving the built package.
      name: 'docs-snippets-source',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id === '@nandordudas/result-ts' && importer?.includes('/docs/snippets/'))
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
