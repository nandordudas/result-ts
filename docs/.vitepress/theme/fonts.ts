// Fades from one font to the next with the View Transitions API. Two families have no shapes in between, so the page before
// and the page after are two pictures. The look is in effects.css (`data-font-change`).

/** What moves on its own while the page fades: lines break elsewhere in another font, and the blocks below them move. */
const parts = '.vp-doc > div > *, .VPHero .main > *, .VPFeature, .post-card, .VPLocalNav, .consent'

/** For how long a slow network may hold up a choice. After that the text changes first and the font follows. */
const patience = 1_000

let latest: ViewTransition | undefined
/** The parts that have a name now. Two with the same name would stop the transition. */
let named: HTMLElement[] = []

/** Calls `apply`, which sets the font, and animates from the old one. `variant` is the first word of the font's name. */
export async function changeFont(variant: string, apply: () => void): Promise<void> {
  if (!canAnimate()) return apply()
  // First the font, then the pictures: while the browser takes them, the page stands still.
  await Promise.race([loadFont(variant), new Promise(resolve => setTimeout(resolve, patience))])
  const root = document.documentElement
  unnameParts()
  nameParts()
  root.dataset.fontChange = ''
  const transition = document.startViewTransition(apply)
  latest = transition
  // Rejects when the next transition replaces this one, or the tab is hidden. The font changes all the same.
  transition.ready.catch(() => {})
  await transition.finished
  if (latest !== transition) return
  unnameParts()
  delete root.dataset.fontChange
}

function canAnimate(): boolean {
  return 'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The page has every font in its styles, but the browser loads one only when a text needs it. */
async function loadFont(variant: string): Promise<void> {
  const face = [...document.fonts].find(({ family }) => family.replace(/^["']/, '').toLowerCase().startsWith(variant))
  if (!face) return
  const styles = ['1em', 'bold 1em', 'italic 1em']
  // Without the network, the text gets the next font of the list.
  await Promise.allSettled(
    styles.map(style => document.fonts.load(`${style} "${face.family.replaceAll(/["']/g, '')}"`)),
  )
}

/** Only what is on the screen: every name costs the browser two pictures. */
function nameParts(): void {
  named = [...document.querySelectorAll<HTMLElement>(parts)].filter(isOnScreen)
  for (const [index, part] of named.entries()) part.style.viewTransitionName = `font-${index}`
}

function unnameParts(): void {
  for (const part of named) part.style.viewTransitionName = ''
  named = []
}

function isOnScreen(part: HTMLElement): boolean {
  const { top, bottom, height } = part.getBoundingClientRect()
  return height > 0 && bottom > 0 && top < innerHeight
}
