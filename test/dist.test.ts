// Smoke-tests the *built* package through its own `exports` map (package self-reference),
// i.e. exactly what consumers import. Requires `pnpm build` first (`pnpm check` runs it).
import { existsSync, readFileSync } from 'node:fs'

import type * as Lib from '@nandordudas/result-ts'
import type * as Messages from '@nandordudas/result-ts/messages'
import type * as Mini from '@nandordudas/result-ts/mini'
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

  it('result.js is a single file without the English texts, which /messages turns on for every copy', async () => {
    const { defineMessages, ...english } = (await import(
      '@nandordudas/result-ts/messages' as string
    )) as typeof Messages
    const code = readFileSync(new URL('../dist/result.js', import.meta.url), 'utf8')
    expect(code).not.toMatch(/^import\b/m)
    for (const text of Object.values(english)) expect(code).not.toContain(String(text))

    const { err, setMessages } = await load('@nandordudas/result-ts')
    const min = await load(file('../dist/result.min.js'))
    expect(() => err('x').unwrap()).toThrow('result-ts:unwrap')
    setMessages(defineMessages(english))
    expect(() => err('x').unwrap()).toThrow(english.unwrap)
    expect(() => min.err('x').unwrap()).toThrow(english.unwrap)
    setMessages({})
    expect(() => min.err('x').unwrap()).toThrow('result-ts:unwrap')
  })

  it('mini.js is a single file without the classes, and its results become full ones', async () => {
    const { err } = (await import('@nandordudas/result-ts/mini' as string)) as typeof Mini
    const { Err, fromJSON } = await load('@nandordudas/result-ts')
    expect(readFileSync(new URL('../dist/mini.js', import.meta.url), 'utf8')).not.toMatch(/^import\b|\bclass\b/m)
    expect(fromJSON(err('e'))).toBeInstanceOf(Err)
  })

  it('is browser-safe: no Node built-ins or globals in the output', () => {
    for (const file of ['../dist/result.js', '../dist/result.min.js', '../dist/mini.js', '../dist/messages.js']) {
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
