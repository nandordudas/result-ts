// The looks that can be swapped while the site is open. To try one, set it in the console: localStorage['fx:theme'] = 'wipe'
// The styles are in effects.css. Nothing here writes to the storage, so a visitor always gets the defaults.
import { shallowReactive } from 'vue'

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
} as const satisfies Record<string, readonly [string, ...string[]]>

export type Effect = keyof typeof effects

/** The variants in use, for components. It has the defaults until the page asks for the stored ones. */
export const current = shallowReactive<{ [effect in Effect]?: string }>({})

/** The variant in use: the stored one if there is such a variant, or else the default. */
export function chosen(effect: Effect): string {
  const variants: readonly [string, ...string[]] = effects[effect]
  return variants.find(variant => variant === stored(effect)) ?? variants[0]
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

function stored(effect: Effect): string | null {
  try {
    return localStorage.getItem(`fx:${effect}`)
  } catch {
    return null // blocked storage
  }
}
