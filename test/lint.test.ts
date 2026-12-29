import { readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

it('.oxlintrc.json has no extended globs: oxlint matches nothing with them and does not say so', () => {
  const config = readFileSync(new URL('../.oxlintrc.json', import.meta.url), 'utf8')
  expect(config.match(/"[^"]*[?*+@!]\([^"]*"/g) ?? []).toStrictEqual([])
})
