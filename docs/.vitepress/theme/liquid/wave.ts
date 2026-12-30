// The liquid that pours out of the switch between light and dark. It is a ring that covers the edge between the old and
// the new picture: the picture's edge (effects.css) is always under the liquid, so the liquid seems to paint the page.
// Where the browser can draw HTML into a canvas (page.ts), the liquid is clear and bends what is below it.
import { createPainter } from './gl.ts'
import { createPagePictures } from './page.ts'

const AHEAD = 8
const BEHIND = 6

/** From the outer edge of the ring to its inner one, in pixels. The edge of the picture is at 45. */
const WIDTH = 84

const SHADER = /* glsl */ `
uniform vec2 center;
uniform float radius, time, clear;
uniform sampler2D before, after;
uniform vec3 ahead[${AHEAD}], behind[${BEHIND}];

float swell(vec2 p, float t) {
  return (sin(p.x * .013 + t * 5.) + sin(p.y * .017 - t * 4.3) + sin((p.x + p.y) * .009 + t * 6.)) / 3.;
}

float shape(vec2 p) {
  float way = length(p - center);
  float calm = min(radius / 160., 1.);
  float outer = way - radius - swell(p, time) * 15. * calm;
  for (int i = 0; i < ${AHEAD}; i++)
    if (ahead[i].z > 0.) outer = join(outer, length(p - ahead[i].xy) - ahead[i].z, 60.);
  float d = max(outer, radius - ${WIDTH}. + swell(p * 1.4 + 90., -time) * 15. - way);
  for (int i = 0; i < ${BEHIND}; i++)
    if (behind[i].z > 0.) d = join(d, length(p - behind[i].xy) - behind[i].z, 50.);
  return d;
}

/** The page at a place: new inside the edge of the picture, old outside. */
vec3 page(vec2 p) {
  vec2 at = p / size;
  return mix(texture(after, at).rgb, texture(before, at).rgb, smoothstep(-14., 14., length(p - center) - radius + 45.));
}

/** The page through the liquid. The rim bends it most, and each color a little differently. */
vec3 through(vec2 p, vec2 slope, float rim) {
  vec2 bend = -slope * rim * 64. + vec2(swell(p, time), swell(p.yx, -time)) * 5.;
  return vec3(page(p + bend * .88).r, page(p + bend).g, page(p + bend * 1.12).b);
}

void main() {
  vec2 p = here();
  float d = shape(p);
  if (d > 2.) { color = vec4(0.); return; }
  // Measured over a few pixels, so that the top of a small drop is round and not a tip.
  vec2 slope = vec2(
    shape(p + vec2(5., 0.)) - shape(p - vec2(5., 0.)),
    shape(p + vec2(0., 5.)) - shape(p - vec2(0., 5.))
  ) / 10.;
  vec3 base = hue(.5 + .5 * sin(p.x * .0035 - p.y * .0045 + time * 1.2));
  float rim = 1. - clamp(-d / 34., 0., 1.);
  vec3 glass = mix(through(p, slope, rim), base, .24 + .5 * rim * rim);
  base = mix(base, glass, clear);
  float alpha = smoothstep(.75, -.75, d);
  color = vec4(min(wet(base, -d, slope, 34.), 1.) * alpha, alpha);
}`

/** Runs off without a swing, and slows down at the far corner. */
const POUR = 'cubic-bezier(0.45, 0.05, 0.3, 1)'
const DURATION = 1_150

export type Wave = {
  /** Takes the picture of the page with the old colors, where the browser can. */
  prepare: () => Promise<void>
  /** Puts the canvas into the page. Belongs into the update of the view transition: the liquid is new on the page. */
  show: () => void
  /** Pours, once the view transition is ready. */
  pour: (center: { x: number; y: number }, reach: number) => void
  hide: () => void
}

type Splash = { x: number; y: number; way: number; size: number; phase: number }

/** One canvas for every switch: a browser allows only a few with WebGL. Returns nothing where WebGL 2 is missing. */
export function createWave(): Wave | undefined {
  const canvas = document.createElement('canvas')
  canvas.className = 'liquid-wave'
  canvas.ariaHidden = 'true'
  const painter = createPainter(canvas, SHADER)
  if (!painter) return undefined
  const { gl, paint } = painter
  const pictures = createPagePictures(gl)
  let frame = 0
  let hasBefore = false
  let hasAfter = false

  /** Transparent: the last frame of an earlier switch is still in the canvas. */
  const show = () => {
    if (canvas.isConnected) return
    document.body.append(canvas)
    paint({ radius: -1_000 })
  }

  return {
    async prepare() {
      if (!pictures) return
      show()
      pictures.open()
      hasBefore = await pictures.take(0)
    },
    show() {
      show()
      hasAfter = false
      if (hasBefore) void pictures?.take(1).then(isTaken => (hasAfter = isTaken))
    },
    pour(center, reach) {
      cancelAnimationFrame(frame)
      const end = reach + WIDTH + 60
      const flow = document.documentElement.animate(
        { '--wave': ['0px', `${end}px`] },
        { duration: DURATION, easing: POUR, fill: 'both', pseudoElement: '::view-transition-group(root)' },
      )
      const splashes = Array.from({ length: AHEAD + BEHIND }, () => splash(center))
      // It gets clear as soon as the browser has the pictures.
      let clear = 0
      const draw = () => {
        // The same number as in the styles of this frame.
        const radius = progressOf(flow) * end
        clear = Math.min(1, clear + (hasAfter ? 0.12 : 0))
        paint({
          center: [center.x, center.y],
          radius,
          clear,
          time: Number(flow.currentTime) / 1_000,
          ahead: new Float32Array(splashes.slice(0, AHEAD).flatMap(drop => leap(drop, center, radius))),
          behind: new Float32Array(splashes.slice(AHEAD).flatMap(drop => dryUp(drop, radius))),
        })
        if (flow.playState === 'running') frame = requestAnimationFrame(draw)
      }
      draw()
    },
    hide() {
      cancelAnimationFrame(frame)
      canvas.remove()
      pictures?.close()
      hasBefore = false
    },
  }
}

function progressOf({ effect }: Animation): number {
  return effect?.getComputedTiming().progress ?? 1
}

/** A drop somewhere on the screen. */
function splash(center: { x: number; y: number }): Splash {
  const x = Math.random() * innerWidth
  const y = Math.random() * innerHeight
  return { x, y, way: Math.hypot(x - center.x, y - center.y), size: 9 + Math.random() * 15, phase: Math.random() }
}

/** Jumps out of the front in the direction of its place, and falls back into it. */
function leap({ x, y, way, size, phase }: Splash, center: { x: number; y: number }, radius: number): number[] {
  const jump = Math.sin((((radius / 520 + phase) % 1) + 1) * Math.PI) * -1
  const distance = radius + jump * 55 * Math.min(radius / 160, 1) - 10
  const from = Math.max(way, 1)
  return [
    center.x + ((x - center.x) / from) * distance,
    center.y + ((y - center.y) / from) * distance,
    size * Math.min(radius / 160, 1),
  ]
}

/** Stays where the ring has passed, sticks to it for a while, and shrinks. */
function dryUp({ x, y, way, size }: Splash, radius: number): number[] {
  const passed = radius - WIDTH / 2 - way
  return [x, y, passed < 0 ? 0 : size * 1.2 * Math.max(0, 1 - passed / 380)]
}
