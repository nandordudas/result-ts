// `oxlint --fix` (unused-imports) only sees <script>, so it deletes imports used only in a
// Vue template, and the component then renders as an unknown, empty element. Guard against it.
import { readdirSync, readFileSync } from 'node:fs'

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

/** Whether an import statement names `name`; a mention further down, such as in `defineOptions`, does not count. */
const isImported = (name: string, source: string) =>
  new RegExp(`^import\\s[^'"]*\\b${name}\\b[^'"]*\\sfrom\\s`, 'm').test(source)

describe('docs theme components', () => {
  it('knows an import from a mention of the name', () => {
    expect(isImported('Pane', "import {\n  Pane,\n} from './pane'\n")).toBe(true)
    expect(isImported('Pane', "import { ref } from 'vue'\ndefineOptions({ components: { Pane } })\n")).toBe(false)
  })

  it.each(files)('%s imports every component its template uses', file => {
    const source = readFileSync(new URL(file.replaceAll('\\', '/'), theme), 'utf8')
    const template = source.slice(source.indexOf('<template>'))
    const used = new Set([...template.matchAll(/<([A-Z]\w*)/g)].map(match => match[1]!))
    const missing = [...used].filter(name => !builtins.has(name) && !isImported(name, source))
    expect(missing).toEqual([])
  })
})
