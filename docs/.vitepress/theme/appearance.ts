// Switches between light and dark with the View Transitions API: the new colors spread from the switch. The looks are in
// effects.css.
import type { Ref } from 'vue'
import { nextTick } from 'vue'

import { chosen } from './effects.ts'

/** The handler for VitePress's switch (`toggle-appearance`). */
export function animateAppearance(isDark: Ref<boolean>): (event: Event) => void {
  let latest: ViewTransition | undefined

  const flip = async () => {
    isDark.value = !isDark.value
    await nextTick() // the class is on <html>
  }

  return ({ currentTarget }) => {
    const effect = chosen('theme')
    if (effect === 'none' || !canAnimate()) return void flip()
    const root = document.documentElement
    if (currentTarget instanceof Element) placeCenter(root, currentTarget.getBoundingClientRect())
    // Before the browser takes its picture: with this attribute, the page is one picture, without parts that stand still.
    root.dataset.switch = effect
    const transition = document.startViewTransition(flip)
    latest = transition
    // Rejects when the next transition replaces this one, or the tab is hidden. The colors change all the same.
    transition.ready.catch(() => {})
    void transition.finished.then(() => {
      if (latest === transition) delete root.dataset.switch
    })
  }
}

function canAnimate(): boolean {
  return 'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The middle of the switch, not of the pointer: a key can press it too. */
function placeCenter({ style }: HTMLElement, { left, top, width, height }: DOMRect): void {
  const x = left + width / 2
  const y = top + height / 2
  style.setProperty('--switch-x', `${x}px`)
  style.setProperty('--switch-y', `${y}px`)
  style.setProperty('--switch-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`)
}
