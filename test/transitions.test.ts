// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest'

import { animatePageChanges } from '../docs/.vitepress/theme/transitions.ts'

let log: string[]

/** Changes the page the way VitePress's router does. */
async function change(router: Parameters<typeof animatePageChanges>[0], to: string) {
  await router.onAfterPageLoad?.(to)
  log.push(`swap ${to}`)
  await router.onAfterRouteChange?.(to)
}

/** A browser that takes its picture of the old page, runs the update, then animates. */
function startViewTransition(update: () => Promise<void>) {
  const ready = Promise.resolve().then(async () => {
    log.push('picture')
    await update()
    log.push('animate')
  })
  return { ready }
}

beforeEach(() => {
  log = []
  Object.assign(document, { startViewTransition })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

it('takes the picture before the page changes and animates after it', async () => {
  const router = {}
  animatePageChanges(router)
  await change(router, 'first')
  await change(router, 'second')
  await vi.waitFor(() => expect(log).toEqual(['swap first', 'picture', 'swap second', 'animate']))
})

it.each([
  ['the visitor prefers reduced motion', () => vi.stubGlobal('matchMedia', () => ({ matches: true }))],
  ['the browser has no view transitions', () => Reflect.deleteProperty(document, 'startViewTransition')],
])('changes the page at once when %s', async (_, arrange) => {
  arrange()
  const router = {}
  animatePageChanges(router)
  await change(router, 'first')
  await change(router, 'second')
  expect(log).toEqual(['swap first', 'swap second'])
})

it('leaves a swipe back to the browser', async () => {
  const router = {}
  animatePageChanges(router)
  await change(router, 'first')
  dispatchEvent(Object.assign(new Event('popstate'), { hasUAVisualTransition: true }))
  await change(router, 'back')
  expect(log).toEqual(['swap first', 'swap back'])
})
