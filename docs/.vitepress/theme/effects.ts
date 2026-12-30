// The looks that can be swapped while the site is open: in the menu of the version (EffectMenu.vue), or in the console
// with localStorage['fx:theme'] = 'wipe'. The styles are in effects.css. Only what a visitor picks is stored.
import { shallowReactive } from 'vue'

import { changeFont } from './fonts.ts'

/** Every effect with its variants, the default first. `none` and `plain` turn an effect off. */
export const effects = {
  /** The switch between light and dark (appearance.ts). */
  theme: ['ripple', 'circle', 'wipe', 'fade', 'liquid', 'none'],
  /** The change from page to page (transitions.ts). */
  page: ['blur', 'rise', 'fade', 'zoom', 'jelly', 'none'],
  /** The border of the cards on the home page and in the blog. */
  cards: ['spotlight', 'beam', 'jelly', 'plain'],
  /** What is behind the title of the home page. */
  hero: ['aurora', 'grid', 'liquid', 'plain'],
  /** Hairlines, frames, buttons and the bar at the top. */
  details: ['refined', 'bouncy', 'plain'],
  /** The font of the pages (fonts.css). */
  text: ['figtree', 'atkinson', 'literata', 'system'],
  /** The font of the code. */
  code: ['maple', 'ioskeley', 'obel'],
} as const satisfies Record<string, readonly [string, ...string[]]>

export type Effect = keyof typeof effects

/** The variants in use, for components. It has the defaults until the page asks for the stored ones. */
export const current = shallowReactive<{ [effect in Effect]?: string }>({})

/** The variant in use: the stored one if there is such a variant, or else the default. */
export function chosen(effect: Effect): string {
  const variants: readonly [string, ...string[]] = effects[effect]
  return variants.find(variant => variant === stored(effect)) ?? variants[0]
}

/** What was picked where the browser blocks the storage: it counts until the page is closed. */
const unsaved: { [effect in Effect]?: string } = {}

/** Stores a choice and applies it; a font fades in. The default is not stored: whoever has it also gets the next one. */
export function choose(effect: Effect, variant: string): void {
  try {
    if (variant === effects[effect][0]) localStorage.removeItem(`fx:${effect}`)
    else localStorage.setItem(`fx:${effect}`, variant)
  } catch {
    unsaved[effect] = variant
  }
  if (effect === 'text' || effect === 'code') void changeFont(variant, applyEffects)
  else applyEffects()
}

/** Puts every choice other than the default on <html>, as `data-fx-…`, for effects.css. */
export function applyEffects(): void {
  for (const effect of Object.keys(effects) as Effect[]) {
    const variant = chosen(effect)
    current[effect] = variant
    if (variant === effects[effect][0]) document.documentElement.removeAttribute(`data-fx-${effect}`)
    else document.documentElement.setAttribute(`data-fx-${effect}`, variant)
  }
}

/** Applies the stored choices, now and when they change. */
export function followEffects(): void {
  applyEffects()
  addEventListener('storage', applyEffects)
  // The event is only for other tabs. A choice made in the console of this one counts when the reader is back in the page.
  addEventListener('focus', applyEffects)
}

/** Tells every card where the pointer is, so that the light on their borders runs from one to the next. */
export function lightCards(): void {
  addEventListener('pointermove', ({ target, clientX, clientY, pointerType }) => {
    if (pointerType !== 'mouse' || !(target instanceof Element)) return
    const boxes = cardsAround(target).map(card => ({ card, box: card.getBoundingClientRect() }))
    for (const { card, box } of boxes) {
      card.style.setProperty('--light-x', `${clientX - box.left}px`)
      card.style.setProperty('--light-y', `${clientY - box.top}px`)
    }
  })
}

function cardsAround(target: Element): HTMLElement[] {
  const cards = target.closest('.VPFeatures, .blog')?.querySelectorAll<HTMLElement>('.VPFeature, .post-card article')
  return Array.from(cards ?? [])
}

function stored(effect: Effect): string | null | undefined {
  try {
    return localStorage.getItem(`fx:${effect}`)
  } catch {
    return unsaved[effect]
  }
}
