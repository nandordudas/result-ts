<!-- Drops of Ok and Err around the logo, which turns into frosted glass. They land elsewhere on every visit. They stick to the pointer, slosh when the page scrolls, burst at a click
     on the logo, and come to rest. -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { Drops, DROPS } from './drops.ts'
import type { Painter } from './gl.ts'
import { createPainter } from './gl.ts'

const SHADER = /* glsl */ `
uniform vec3 drops[${DROPS}], speeds[${DROPS}];

/** A drop, drawn out along its way while it is fast. */
float drop(vec2 p, vec3 place, vec2 speed) {
  vec2 q = p - (place.xy + .5) * size.x;
  float fast = length(speed);
  if (fast > .01) {
    float stretch = 1. + min(fast * .22, .45);
    vec2 along = speed / fast * dot(q, speed / fast);
    q = along / stretch + (q - along) * sqrt(stretch);
  }
  return length(q) - place.z * size.x;
}

float shape(vec2 p) {
  float d = 1e3;
  for (int i = 0; i < ${DROPS}; i++) {
    if (drops[i].z < .004) continue;
    // A bead has a short neck, or it would melt into the big drop next to it.
    d = join(d, drop(p, drops[i], speeds[i].xy), .11 * size.x * smoothstep(0., .05, drops[i].z));
  }
  return d;
}

void main() {
  vec2 p = here();
  float d = shape(p);
  // Measured over a few pixels, so that the top of a small drop is round and not a tip.
  vec2 slope = vec2(
    shape(p + vec2(5., 0.)) - shape(p - vec2(5., 0.)),
    shape(p + vec2(0., 5.)) - shape(p - vec2(0., 5.))
  ) / 10.;
  vec3 base = hue(clamp((p.x + (p.y - size.y * .5) * .25) / size.x, 0., 1.));
  // Light that falls through a drop gathers at its lower edge, and a thin film shimmers at the rim.
  float rim = exp(d / (.018 * size.x));
  vec3 film = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + d / (.03 * size.x) + p.x / size.x));
  vec3 body = wet(base, -d, slope, .055 * size.x);
  body += base * rim * max(slope.y, 0.) * .45 + (film - .5) * rim * .16;
  float inside = smoothstep(.75, -.75, d);
  vec2 border = min(p, size - p) / (size * .12);
  float glow = exp(-max(d, 0.) / (.06 * size.x)) * .3 * clamp(min(border.x, border.y), 0., 1.);
  float alpha = mix(glow, .94, inside);
  color = vec4(min(mix(base, body, inside), 1.) * alpha, alpha);
}`

const canvas = useTemplateRef('canvas')
// On a narrow screen the name is right below the logo: the lower drops keep out of its way.
const drops = new Drops(matchMedia('(width < 60rem)').matches ? 0.55 : 1)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let painter: Painter | undefined
let frame = 0
let last = 0
let lastScroll = 0

function animate(now: number): void {
  // At most a few steps after a pause, or everything would jump.
  const isMoving = drops.advance(Math.min((now - last) / 1000, 0.05))
  last = now
  still()
  frame = isMoving ? requestAnimationFrame(animate) : 0
}

/** Starts the picture again. It stops by itself once the drops are at rest. */
function wake(): void {
  if (frame || reduced.matches) return
  last = performance.now()
  frame = requestAnimationFrame(animate)
}

function followPointer({ clientX, clientY, pointerType }: PointerEvent): void {
  if (!canvas.value || pointerType !== 'mouse') return
  const { left, top, width } = canvas.value.getBoundingClientRect()
  const x = (clientX - left) / width - 0.5
  const y = (clientY - top) / width - 0.5
  drops.point(Math.hypot(x, y) < 0.48 ? { x, y } : undefined)
  wake()
}

function burstFromLogo({ target }: MouseEvent): void {
  if (reduced.matches || !(target instanceof Element) || !target.closest('.hero-logo')) return
  drops.burst()
  wake()
}

/** The drops lag behind the page. */
function sloshWithPage(): void {
  const way = scrollY - lastScroll
  lastScroll = scrollY
  if (reduced.matches || scrollY > innerHeight) return
  drops.slosh(Math.max(-0.35, Math.min(0.35, way / 90)))
  wake()
}

function still(): void {
  painter?.paint({ drops: drops.toArray(), speeds: drops.toSpeeds() })
}

onMounted(() => {
  if (!canvas.value) return
  painter = createPainter(canvas.value, SHADER)
  if (!reduced.matches) drops.burst()
  lastScroll = scrollY
  still()
  wake()
  addEventListener('pointermove', followPointer)
  addEventListener('click', burstFromLogo)
  addEventListener('scroll', sloshWithPage, { passive: true })
  addEventListener('resize', still)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  removeEventListener('pointermove', followPointer)
  removeEventListener('click', burstFromLogo)
  removeEventListener('scroll', sloshWithPage)
  removeEventListener('resize', still)
})
</script>

<template>
  <canvas ref="canvas" class="hero-liquid" aria-hidden="true" />
  <div class="hero-glass" />
</template>

<style scoped>
.hero-liquid {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(36rem, 100vw);
  aspect-ratio: 1;
  max-width: none;
  translate: -50% -50%;
  pointer-events: none;
}

/* Right behind the tile of the logo (HeroLogo.vue), in the sizes that VitePress gives it. */
.hero-glass {
  --logo: 12rem;
  position: absolute;
  top: 50%;
  left: 50%;
  width: calc(var(--logo) * 0.928);
  aspect-ratio: 1;
  border-radius: calc(var(--logo) * 0.203);
  translate: -50% -50%;
  backdrop-filter: blur(14px) saturate(1.5);
}

@media (width >= 40rem) {
  .hero-glass {
    --logo: 16rem;
  }
}

@media (width >= 60rem) {
  .hero-glass {
    --logo: 20rem;
  }
}
</style>
