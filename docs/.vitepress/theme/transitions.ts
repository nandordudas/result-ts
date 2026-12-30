// Cross-fades from page to page with the View Transitions API. The look is in custom.css (`::view-transition-*`), its
// variants in effects.css.
import type { Router } from 'vitepress'
import { nextTick } from 'vue'

import { chosen } from './effects.ts'
import { watchPokes, wobblePage } from './jelly.ts'

type Hooks = Pick<Router, 'onAfterPageLoad' | 'onAfterRouteChange'>

/**
 * Animates every page change after the first. The transition starts when the next page has loaded, not when its link is
 * clicked: from then on the browser shows a still picture, and a slow network must not freeze the page.
 */
export function animatePageChanges(router: Hooks): void {
  if (typeof document === 'undefined' || !('startViewTransition' in document)) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const isOff = () => reduced.matches || chosen('page') === 'none'
  watchPokes()
  let started = false
  let browserAnimates = false
  /** The page on the screen. */
  let current = location.pathname
  /** Tells the browser that the new page is in the document. */
  let finish: (() => void) | undefined

  // A swipe back on a phone already comes with the browser's own animation.
  addEventListener('popstate', event => (browserAnimates = event.hasUAVisualTransition), { capture: true })

  router.onAfterPageLoad = to => {
    finish?.()
    if (!started || browserAnimates || isOff()) return
    markCard(to)
    // VitePress puts the page into the document once this resolves.
    return new Promise(swap => {
      const transition = document.startViewTransition(() => {
        swap()
        return new Promise<void>(resolve => (finish = resolve))
      })
      // Rejects when the next transition replaces this one, or the tab is hidden. The page changes all the same.
      transition.ready.then(
        () => chosen('page') === 'jelly' && wobblePage(),
        () => {},
      )
    })
  }

  router.onAfterRouteChange = async to => {
    started = true
    browserAnimates = false
    await nextTick() // the page is rendered and scrolled
    markCard(current)
    current = to
    finish?.()
  }
}

/** On the blog's index, picks the card of the article that comes next or came before: it grows into the page (blog.css). */
function markCard(href: string): void {
  const { pathname } = new URL(href, location.href)
  for (const card of document.querySelectorAll('.post-card'))
    card.classList.toggle('current', card.querySelector('a')?.pathname === pathname)
}
