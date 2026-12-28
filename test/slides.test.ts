// docs/privacy.md promises that nothing comes from Google without consent, and Slidev loads Google Fonts by default.
import { readdirSync, readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

const slides = new URL('../docs/slides/', import.meta.url)
const decks = readdirSync(slides).filter(file => file.endsWith('.md'))

it.each(decks)('docs/slides/%s loads no web fonts', deck => {
  const source = readFileSync(new URL(deck, slides), 'utf8').replaceAll('\r\n', '\n')
  const [, frontmatter] = /^---\n([\s\S]*?)\n---\n/.exec(source) ?? []
  expect(frontmatter).toMatch(/^fonts:\n {2}provider: none$/m)
})
