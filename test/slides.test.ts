// docs/privacy.md promises that nothing comes from third parties without consent, and Slidev loads Google Fonts and an
// icon from a CDN by default.
import { readdirSync, readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import * as deck from '../docs/slides/wrapping.ts'

const slides = new URL('../docs/slides/', import.meta.url)
const decks = readdirSync(slides).filter(file => file.endsWith('.md'))

const read = (file: string) => readFileSync(new URL(file, slides), 'utf8').replaceAll('\r\n', '\n')

describe.each(decks)('docs/slides/%s', deck => {
  it('loads no fonts and no icon from elsewhere', () => {
    const [, frontmatter] = /^---\n([\s\S]*?)\n---\n/.exec(read(deck)) ?? []
    expect(frontmatter).toMatch(/^fonts:\n {2}provider: none$/m)
    expect(frontmatter).toMatch(/^favicon: \/\w/m)
  })

  // With three, which oxfmt makes of them, Slidev shows the source of the animation instead.
  it('fences its code animations with four backticks', () => {
    expect(read(deck)).toMatch(/^`{4}md magic-move/m)
    expect(read(deck)).not.toMatch(/^`{3}md magic-move/m)
  })

  // oxfmt puts a blank line after `---`, and Slidev then shows the settings as text: write them in a yaml block.
  it('has no settings of a slide that Slidev reads as text', () => {
    expect(read(deck)).not.toMatch(/^---\n\n\w+: /m)
  })
})

it('stops the animations for readers who prefer reduced motion', () => {
  expect(read('style.css')).toContain('@media (prefers-reduced-motion: reduce)')
})

// The comments on the slides say what the code gives for good and for broken input.
describe('the code of the wrapping deck', () => {
  const good = '{"port":8080}'
  const invalid = { type: 'InvalidJson' }
  const load = (text: string) => async () => JSON.parse(text)
  const offline = async () => Promise.reject(new TypeError('Failed to fetch'))

  it('throws or rejects before it is wrapped', async () => {
    expect(deck.raw(good)).toEqual({ port: 8_080 })
    expect(deck.broken).toThrow(SyntaxError)
    expect(deck.fallback('{oops')).toEqual({ port: 3_000 })
    await expect(deck.rawAsync(offline)).rejects.toThrow(TypeError)
  })

  it('returns a Result once it is wrapped', async () => {
    expect(deck.wrapped('{oops').unwrapErr()).toBeInstanceOf(SyntaxError)
    expect(deck.named('{oops').unwrapErr()).toEqual(invalid)
    expect((await deck.wrappedAsync(offline)).unwrapErr()).toBeInstanceOf(TypeError)
    expect((await deck.namedAsync(offline)).unwrapErr()).toEqual({ type: 'Network' })
    expect((await deck.namedAsync(load('{oops'))).unwrapErr()).toEqual(invalid)
  })

  it('gives what the comments say, for good and for broken input', () => {
    const [config, failed] = [deck.named(good), deck.named('{oops')]
    expect(deck.map(config)).toHaveProperty('value', 8_080)
    expect(deck.map(failed)).toHaveProperty('error', invalid)
    expect([deck.unwrapOr(config), deck.unwrapOr(failed)]).toEqual([8_080, 3_000])
    expect([deck.match(config), deck.match(failed)]).toEqual(['listening on 8080', 'using defaults (InvalidJson)'])
  })

  it.each([
    [good, { ok: true, value: 'http://localhost:8080' }],
    ['{oops', { ok: false, error: invalid }],
    ['{"port":0}', { ok: false, error: { type: 'BadPort' } }],
  ])('andThen and gen agree on %s', (text, expected) => {
    expect(deck.chained(text).toJSON()).toEqual(expected)
    expect(deck.generated(text).toJSON()).toEqual(expected)
  })

  it('waits for a promise in fromAsync, not in try', async () => {
    expect(deck.pitfall(load(good)).unwrap()).toBeInstanceOf(Promise)
    expect((await deck.remedy(offline)).isErr()).toBe(true)
  })
})
