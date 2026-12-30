// A diagram without a size gets a frame without a height, and nothing else fails.
import { readdirSync, readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

import diagrams from '../docs/.vitepress/theme/diagrams.data.ts'

const docs = new URL('../docs/', import.meta.url)
const pages = readdirSync(docs, { recursive: true, encoding: 'utf8' }).filter(file => /^[\w/\\-]+\.md$/.test(file))
const shown = pages.flatMap(page =>
  Array.from(
    readFileSync(new URL(page.replaceAll('\\', '/'), docs), 'utf8').matchAll(/<ArchifyDiagram name="(.+?)" title="/g),
    match => match[1]!,
  ),
)

it('every diagram on a page has a size, and every file is on a page', () => {
  expect(Object.keys(diagrams.load()).toSorted()).toEqual([...new Set(shown)].toSorted())
})

it('reads the size of the drawing, not of an icon in it', () => {
  expect(diagrams.load()).toMatchObject({ 'http': [1_050, 652], 'result-flow': [1_160, 537] })
})
