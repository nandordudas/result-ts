// The drops around the logo: each hangs on a spring, and one more follows the pointer. Lengths are parts of the width of
// the canvas, from its middle.

type Point = { x: number; y: number }

type Drop = Point & { homeX: number; homeY: number; speedX: number; speedY: number; radius: number }

/** Big drops around the logo, and beads further out. */
const BIG = 10
const BEADS = 4

/** Weak damping: a drop swings past its place about three times. */
const STIFFNESS = 70
const DAMPING = 5
const STEP = 1 / 120
const REACH = 0.3
const PULL = 55
const POINTER_RADIUS = 0.06

export const DROPS = BIG + BEADS + 1

export class Drops {
  #drops: Drop[]

  readonly #depth: number

  readonly #finger = { x: 0, y: 0, radius: 0 }

  #pointer: Point | undefined

  /** `depth` pulls up the drops below the logo: 1 leaves them on their circle. */
  constructor(depth = 1) {
    this.#depth = depth
    this.#drops = spill(depth)
  }

  /** Gathers the drops behind the logo and lets go. They land somewhere else every time. */
  burst(): void {
    this.#drops = spill(this.#depth)
    // To the side, too: they swirl out, one way or the other.
    const swirl = Math.random() < 0.5 ? 9 : -9
    for (const drop of this.#drops) {
      drop.speedX = -drop.homeY * swirl
      drop.speedY = drop.homeX * swirl
      drop.x = drop.homeX * 0.15
      drop.y = drop.homeY * 0.15
    }
  }

  /** Throws the drops up or down, the small ones further. */
  slosh(speed: number): void {
    for (const drop of this.#drops) drop.speedY += speed * (1.3 - drop.radius * 8)
  }

  /** Where the pointer is, or nothing once it has left. */
  point(pointer: Point | undefined): void {
    if (pointer && this.#finger.radius < 0.005) Object.assign(this.#finger, pointer)
    this.#pointer = pointer
  }

  /** Moves everything on by at least one step, and tells whether anything still moves. */
  advance(seconds: number): boolean {
    let isMoving = this.#step()
    for (let time = STEP; time < seconds; time += STEP) isMoving = this.#step()
    return isMoving
  }

  /** x, y and radius of every drop, for the shader. */
  toArray(): Float32Array {
    return new Float32Array([...this.#drops, this.#finger].flatMap(({ x, y, radius }) => [x, y, radius]))
  }

  /** The speed of every drop, in threes like the places, for the shader. The one at the pointer stays round. */
  toSpeeds(): Float32Array {
    return new Float32Array([...this.#drops.flatMap(({ speedX, speedY }) => [speedX, speedY, 0]), 0, 0, 0])
  }

  #step(): boolean {
    const forces = this.#drops.map(drop => pull(drop, this.#pointer))
    let unrest = this.#moveFinger()
    for (const [index, drop] of this.#drops.entries()) {
      const force = forces[index]!
      const pushX = (drop.homeX - drop.x) * STIFFNESS - drop.speedX * DAMPING + force.x
      const pushY = (drop.homeY - drop.y) * STIFFNESS - drop.speedY * DAMPING + force.y
      drop.speedX += pushX * STEP
      drop.speedY += pushY * STEP
      // Not past the edge of the canvas, which would cut it off.
      const edge = edgeOf(drop.radius)
      drop.x = Math.max(-edge, Math.min(edge, drop.x + drop.speedX * STEP))
      drop.y = Math.max(-edge, Math.min(edge, drop.y + drop.speedY * STEP))
      unrest = Math.max(unrest, Math.hypot(drop.speedX, drop.speedY), Math.hypot(pushX, pushY) / 10)
    }
    return unrest > 0.002
  }

  /** The drop at the pointer lags behind it, grows when the pointer comes and dries up when it leaves. */
  #moveFinger(): number {
    const finger = this.#finger
    const target = this.#pointer ?? finger
    const growth = (this.#pointer ? POINTER_RADIUS : 0) - finger.radius
    const wayX = target.x - finger.x
    const wayY = target.y - finger.y
    finger.x += wayX * 0.12
    finger.y += wayY * 0.12
    finger.radius += growth * 0.06
    return Math.max(Math.hypot(wayX, wayY), Math.abs(growth))
  }
}

function between(low: number, high: number): number {
  return low + Math.random() * (high - low)
}

/** How far from the middle a drop may be, with room to stretch. */
function edgeOf(radius: number): number {
  return 0.48 - radius * 1.2
}

/** Uneven, as spilled drops are, but all around: every drop has a part of the circle to itself. */
function spill(depth: number): Drop[] {
  const start = Math.random()
  const place = (turn: number, distance: number, radius: number): Drop => {
    const angle = (start + turn) * Math.PI * 2
    const homeX = Math.cos(angle) * distance
    const homeY = Math.sin(angle) * distance * (Math.sin(angle) > 0 ? depth : 1)
    return { x: homeX, y: homeY, homeX, homeY, speedX: 0, speedY: 0, radius }
  }
  const turns = (count: number) => Array.from({ length: count }, (_, index) => (index + between(-0.3, 0.3)) / count)
  return [
    ...turns(BIG).map(turn => place(turn, between(0.32, 0.37), between(0.042, 0.09))),
    ...turns(BEADS).map(turn => place(turn, between(0.42, 0.44), between(0.014, 0.028))),
  ]
}

/** Drops near the pointer lean towards it. */
function pull(drop: Drop, pointer: Point | undefined): Point {
  if (!pointer) return { x: 0, y: 0 }
  const x = pointer.x - drop.x
  const y = pointer.y - drop.y
  const strength = PULL * Math.max(0, 1 - Math.hypot(x, y) / REACH) ** 2
  return { x: x * strength, y: y * strength }
}
