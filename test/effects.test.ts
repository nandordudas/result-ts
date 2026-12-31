// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'

import { animateAppearance } from '../docs/.vitepress/theme/appearance.ts'
import {
  applyEffects,
  choose,
  chosen,
  current,
  effects,
  followEffects,
  lightCards,
} from '../docs/.vitepress/theme/effects.ts'
import { swingAt } from '../docs/.vitepress/theme/jelly.ts'
import { Drops } from '../docs/.vitepress/theme/liquid/drops.ts'
import { createWave } from '../docs/.vitepress/theme/liquid/wave.ts'

vi.mock('../docs/.vitepress/theme/liquid/wave.ts', { spy: true })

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

  it('keep what a visitor picks, but not a default', () => {
    choose('hero', 'grid')
    expect([localStorage.getItem('fx:hero'), root.getAttribute('data-fx-hero'), current.hero]).toEqual(
      Array.from({ length: 3 }).fill('grid'),
    )
    choose('hero', 'aurora')
    expect(localStorage.length).toBe(0)
    expect(root.hasAttribute('data-fx-hero')).toBe(false)
  })

  it('last until the page is closed when the browser blocks the storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked })
    choose('details', 'bouncy')
    expect(root.getAttribute('data-fx-details')).toBe('bouncy')
    choose('details', 'refined')
    expect(root.hasAttribute('data-fx-details')).toBe(false)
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
    const fonts = [...effects.text.slice(1).map(v => `text=${v}`), ...effects.code.slice(1).map(v => `code=${v}`)]
    expect(used).toEqual(expect.arrayContaining(fonts))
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

  describe('with a liquid', () => {
    const wave = { prepare: () => Promise.resolve(), show: () => {}, pour: () => {}, hide: () => {} }

    beforeEach(() => {
      localStorage.setItem('fx:theme', 'liquid')
      vi.mocked(createWave).mockReset().mockReturnValue(wave)
    })

    afterEach(() => void vi.mocked(createWave).mockReset())

    it('makes one canvas for two switches before it has loaded', async () => {
      press()
      press()
      await vi.waitFor(() => expect(starts).toHaveLength(2))
      expect(createWave).toHaveBeenCalledOnce()
    })

    it('tries again after it could not be made', async () => {
      vi.mocked(createWave).mockReturnValueOnce(undefined)
      press()
      await vi.waitFor(() => expect(root.dataset.switch).toBe('ripple'))
      press()
      await vi.waitFor(() => expect(root.dataset.switch).toBe('liquid'))
    })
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

describe('the change of a font', () => {
  let starts: { fonts: string[]; names: string[]; finish: () => void }[]
  let load: (font: string) => Promise<unknown>
  let loaded: string[]

  const names = () => Array.from(document.querySelectorAll<HTMLElement>('p'), part => part.style.viewTransitionName)

  beforeEach(() => {
    starts = []
    loaded = []
    load = () => Promise.resolve()
    // One paragraph is on the screen, one on its edge, and one below.
    document.body.innerHTML = '<div class="vp-doc"><div><p></p><p></p><p></p></div></div>'
    for (const [index, part] of document.querySelectorAll('p').entries())
      part.getBoundingClientRect = () => new DOMRect(0, (index * innerHeight) / 1.5, 100, 50)
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    Object.assign(document, {
      fonts: Object.assign([{ family: '"Figtree Variable"' }, { family: '"Literata Variable"' }], {
        load: async (font: string) => {
          await load(font)
          loaded.push(font)
        },
      }),
      startViewTransition: (update: () => void) => {
        const { promise, resolve } = Promise.withResolvers<void>()
        starts.push({ fonts: [...loaded], names: names(), finish: resolve })
        update()
        return { ready: Promise.resolve(), finished: promise }
      },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(document, 'startViewTransition')
    Reflect.deleteProperty(document, 'fonts')
  })

  it('loads the font, then moves the blocks on the screen on their own, and cleans up', async () => {
    choose('text', 'literata')
    expect(root.hasAttribute('data-fx-text')).toBe(false)
    await vi.waitFor(() => expect(root.getAttribute('data-fx-text')).toBe('literata'))
    expect(starts[0]!.fonts).toEqual(['1em', 'bold 1em', 'italic 1em'].map(style => `${style} "Literata Variable"`))
    expect(starts[0]!.names).toEqual(['font-0', 'font-1', ''])
    expect(root.dataset.fontChange).toBe('')
    starts[0]!.finish()
    await vi.waitFor(() => expect(root.dataset.fontChange).toBeUndefined())
    expect(names()).toEqual(['', '', ''])
  })

  it('leaves the second of two quick changes alone when the first one ends', async () => {
    choose('text', 'literata')
    choose('text', 'figtree')
    await vi.waitFor(() => expect(starts).toHaveLength(2))
    expect(root.hasAttribute('data-fx-text')).toBe(false)
    starts[0]!.finish()
    await nextTick()
    await nextTick()
    expect(root.dataset.fontChange).toBe('')
    expect(names()).toEqual(['font-0', 'font-1', ''])
    starts[1]!.finish()
    await vi.waitFor(() => expect(names()).toEqual(['', '', '']))
  })

  it.each([
    ['does not wait for a slow network for more than a second', () => new Promise(() => {})],
    ['takes the next font of the list without the network', () => Promise.reject(new Error('offline'))],
  ])('%s', async (_, answer) => {
    vi.useFakeTimers()
    load = answer
    choose('text', 'literata')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(root.getAttribute('data-fx-text')).toBe('literata')
    expect(starts[0]!.fonts).toEqual([])
  })

  it.each([
    ['the visitor prefers reduced motion', () => vi.stubGlobal('matchMedia', () => ({ matches: true }))],
    ['the browser has no view transitions', () => Reflect.deleteProperty(document, 'startViewTransition')],
  ])('happens at once when %s', (_, arrange) => {
    arrange()
    choose('text', 'literata')
    expect(root.getAttribute('data-fx-text')).toBe('literata')
    expect(starts).toEqual([])
    expect(names()).toEqual(['', '', ''])
  })
})

// What moves by itself may not go on for more than five seconds (WCAG 2.2.2).
describe('the moving parts come to rest', () => {
  /** How many seconds it takes, in steps of a frame. */
  function secondsToRest(drops: Drops): number {
    let frames = 1
    while (drops.advance(1 / 60) && frames < 600) frames++
    return frames / 60
  }

  it('in their places after the page has scrolled', () => {
    const drops = new Drops()
    const places = drops.toArray()
    drops.slosh(2)
    expect(drops.advance(1 / 60)).toBe(true)
    expect(drops.toArray()).not.toEqual(places)
    expect(secondsToRest(drops)).toBeLessThan(5)
    for (const [index, value] of drops.toArray().entries()) expect(value).toBeCloseTo(places[index]!, 2)
  })

  // The places are random, so many of them.
  it('in other places after every burst, and never leave the canvas', () => {
    const drops = new Drops()
    for (let round = 0; round < 40; round++) {
      const places = drops.toArray()
      drops.burst()
      let frames = 0
      // One `expect` per burst: one for every drop of every picture takes seconds.
      let farthest = 0
      while (drops.advance(1 / 60)) {
        frames++
        const values = drops.toArray()
        for (let i = 0; i < values.length; i += 3)
          farthest = Math.max(farthest, Math.max(Math.abs(values[i]!), Math.abs(values[i + 1]!)) + values[i + 2]!)
      }
      expect(farthest).toBeGreaterThan(0)
      expect(farthest).toBeLessThan(0.5)
      expect(frames / 60).toBeLessThan(5)
      expect(drops.toArray()).not.toEqual(places)
    }
  })

  it('while the pointer stands still among the drops, and after it has left', () => {
    const drops = new Drops()
    drops.point({ x: 0.3, y: 0.1 })
    expect(secondsToRest(drops)).toBeLessThan(5)
    drops.point(undefined)
    expect(secondsToRest(drops)).toBeLessThan(5)
  })

  it('after the page was poked', () => {
    expect(swingAt(0)).toBe(0)
    expect(Math.abs(swingAt(0.08))).toBeGreaterThan(20)
    expect(Math.abs(swingAt(1.1))).toBeLessThan(0.5)
  })
})
