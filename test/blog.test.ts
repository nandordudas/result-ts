// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { atomFeed, blogData, readPosts, sitePosts } from '../docs/.vitepress/blog.ts'

const docs = fileURLToPath(new URL('../docs', import.meta.url))
const now = new Date('2026-03-10T12:00:00Z')

const article = (lines: string) => `---
description: 'It''s about <T> & more'
author: Ada
cover: /blog/x.svg
${lines}
---

# How <T> works

Some words.
`

let dir: string
const write = (name: string, source: string) => writeFileSync(join(dir, 'blog', name), source)

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'blog-'))
  mkdirSync(join(dir, 'blog'))
  write('index.md', '# Blog\n')
  write('old.md', article("date: '2026-03-01'\nupdated: '2026-03-09'\nrecipe: http"))
  write('today.md', article("date: '2026-03-10'"))
  write('later.md', article("date: '2026-03-11'"))
})

afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(dir, { recursive: true })
})

describe('articles', () => {
  it('come newest first and are scheduled until their day', () => {
    expect(readPosts(dir, now)).toMatchObject([
      { link: '/blog/later', scheduled: true },
      { link: '/blog/today', scheduled: false, updated: '2026-03-10' },
      { link: '/blog/old', title: 'How <T> works', description: "It's about <T> & more", minutes: 1 },
    ])
  })

  it.each([
    ['production', false],
    ['development', true],
  ])('in %s, scheduled ones are listed: %s', (env, listed) => {
    vi.stubEnv('NODE_ENV', env)
    write('later.md', article("date: '9999-01-01'"))
    expect(sitePosts(dir).some(post => post.scheduled)).toBe(listed)
  })

  it.each([
    ['', 'blog: bad.md has no date'],
    ['date: 1 March', 'blog: bad.md has a date that is not YYYY-MM-DD: 1 March'],
  ])('with the date line "%s" stop the build', (line, message) => {
    write('bad.md', article(line))
    expect(() => readPosts(dir, now)).toThrow(new Error(message))
  })

  it('and the recipes they explain know each other', () => {
    const posts = readPosts(dir, now)
    expect(blogData('blog/old.md', posts)).toMatchObject({ post: { link: '/blog/old' } })
    expect(blogData('recipes/http.md', posts)).toEqual({ story: { title: 'How <T> works', link: '/blog/old' } })
    expect(blogData('recipes/vue.md', posts)).toEqual({})
  })
})

it('the feed has the published articles, with both dates and escaped texts', () => {
  const feed = atomFeed(readPosts(dir, now), { title: 'Blog', url: 'https://example.com' })
  expect([...feed.matchAll(/<id>(.+)<\/id>/g)].map(match => match[1])).toEqual([
    'https://example.com/blog/',
    'https://example.com/blog/today',
    'https://example.com/blog/old',
  ])
  expect(feed).toContain('<title>How &lt;T&gt; works</title>')
  expect(feed).toContain('<published>2026-03-01T00:00:00Z</published>\n    <updated>2026-03-09T00:00:00Z</updated>')
  expect(feed).toContain("<summary>It's about &lt;T&gt; &amp; more</summary>")
})

it.each(readPosts(docs))('$link names a cover and a recipe that exist', ({ cover, recipe }) => {
  expect(existsSync(join(docs, 'public', cover))).toBe(true)
  expect(recipe === undefined || existsSync(join(docs, 'recipes', `${recipe}.md`))).toBe(true)
})
