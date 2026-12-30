// Makes things wobble like jelly. A page change bends the new page around the point that was clicked: an SVG filter moves
// its pixels along circular waves, and a damped swing makes the waves stand and fade. It is the page itself, not the
// picture of the view transition (Chrome does not filter that), so the reader can go on while it still swings.

const SVG = 'http://www.w3.org/2000/svg'

/** How far a pixel moves at most, in pixels (the filter halves it), and how the swing slows down. */
const FORCE = 66
const SWINGS_PER_SECOND = 3.1
const FADE = 5.2
const SECONDS = 1.1

const MARGIN = 80

/** The number of rings in the picture that steers the filter. It is twice as wide as the screen. */
const RINGS = 7

const SPRING =
  'linear(0, 0.35 6%, 0.86 13%, 1.16 20%, 1.2 25%, 1.08 34%, 0.97 42%, 0.945 48%, 0.98 57%, 1.012 66%, 1.012 72%, 0.997 84%, 1)'

type Filter = { region: SVGElement; image: SVGElement; bend: SVGElement; soften: SVGElement }

let filter: Filter | undefined

let stopLast = () => {}

/** Where the reader last clicked, or the middle of the link that a key has opened. */
const poke = { x: 0, y: 0 }

export function watchPokes(): void {
  poke.x = innerWidth / 2
  poke.y = innerHeight / 2
  const remember = ({ clientX, clientY, detail, target }: MouseEvent) => {
    const box = target instanceof Element ? target.getBoundingClientRect() : new DOMRect()
    poke.x = detail ? clientX : box.left + box.width / 2
    poke.y = detail ? clientY : box.top + box.height / 2
  }
  addEventListener('click', remember, { capture: true })
}

/** Pokes the page. */
export function wobblePage(): void {
  const page = document.querySelector<HTMLElement>('.VPContent')
  if (!page) return
  stopLast()
  filter ??= createFilter()
  const { left, top } = page.getBoundingClientRect()
  const x = poke.x - left
  const y = poke.y - top
  const side = 2 * Math.max(innerWidth, innerHeight)
  place(filter.image, { x: x - side / 2, y: y - side / 2, width: side, height: side })
  page.style.transformOrigin = `${x}px ${y}px`
  const plop = page.animate([{ scale: '0.95' }, { scale: '1' }], { duration: SECONDS * 1_000, easing: SPRING })
  const stopSwing = swing(page, filter, { x: -left, y: -top - scrollY })
  stopLast = () => {
    plop.cancel()
    stopSwing()
  }
}

/** Bends the page again in every frame, until the swing is over. */
function swing({ style }: HTMLElement, { region, bend, soften }: Filter, screen: { x: number; y: number }): () => void {
  const start = performance.now()
  let frame = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    style.filter = ''
    style.transformOrigin = ''
  }
  const step = (now: number) => {
    const seconds = Math.max(0, now - start) / 1_000
    if (seconds > SECONDS) return stop()
    const strength = swingAt(seconds)
    // Only what is on the screen, and a margin that the squeezed page pulls in: a long page would be a huge picture.
    place(region, {
      x: screen.x - MARGIN,
      y: screen.y + scrollY - MARGIN,
      width: innerWidth + 2 * MARGIN,
      height: innerHeight + 2 * MARGIN,
    })
    bend.setAttribute('scale', strength.toFixed(2))
    // The filter moves whole pixels: without a little blur, letters get rough edges.
    soften.setAttribute('stdDeviation', Math.min(0.55, Math.abs(strength) / 40).toFixed(2))
    frame = requestAnimationFrame(step)
  }
  style.filter = 'url(#jelly)'
  step(start)
  return stop
}

function place(element: SVGElement, box: Record<'x' | 'y' | 'width' | 'height', number>): void {
  for (const [name, value] of Object.entries(box)) element.setAttribute(name, String(Math.round(value)))
}

/** How far the filter bends the page, some time after the poke. */
export function swingAt(seconds: number): number {
  return FORCE * Math.exp(-FADE * seconds) * Math.sin(seconds * SWINGS_PER_SECOND * Math.PI * 2)
}

/** Squeezes a card from the side where the pointer comes in. */
export function squeezeCards(isOn: () => boolean): void {
  addEventListener('pointerover', event => {
    const card = event.pointerType === 'mouse' && enteredCard(event)
    if (!card || !isOn()) return
    const { left, top, width, height } = card.getBoundingClientRect()
    squeeze(card, (event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5)
  })
}

function enteredCard({ target, relatedTarget }: PointerEvent): Element | null {
  const card = target instanceof Element ? target.closest('.VPFeature, .post-card article') : null
  return card?.contains(relatedTarget as Node | null) ? null : card
}

/** `x` and `y` are where it is hit, from -0.5 to 0.5: hit from the side, it gets narrow and tall. */
function squeeze(card: Element, x: number, y: number): void {
  const isFromSide = Math.abs(x) > Math.abs(y)
  const [scaleX, scaleY] = isFromSide ? [0.955, 1.03] : [1.03, 0.955]
  card.animate(
    [
      { translate: '0', scale: '1', easing: 'ease-out' },
      { translate: `${x * -14}px ${y * -14}px`, scale: `${scaleX} ${scaleY}`, offset: 0.13, easing: SPRING },
      { translate: '0', scale: '1' },
    ],
    { duration: 950 },
  )
}

function createFilter(): Filter {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('class', 'jelly-filter')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `<filter id="jelly" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
    <feImage href="${drawRings()}" preserveAspectRatio="none" result="rings" />
    <feDisplacementMap in="SourceGraphic" in2="rings" xChannelSelector="R" yChannelSelector="G" scale="0" />
    <feGaussianBlur stdDeviation="0" />
  </filter>`
  document.body.append(svg)
  const [region, image, bend, soften] = svg.querySelectorAll<SVGElement>(
    'filter, feImage, feDisplacementMap, feGaussianBlur',
  )
  return { region: region!, image: image!, bend: bend!, soften: soften! }
}

/** Red and green say how far a pixel moves to the side and down: in and out along the rings, less far from the middle. */
function drawRings(): string {
  const canvas = document.createElement('canvas')
  const side = 256
  canvas.width = canvas.height = side
  const context = canvas.getContext('2d')
  if (!context) return ''
  const picture = context.createImageData(side, side)
  for (let index = 0; index < side * side; index++) {
    const x = (index % side) / side - 0.5
    const y = Math.floor(index / side) / side - 0.5
    const way = Math.hypot(x, y) || 1
    const move = Math.sin(way * RINGS * Math.PI * 2) * Math.exp(-way * 3)
    picture.data.set([127.5 + (x / way) * move * 127.5, 127.5 + (y / way) * move * 127.5, 127.5, 255], index * 4)
  }
  context.putImageData(picture, 0, 0)
  return canvas.toDataURL()
}
