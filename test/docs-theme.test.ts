// `oxlint --fix` (unused-imports) only sees <script>, so it deletes imports used only in a
// Vue template, and the component then renders as an unknown, empty element. Guard against it.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const theme = new URL('../docs/.vitepress/theme/', import.meta.url)
const builtins = new Set([
  'ClientOnly',
  'Component',
  'Content',
  'KeepAlive',
  'Suspense',
  'Teleport',
  'Transition',
  'TransitionGroup',
])

const files = readdirSync(theme, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.vue'))

describe('docs theme components', () => {
  it.each(files)('%s imports every component its template uses', file => {
    const source = readFileSync(join(theme.pathname, file), 'utf8')
    const template = source.slice(source.indexOf('<template>'))
    const used = new Set([...template.matchAll(/<([A-Z]\w*)/g)].map(match => match[1]!))
    const missing = [...used].filter(
      name => !builtins.has(name) && !new RegExp(`import[^;]*\\b${name}\\b`).test(source),
    )
    expect(missing).toEqual([])
  })
})
