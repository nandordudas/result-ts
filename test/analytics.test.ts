// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MockInstance } from 'vitest'

// Vitest runs in the repository's root; happy-dom replaces URL, so no `new URL(…, import.meta.url)` here.
const read = (path: string) => readFileSync(path, 'utf8')

/** The module as a new page load sees it. */
async function visit() {
  vi.resetModules()
  return import('../docs/.vitepress/theme/analytics.ts')
}

const last = () => globalThis.dataLayer!.at(-1)

let page: AbortController
let append: MockInstance<typeof document.head.append>
let reload: MockInstance<typeof location.reload>

beforeEach(() => {
  page = new AbortController()
  const { signal } = page
  // Ends with the test, like the listeners of a page that is left.
  const listen = document.addEventListener.bind(document)
  const listenToWindow = globalThis.addEventListener.bind(globalThis)
  vi.spyOn(document, 'addEventListener').mockImplementation((type, listener) => listen(type, listener, { signal }))
  // The real request would leave the test.
  append = vi.spyOn(document.head, 'append').mockImplementation(() => {})
  reload = vi.spyOn(location, 'reload').mockImplementation(() => {})
  vi.spyOn(globalThis, 'addEventListener').mockImplementation((type: string, listener: unknown) =>
    listenToWindow(type, listener as EventListener, { signal }),
  )
  vi.stubGlobal('dataLayer', undefined)
  localStorage.clear()
  document.body.innerHTML = ''
})

afterEach(() => page.abort())

const requested = () => append.mock.calls.length > 0

describe('consent', () => {
  it('loads and records nothing before the visitor answers', async () => {
    const { asking, startAnalytics, track } = await visit()
    startAnalytics()
    track({ event: 'tab_select', label: 'npm' })
    expect([asking.value, requested(), globalThis.dataLayer]).toEqual([true, false, undefined])
  })

  it.each([
    ['yes', true],
    ['no', false],
  ] as const)('remembers "%s" on the next visit', async (choice, loads) => {
    const first = await visit()
    first.startAnalytics()
    first.answer(choice)
    vi.stubGlobal('dataLayer', undefined)
    append.mockClear()
    const { asking, startAnalytics } = await visit()
    startAnalytics()
    expect([asking.value, requested()]).toEqual([false, loads])
  })

  it.each([
    ['yes', true],
    ['no', false], // nothing is loaded, but an earlier visit can have left cookies
  ] as const)('"no" deletes the cookies of Google after an earlier "%s"', async (before, reloads) => {
    document.cookie = '_ga_X1=1; path=/'
    localStorage.setItem('result-ts:analytics', before)
    const { answer, startAnalytics } = await visit()
    startAnalytics()
    answer('no')
    // happy-dom keeps the name of an expired cookie.
    expect([document.cookie.includes('_ga_X1=1'), reload.mock.calls.length > 0]).toEqual([false, reloads])
  })

  it('"no" in one tab stops the others', async () => {
    const { answer, startAnalytics } = await visit()
    startAnalytics()
    answer('yes')
    const say = (newValue: string) =>
      globalThis.dispatchEvent(new StorageEvent('storage', { key: 'result-ts:analytics', newValue }))
    say('yes')
    expect(reload).not.toHaveBeenCalled()
    say('no')
    expect(reload).toHaveBeenCalledOnce()
  })

  it('takes Global Privacy Control as a no', async () => {
    vi.stubGlobal('navigator', { globalPrivacyControl: true })
    localStorage.setItem('result-ts:analytics', 'yes')
    const { asking, startAnalytics } = await visit()
    startAnalytics()
    expect([asking.value, requested()]).toEqual([false, false])
  })
})

describe('events', () => {
  const block = (language: string, code: string) =>
    `<div class="language-${language}"><button class="copy"></button><span class="lang">${language}</span><pre><code>${code}</code></pre></div>`

  it.each([
    [block('sh', 'pnpm add @nandordudas/result-ts'), 'button', { event: 'install_copy', label: 'pnpm' }],
    [block('sh', 'npx skills add nandordudas/result-ts'), 'button', { event: 'install_copy', label: 'skill' }],
    [block('ts', 'ok(1)'), 'button', { event: 'code_copy', label: 'ts' }],
    ['<a href="/diagrams/gen.html">Open</a>', 'a', { event: 'full_view', label: '/diagrams/gen.html' }],
    [
      '<div class="vp-code-group"><input type="radio" id="t"><label for="t">bun</label></div>',
      'input',
      { event: 'tab_select', label: 'bun' },
    ],
  ])('%s', async (html, selector, expected) => {
    const { answer } = await visit()
    answer('yes')
    document.body.innerHTML = html
    document.addEventListener('click', event => event.preventDefault(), { once: true })
    const target = document.querySelector<HTMLElement>(selector)!
    if (selector === 'input') target.dispatchEvent(new Event('change', { bubbles: true }))
    else target.click()
    expect(last()).toMatchObject(expected)
  })

  it('counts a search once, after the typing stops', async () => {
    vi.useFakeTimers()
    const { answer } = await visit()
    answer('yes')
    document.body.innerHTML = '<input id="localsearch-input"><ul id="localsearch-list"><li role="option"></li></ul>'
    const input = document.querySelector('input')!
    const before = globalThis.dataLayer!.length
    for (const text of ['ge', 'Gen ']) {
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    vi.runAllTimers()
    vi.useRealTimers()
    expect(globalThis.dataLayer!.slice(before)).toMatchObject([
      { event: 'search', search_term: 'gen', result_count: 1 },
    ])
  })

  it('does not carry a parameter over to the next event', async () => {
    const { answer, track } = await visit()
    answer('yes')
    track({ event: 'search', search_term: 'gen', result_count: 1 })
    track({ event: 'tab_select', label: 'npm' })
    expect(last()).toHaveProperty('search_term', undefined)
  })
})

it('the Tag Manager trigger and the privacy page name the same events', () => {
  const [, trigger] = /"\^\((.+)\)\$"/.exec(read('docs/.vitepress/gtm-container.json'))!
  const listed = [...read('docs/privacy.md').matchAll(/^\| `(\w+)`/gm)].map(match => match[1])
  expect(trigger!.split('|')).toEqual(listed)
})
