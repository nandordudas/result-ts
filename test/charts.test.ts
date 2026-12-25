import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { charts } from '../scripts/charts.ts'

describe('charts', () => {
  it.each(Object.entries(charts))('%s matches the table it is drawn from (run `pnpm charts`)', (name, svg) => {
    const file = readFileSync(new URL(`../docs/public/charts/${name}`, import.meta.url), 'utf8')
    expect(file.replaceAll('\r\n', '\n')).toBe(svg)
  })
})
