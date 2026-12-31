// Switches between light and dark with the View Transitions API: the new colors spread from the switch. The looks are in
// effects.css, the liquid is in liquid/wave.ts.
import type { Ref } from 'vue'
import { nextTick } from 'vue'

import { chosen } from './effects.ts'
import type { Wave } from './liquid/wave.ts'

type Spread = { x: number; y: number; reach: number }

/** The handler for VitePress's switch (`toggle-appearance`). */
export function animateAppearance(isDark: Ref<boolean>): (event: Event) => void {
  let latest: ViewTransition | undefined
  /** Loaded with the first liquid switch. The promise, so that a second one before it is there shares the canvas. */
  let loading: Promise<Wave | undefined> | undefined

  const flip = async () => {
    isDark.value = !isDark.value
    await nextTick() // the class is on <html>
  }

  const spread = (effect: string, from: Spread, liquid?: Wave) => {
    const root = document.documentElement
    // Before the browser takes its picture: with this attribute, the page is one picture, without parts that stand still.
    root.dataset.switch = effect
    placeCenter(root, from)
    const transition = document.startViewTransition(() => {
      liquid?.show()
      return flip()
    })
    latest = transition
    // Rejects when the next transition replaces this one, or the tab is hidden. The colors change all the same.
    transition.ready.then(
      () => liquid?.pour(from, from.reach),
      () => {},
    )
    void transition.finished.then(() => {
      if (latest !== transition) return
      delete root.dataset.switch
      liquid?.hide()
    })
  }

  const sharedWave = async () => {
    const wave = await (loading ??= loadWave())
    if (!wave) loading = undefined // the next switch tries again
    return wave
  }

  const pour = async (from: Spread) => {
    const wave = await sharedWave()
    wave?.hide()
    await wave?.prepare()
    spread(wave ? 'liquid' : 'ripple', from, wave)
  }

  return ({ currentTarget }) => {
    const effect = chosen('theme')
    if (effect === 'none' || !canAnimate()) return void flip()
    const from = middleOf(currentTarget)
    if (effect === 'liquid') void pour(from)
    else spread(effect, from)
  }
}

/** Nothing without WebGL or the network: another effect takes over. */
async function loadWave(): Promise<Wave | undefined> {
  try {
    return (await import('./liquid/wave.ts')).createWave()
  } catch {
    return undefined
  }
}

function canAnimate(): boolean {
  return 'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The middle of the switch, not of the pointer: a key can press it too. And the way to the farthest corner. */
function middleOf(target: EventTarget | null): Spread {
  const { left, top, width, height } = target instanceof Element ? target.getBoundingClientRect() : new DOMRect()
  const x = left + width / 2
  const y = top + height / 2
  return { x, y, reach: Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) }
}

function placeCenter({ style }: HTMLElement, { x, y, reach }: Spread): void {
  style.setProperty('--switch-x', `${x}px`)
  style.setProperty('--switch-y', `${y}px`)
  style.setProperty('--switch-r', `${reach}px`)
}
