// A video that is missing shows an empty box, and nothing else fails.
import { readdirSync, readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

const docs = new URL('../docs/', import.meta.url)
const pages = ['blog', 'guide', 'recipes', 'reference'].flatMap(section =>
  readdirSync(new URL(section, docs)).map(file => readFileSync(new URL(`${section}/${file}`, docs), 'utf8')),
)
const shown = pages.flatMap(page => Array.from(page.matchAll(/<DocsVideo name="(.+?)" title="/g), match => match[1]!))

it('every video on a page has its files, and every file is on a page', () => {
  const files = [...new Set(shown)].flatMap(name => [`${name}.mp4`, `${name}.webp`])
  expect(readdirSync(new URL('public/videos', docs)).toSorted()).toEqual(files.toSorted())
})
