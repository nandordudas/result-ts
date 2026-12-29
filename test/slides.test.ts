// docs/privacy.md promises that nothing comes from third parties without consent, and Slidev loads Google Fonts and an
// icon from a CDN by default.
import { readdirSync, readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

const slides = new URL('../docs/slides/', import.meta.url)
const decks = readdirSync(slides).filter(file => file.endsWith('.md'))

const read = (file: string) => readFileSync(new URL(file, slides), 'utf8').replaceAll('\r\n', '\n')

describe.each(decks)('docs/slides/%s', deck => {
  it('loads no fonts and no icon from elsewhere', () => {
    const [, frontmatter] = /^---\n([\s\S]*?)\n---\n/.exec(read(deck)) ?? []
    expect(frontmatter).toMatch(/^fonts:\n {2}provider: none$/m)
    expect(frontmatter).toMatch(/^favicon: \/\w/m)
  })

  // oxfmt puts a blank line after `---`, and Slidev then shows the settings as text: write them in a yaml block.
  it('has no settings of a slide that Slidev reads as text', () => {
    expect(read(deck)).not.toMatch(/^---\n\n\w+: /m)
  })
})

it('stops the animations for readers who prefer reduced motion', () => {
  expect(read('style.css')).toContain('@media (prefers-reduced-motion: reduce)')
})
