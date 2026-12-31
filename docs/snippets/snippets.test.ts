// Every docs snippet must run, not only typecheck: importing a module executes it.
import { readdirSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

const files = readdirSync(new URL('.', import.meta.url))
  .filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .map(f => f.slice(0, -'.ts'.length))

describe('docs snippets', () => {
  it.each(files)('runs %s', async file => {
    await expect(import(/* @vite-ignore */ `./${file}.ts`)).resolves.toBeDefined()
  })

  it('getting-started: a URL gives its port or the error that stopped it', async () => {
    const { describePort } = await import('./getting-started.ts')
    expect(['http://localhost:8080', 'http://localhost', 'http://localhost:80', 'nope'].map(describePort)).toEqual([
      'port 8080',
      'no port, or the default one',
      'no port, or the default one',
      'not a URL: nope',
    ])
  })

  it('resources: the deferred callback runs before gen returns the Err', async () => {
    const { exported, log } = await import('./resources.ts')
    expect(exported.unwrapErr()).toEqual({ type: 'DiskFull' })
    const created = log.indexOf('create temp file')
    expect(log.slice(created, created + 2)).toEqual(['create temp file', 'delete temp file'])
  })

  it('generators: a bound body reads `this`', async () => {
    const { planOfAda } = await import('./generators.ts')
    expect(planOfAda.unwrap()).toBe('pro')
  })

  it('interop: a wrapped field reads `this` and returns the failure', async () => {
    const { saved } = await import('./interop.ts')
    expect(saved.unwrapErr()).toEqual({ type: 'DiskFull' })
  })

  it('interop: fromAsync leaves the promise of an async mapper in the Err, mapErr waits for it', async () => {
    const { held, settled } = await import('./interop.ts')
    expect(held.unwrapErr()).toBeInstanceOf(Promise)
    expect(settled.unwrapErr()).toEqual({ type: 'Network' })
  })

  it('everyday: a port that is no number and settings of another shape are caught', async () => {
    const { isTheme, readSaved, toPort } = await import('./everyday.ts')
    expect(toPort('abc').unwrapErr()).toEqual({ type: 'InvalidEnv', name: 'PORT', raw: 'abc' })
    const read = (text: string | null) => readSaved(text, isTheme, { dark: false })
    expect([null, 'null', '{"dark":1}', '{"dark":tru', '{"dark":true}'].map(text => read(text).dark)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ])
  })

  it.each(['0', '65536', '400000'])('everyday: %s is no port', async raw => {
    const { toPort } = await import('./everyday.ts')
    expect(toPort(raw).isErr()).toBe(true)
  })

  it.each(['nonsense', '1', '2026-02-30', '2025-02-29'])('everyday: %s is no date', async text => {
    const { parseDate } = await import('./everyday.ts')
    expect(parseDate(text).unwrapErr()).toEqual({ type: 'InvalidDate', text })
  })

  it('collections: parallel steps keep their positions', async () => {
    const { member } = await import('./collections.ts')
    expect(member.unwrap()).toBe('Ada (Core)')
  })

  it('messages: every step shows the text its comment promises', async () => {
    const { text, ...messages } = await import('./messages.ts')
    const { default: hungarian } = await import('./messages.hu.ts')
    expect(text).toBe('You must be at least 16')
    expect(messages).toStrictEqual({
      key: 'result-ts:unwrap',
      withEnglish: 'Called unwrap on Err',
      withOwn: 'Unexpected failure',
      withExtended: 'Called unwrap on Err, see the runbook',
      withHungarian: hungarian.unwrap,
      translated: 'result-ts:unwrap',
    })
  })

  it('mini: the plain results are what the comments promise', async () => {
    const { answer, copy, doubled, range, readPort, shown, withMethods } = await import('./mini.ts')
    expect(shown).toBe('http://localhost:8080')
    expect(readPort('{')).toEqual({ ok: false, error: { type: 'NotJson' } })
    expect(range).toEqual({ ok: false, error: { type: 'NotAPort', value: 'http' } })
    expect(withMethods.unwrapErr()).toBe('NotAPort')
    expect(doubled).toEqual({ ok: true, value: 42 })
    expect(copy).toEqual(range)
    expect(answer).toBe(-1)
  })
})
