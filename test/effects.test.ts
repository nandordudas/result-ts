// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'

import { animateAppearance } from '../docs/.vitepress/theme/appearance.ts'
import { applyEffects, chosen, effects, followEffects, lightCards } from '../docs/.vitepress/theme/effects.ts'
import { swingAt } from '../docs/.vitepress/theme/jelly.ts'

const root = document.documentElement

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = ''
  for (const name of root.getAttributeNames()) root.removeAttribute(name)
})

afterEach(() => vi.unstubAllGlobals())

describe('the stored choices', () => {
  it('are the defaults, without an attribute, when nothing or an unknown variant is stored', () => {
    localStorage.setItem('fx:cards', 'sparkles')
    applyEffects()
    expect(chosen('cards')).toBe('spotlight')
    expect(root.getAttributeNames()).toEqual([])
  })

  it('are the defaults when the browser blocks the storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(chosen('theme')).toBe('ripple')
  })

  it.each(['storage', 'focus'])('count without a reload, after a %s event', event => {
    followEffects()
    localStorage.setItem('fx:cards', 'beam')
    dispatchEvent(new Event(event))
    expect(root.getAttribute('data-fx-cards')).toBe('beam')
    localStorage.removeItem('fx:cards')
    dispatchEvent(new Event(event))
    expect(root.hasAttribute('data-fx-cards')).toBe(false)
  })

  // A misspelled selector changes nothing, without a word.
  it('has only selectors for variants that exist', () => {
    const css = readFileSync(join(import.meta.dirname, '../docs/.vitepress/theme/effects.css'), 'utf8')
    const known = Object.entries(effects).flatMap(([effect, variants]) => variants.map(name => `${effect}=${name}`))
    const used = [...css.matchAll(/\[data-(?:fx-(\w+)|switch)='(\w+)'\]/g)].map(
      ([, name = 'theme', v]) => `${name}=${v}`,
    )
    expect(used.length).toBeGreaterThan(0)
    expect(used.filter(variant => !known.includes(variant))).toEqual([])
  })
})

it('puts the light of the pointer on every card, relative to the card', () => {
  document.body.innerHTML = '<div class="VPFeatures"><i class="VPFeature"></i><i class="VPFeature"></i></div>'
  const cards = [...document.querySelectorAll<HTMLElement>('.VPFeature')]
  cards.forEach((card, index) => (card.getBoundingClientRect = () => new DOMRect(index * 100, 10, 90, 90)))
  lightCards()
  cards[0]!.dispatchEvent(
    new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: 40, clientY: 30 }),
  )
  expect(cards.map(({ style }) => [style.getPropertyValue('--light-x'), style.getPropertyValue('--light-y')])).toEqual([
    ['40px', '20px'],
    ['-60px', '20px'],
  ])
})

describe('the switch between light and dark', () => {
  const isDark = ref(false)
  let starts: { finish: () => void }[]
  let animate: (event: Event) => void

  /** Presses a switch whose middle is at 50, 20. */
  function press() {
    const button = document.createElement('button')
    button.getBoundingClientRect = () => new DOMRect(40, 10, 20, 20)
    button.addEventListener('click', animate)
    button.click()
  }

  beforeEach(() => {
    starts = []
    isDark.value = false
    animate = animateAppearance(isDark)
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    Object.assign(document, {
      startViewTransition: (update: () => Promise<void>) => {
        const { promise, resolve } = Promise.withResolvers<void>()
        starts.push({ finish: resolve })
        return { ready: update(), finished: promise }
      },
    })
  })

  it('spreads the chosen effect from the middle of the switch and cleans up', async () => {
    localStorage.setItem('fx:theme', 'wipe')
    press()
    expect(isDark.value).toBe(true)
    expect(root.dataset.switch).toBe('wipe')
    expect(root.style.getPropertyValue('--switch-x')).toBe('50px')
    expect(root.style.getPropertyValue('--switch-y')).toBe('20px')
    starts[0]!.finish()
    await vi.waitFor(() => expect(root.dataset.switch).toBeUndefined())
  })

  // happy-dom has no WebGL, like some browsers.
  it('takes another effect when the liquid cannot be drawn', async () => {
    localStorage.setItem('fx:theme', 'liquid')
    press()
    await vi.waitFor(() => expect(root.dataset.switch).toBe('ripple'))
    expect(isDark.value).toBe(true)
  })

  it('leaves the second of two quick switches alone when the first one ends', async () => {
    press()
    press()
    expect(isDark.value).toBe(false)
    starts[0]!.finish()
    await nextTick()
    await nextTick()
    expect(root.dataset.switch).toBe('ripple')
  })

  it.each([
    ['the effect is off', () => localStorage.setItem('fx:theme', 'none')],
    ['the visitor prefers reduced motion', () => vi.stubGlobal('matchMedia', () => ({ matches: true }))],
    ['the browser has no view transitions', () => Reflect.deleteProperty(document, 'startViewTransition')],
  ])('changes the colors at once when %s', (_, arrange) => {
    arrange()
    press()
    expect(isDark.value).toBe(true)
    expect(starts).toEqual([])
    expect(root.dataset.switch).toBeUndefined()
  })
})

// What moves by itself may not go on for more than five seconds (WCAG 2.2.2).
describe('the moving parts come to rest', () => {
  it('after the page was poked', () => {
    expect(swingAt(0)).toBe(0)
    expect(Math.abs(swingAt(0.08))).toBeGreaterThan(20)
    expect(Math.abs(swingAt(1.1))).toBeLessThan(0.5)
  })
})
