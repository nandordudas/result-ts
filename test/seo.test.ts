import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

import { describe, expect, it } from 'vitest'

import { hungarianRedirect, pageHead } from '../docs/.vitepress/seo.ts'

const site = 'https://example.com'

function headOf(relativePath: string, title = 'A page', frontmatter = {}) {
  const pageData = { relativePath, title, frontmatter, lastUpdated: Date.UTC(2_026, 0, 2) }
  const head = pageHead({ pageData, title, description: 'About </script>' }, site)
  const json = head.find(([tag]) => tag === 'script')![2]!
  return { head, json, graph: JSON.parse(json)['@graph'] as Record<string, unknown>[] }
}

describe('page head', () => {
  it.each([
    ['index.md', `${site}/`],
    ['guide/why.md', `${site}/guide/why`],
    ['blog/index.md', `${site}/blog/`],
    ['guide/reindex.md', `${site}/guide/reindex`],
  ])('%s has the canonical URL %s', (path, href) => {
    expect(headOf(path).head).toContainEqual(['link', { rel: 'canonical', href }])
  })

  it('names the section of a page in its breadcrumbs', () => {
    const { graph } = headOf('guide/why.md', 'Why Result?')
    expect(graph[0]).toMatchObject({ headline: 'Why Result?', dateModified: '2026-01-02T00:00:00.000Z' })
    expect(graph[1]!.itemListElement).toMatchObject([
      { position: 1, item: `${site}/` },
      { position: 2, name: 'Guide' },
      { position: 3, item: `${site}/guide/why` },
    ])
  })

  it('names the index of a section once in its breadcrumbs', () => {
    expect(headOf('blog/index.md', 'Blog').graph[1]!.itemListElement).toMatchObject([
      { position: 1, item: `${site}/` },
      { position: 2, name: 'Blog', item: `${site}/blog/` },
    ])
  })

  it.each([
    ['guide/why.md', true],
    ['privacy.md', false], // not in the sidebar, so llms.ts writes no Markdown for it
  ])('%s names a Markdown version: %s', (path, hasMarkdown) => {
    expect(headOf(path).head.some(([, attributes]) => attributes.type === 'text/markdown')).toBe(hasMarkdown)
  })

  it('names the author and the dates of a blog article', () => {
    const post = { author: 'Ada', date: '2026-03-01', updated: '2026-03-09' }
    expect(headOf('blog/a.md', 'A', { post }).graph[0]).toMatchObject({
      '@type': 'BlogPosting',
      'author': { name: 'Ada' },
      'datePublished': '2026-03-01',
      'dateModified': '2026-03-09', // not the date from git
    })
  })

  it('keeps a text from closing the script', () => {
    const { json, graph } = headOf('guide/why.md')
    expect(json).not.toContain('<')
    expect(graph[0]!.description).toBe('About </script>')
  })
})

it.each([
  ['/hu/guide/why', '/guide/why#x'],
  ['/hu//evil.example/phish', '/evil.example/phish#x'], // `//host` would leave the site
  ['/guide/hu/', undefined],
])('sends the old Hungarian address %s to %s', (pathname, expected) => {
  let target: string | undefined
  runInNewContext(hungarianRedirect, { location: { pathname, hash: '#x', replace: (to: string) => (target = to) } })
  expect(target).toBe(expected)
})

it('robots.txt names the sitemap of the deployed site', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  const [, deployed] = /^const site = '(.+)'$/m.exec(read('../docs/.vitepress/config.ts'))!
  expect(read('../docs/public/robots.txt')).toContain(`Sitemap: ${deployed}/sitemap.xml`)
})
