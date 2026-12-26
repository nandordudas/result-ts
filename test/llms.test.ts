import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import config from '../docs/.vitepress/config.ts'
import { llmsFiles } from '../docs/.vitepress/llms.ts'

type Options = Parameters<typeof llmsFiles>[0]

describe('llms.txt', () => {
  const url = 'https://example.com/base'
  const files = llmsFiles({
    title: 'result-ts',
    description: 'Typed results',
    url,
    srcDir: fileURLToPath(new URL('../docs', import.meta.url)),
    sidebar: config.themeConfig!.sidebar as Options['sidebar'],
  })
  const full = files.get('llms-full.txt')!

  it('indexes every page as Markdown', () => {
    const links = [...files.get('llms.txt')!.matchAll(/\]\((.+?)\)/g)].map(m => m[1]!)
    expect(links).toContain(`${url}/reference/api.md`)
    for (const link of links) expect(files.has(link.slice(url.length + 1)), link).toBe(true)
    expect(files.size).toBe(links.length + 2)
  })

  it('describes every page in the index', () => {
    const links = files.get('llms.txt')!.match(/^- .+$/gm)!
    expect(links.filter(link => !/\.md\): \S/.test(link))).toEqual([])
  })

  it('leaves no VitePress-only syntax behind', () => {
    const prose = full.replace(/^```[\s\S]+?^```$/gm, '')
    expect(prose).not.toMatch(/^<<<|^<script|^<[A-Z]|^:::|\{#[\w-]+\}/m)
    expect(prose).not.toMatch(/\]\(\.{0,2}\//)
    expect(full).not.toMatch(/#(?:end)?region|\[!code/)
  })

  it('keeps fenced code as written', () => {
    expect(files.get('guide/getting-started.md')).toContain('<script type="module">')
  })

  it('inlines snippets and resolves links against the site', () => {
    expect(files.get('guide/interop.md')).toContain('```ts\n')
    expect(files.get('guide/interop.md')).toContain(`](${url}/guide/async)`)
  })
})
