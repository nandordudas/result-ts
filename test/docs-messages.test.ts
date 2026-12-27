// People look up a key they found in a log, so the guide must list every key, with the text the package ships.
import { readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

import * as messages from '../src/messages.ts'

const { defineMessages, ...english } = messages
const code = (text: string) => `\`${text}\``

const page = readFileSync(new URL('../docs/guide/messages.md', import.meta.url), 'utf8')

it('docs/guide/messages.md lists every error key with its English text', () => {
  // | `result-ts:unwrap` | when | cause | `Called unwrap on Err` |
  // Code, because VitePress takes a plain `{ … }` at the end of a cell for attributes and drops it.
  const rows = page.split(/\r?\n/).filter(line => line.startsWith('| `result-ts:'))
  const cells = rows.map(row => row.split('|').map(cell => cell.trim()))
  const shipped = Object.entries(english).map(([key, text]) => [
    code(`result-ts:${key}`),
    code(typeof text === 'string' ? text : text('"…"')),
  ])
  expect(Object.fromEntries(cells.map(([, key, , , text]) => [key, text]))).toStrictEqual(Object.fromEntries(shipped))
})

it('docs/guide/messages.md shows the error of defineMessages as it is', () => {
  const [, shown] = /^\/\/ TypeError: (defineMessages: .*)$/m.exec(page) ?? []
  expect(() => defineMessages({ unwrap: 'Unexpected failure', gen: '' } as never)).toThrow(new TypeError(shown))
})
