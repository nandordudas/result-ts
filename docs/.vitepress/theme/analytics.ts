// What visitors do on the site, for Google Tag Manager. Nothing is loaded or recorded before a visitor agrees.
// The container that receives the events: docs/.vitepress/gtm-container.json.
import { ref } from 'vue'

const CONTAINER = 'GTM-WN2WM6J2'
const CHOICE = 'result-ts:analytics'
const SEARCH_PAUSE = 1_000

/** Every event with its parameters. A new one also goes into the container's trigger and onto the privacy page. */
export interface Events {
  /** An install command was copied; `label` is the package manager, or `skill`. */
  install_copy: { label: string }
  /** Another code block was copied; `label` is its language. */
  code_copy: { label: string }
  /** A tab of a code group was opened. */
  tab_select: { label: string }
  /** A diagram or the slides were opened in full; `label` is the path. */
  full_view: { label: string }
  /** The site search was used; `result_count` 0 shows what the docs lack. */
  search: { search_term: string; result_count: number }
  /** A page that does not exist was opened. */
  page_missing: { label: string }
}

/** An event as Tag Manager takes it: its name and its parameters. */
type Tracked = { [K in keyof Events]: { event: K } & Events[K] }[keyof Events]

declare global {
  // eslint-disable-next-line vars-on-top, no-var
  var dataLayer: object[] | undefined
}

/** Whether the banner is open. The privacy page opens it again. */
export const asking = ref(false)

/** Records an event, or does nothing without consent. */
export function track(event: Tracked): void {
  // Tag Manager remembers every parameter: the empty ones keep an earlier event's values out of this one.
  globalThis.dataLayer?.push({ label: undefined, search_term: undefined, result_count: undefined, ...event })
}

/** Acts on the visitor's earlier choice, or asks. Global Privacy Control counts as a no. */
export function startAnalytics(): void {
  if ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl) return
  addEventListener('storage', onOtherTab)
  const choice = readChoice()
  if (choice === 'yes') load()
  asking.value = choice === null
}

/** Stores the answer of the banner. */
export function answer(choice: 'yes' | 'no'): void {
  asking.value = false
  try {
    localStorage.setItem(CHOICE, choice)
  } catch {} // blocked storage: the banner comes back on the next visit
  if (choice === 'yes') load()
  else withdraw()
}

/** A "no" in another tab counts here too. The event does not fire in the tab that stored the answer. */
function onOtherTab({ key, newValue }: StorageEvent): void {
  if (key === CHOICE && newValue === 'no') withdraw()
}

function readChoice(): string | null {
  try {
    return localStorage.getItem(CHOICE)
  } catch {
    return null
  }
}

function load(): void {
  if (globalThis.dataLayer) return
  globalThis.dataLayer = [{ 'gtm.start': Date.now(), 'event': 'gtm.js' }]
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtm.js?id=${CONTAINER}`
  document.head.append(script)
  document.addEventListener('click', onClick)
  document.addEventListener('change', onChange)
  document.addEventListener('input', onInput)
}

/** Deletes Google's cookies, also those of an earlier visit. A loaded script stays, so the page starts again without it. */
function withdraw(): void {
  for (const [name] of document.cookie.matchAll(/\b_ga[^=;]*/g))
    for (const domain of ['', `; domain=${location.hostname}`]) document.cookie = `${name}=; Max-Age=0; path=/${domain}`

  if (globalThis.dataLayer) location.reload()
}

function onClick({ target }: Event): void {
  if (!(target instanceof Element)) return
  const copy = target.closest('button.copy')
  if (copy) return track(copied(copy.parentElement!))
  const link = target.closest<HTMLAnchorElement>('a[href]')
  if (link && /^\/(?:diagrams|slides)\//.test(link.pathname)) track({ event: 'full_view', label: link.pathname })
}

/** The event for copying a code block: `<span class="lang">ts</span><pre>…</pre>`. */
function copied(block: Element): Tracked {
  const textOf = (selector: string) => block.querySelector(selector)?.textContent ?? ''
  const tool = installer(textOf('pre'))
  if (tool) return { event: 'install_copy', label: tool }
  return { event: 'code_copy', label: textOf('.lang') }
}

/** What an install command installs with: `pnpm`, or `skill` for the agent skill. */
function installer(code: string): string | undefined {
  if (code.includes('npx skills add')) return 'skill'
  return /\b(pnpm|npm|yarn|bun) (?:add|install) @nandordudas\/result-ts/.exec(code)?.[1]
}

/** The tabs of a code group are radio buttons, each followed by its label. */
function onChange({ target }: Event): void {
  if (!(target instanceof Element) || !target.matches('.vp-code-group input')) return
  track({ event: 'tab_select', label: target.nextElementSibling?.textContent ?? '' })
}

let pause: ReturnType<typeof setTimeout> | undefined

/** Waits until the visitor stops typing, so one search is one event. */
function onInput({ target }: Event): void {
  if (!(target instanceof HTMLInputElement) || target.id !== 'localsearch-input') return
  clearTimeout(pause)
  pause = setTimeout(() => {
    const term = target.value.trim().toLowerCase().slice(0, 100)
    const results = document.querySelectorAll('#localsearch-list [role="option"]').length
    if (term.length > 1) track({ event: 'search', search_term: term, result_count: results })
  }, SEARCH_PAUSE)
}
