// Cross-fades from page to page with the View Transitions API. The look is in custom.css (`::view-transition-*`).
import type { Router } from 'vitepress'
import { nextTick } from 'vue'

type Hooks = Pick<Router, 'onAfterPageLoad' | 'onAfterRouteChange'>

/**
 * Animates every page change after the first. The transition starts when the next page has loaded, not when its link is
 * clicked: from then on the browser shows a still picture, and a slow network must not freeze the page.
 */
export function animatePageChanges(router: Hooks): void {
  if (typeof document === 'undefined' || !('startViewTransition' in document)) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let started = false
  let browserAnimates = false
  /** Tells the browser that the new page is in the document. */
  let finish: (() => void) | undefined

  // A swipe back on a phone already comes with the browser's own animation.
  addEventListener('popstate', event => (browserAnimates = event.hasUAVisualTransition), { capture: true })

  router.onAfterPageLoad = () => {
    finish?.()
    if (!started || browserAnimates || reduced.matches) return
    // VitePress puts the page into the document once this resolves.
    return new Promise(swap => {
      const transition = document.startViewTransition(() => {
        swap()
        return new Promise<void>(resolve => (finish = resolve))
      })
      // Rejects when the next transition replaces this one, or the tab is hidden. The page changes all the same.
      transition.ready.catch(() => {})
    })
  }

  router.onAfterRouteChange = async () => {
    started = true
    browserAnimates = false
    await nextTick() // the page is rendered and scrolled
    finish?.()
  }
}
