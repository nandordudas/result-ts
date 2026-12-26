// Smoke-tests the *built* package through its own `exports` map (package self-reference),
// i.e. exactly what consumers import. Requires `pnpm build` first (`pnpm check` runs it).
import { existsSync, readFileSync } from 'node:fs'

import type * as Lib from '@nandordudas/result-ts'
import type * as Messages from '@nandordudas/result-ts/messages'
import { describe, expect, it } from 'vitest'

// Specifiers go through a variable so typechecking does not need dist/ to exist (fresh clone);
// the built files must match the source API, which these tests verify at runtime.
const load = async (specifier: string) => (await import(specifier)) as typeof Lib
const file = (path: string) => new URL(path, import.meta.url).href

const built = existsSync(new URL('../dist/result.js', import.meta.url))

describe.skipIf(!built)('dist', () => {
  it('resolves `result-ts` to the built ESM entry and works', async () => {
    const { Result, ok, err, Ok } = await load('@nandordudas/result-ts')
    expect(
      ok(2)
        .map(n => n * 21)
        .unwrap(),
    ).toBe(42)
    expect(err('e').unwrapOr(0)).toBe(0)
    expect(Result.all([ok(1), ok(2)]).unwrap().length === 2).toBeTruthy()
    expect(ok(1) instanceof Ok).toBeTruthy()
  })

  it('minified build exposes the same API', async () => {
    const min = await load(file('../dist/result.min.js'))
    const full = await load(file('../dist/result.js'))
    expect(Object.keys(min).toSorted()).toStrictEqual(Object.keys(full).toSorted())
    expect(
      min.Result.gen(function* () {
        return min.ok((yield* min.ok(20)) + 22)
      }).unwrap(),
    ).toBe(42)
  })

  it('results from the two builds recognize each other (shared brand)', async () => {
    const min = await load(file('../dist/result.min.js'))
    const full = await load(file('../dist/result.js'))
    expect(min.ok(1) instanceof full.Ok).toBeTruthy()
    expect(full.Result.is(min.err('x'))).toBeTruthy()
  })

  it('result.js is a single file; /messages holds the same default texts', async () => {
    const code = readFileSync(new URL('../dist/result.js', import.meta.url), 'utf8')
    expect(code).not.toMatch(/^import\b/m)
    const { Result, err, setMessages } = await load('@nandordudas/result-ts')
    const defaults = (await import('@nandordudas/result-ts/messages' as string)) as typeof Messages
    const thrown = () => Result.try(() => err('x').unwrap()).unwrapErr().message
    expect(thrown()).toBe(defaults.unwrap)
    setMessages({ ...defaults, unwrap: 'custom' })
    expect(thrown()).toBe('custom')
    setMessages({})
  })

  it('is browser-safe: no Node built-ins or globals in the output', () => {
    for (const file of ['../dist/result.js', '../dist/result.min.js', '../dist/messages.js']) {
      const code = readFileSync(new URL(file, import.meta.url), 'utf8')
      expect(code, file).not.toMatch(/\bnode:|\brequire\(|\bprocess\.|\bBuffer\b|__dirname/)
    }
  })

  it('keeps every top-level statement droppable: no hoisted helper calls', () => {
    // Bundlers keep any top-level call they cannot prove pure, and everything it references.
    const code = readFileSync(new URL('../dist/result.js', import.meta.url), 'utf8')
    expect(code).not.toMatch(/_to_property_key|_computedKey/)
  })
})
