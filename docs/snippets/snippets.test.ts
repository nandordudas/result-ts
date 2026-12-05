// Every docs snippet must run, not only typecheck: importing a module executes it.
import { readdirSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

const files = readdirSync(new URL('.', import.meta.url))
  .filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .map(f => f.slice(0, -'.ts'.length))

describe('docs snippets', () => {
  it.each(files)('runs %s', async file => {
    await expect(import(/* @vite-ignore */ `./${file}.ts`)).resolves.toBeDefined()
  })
})
