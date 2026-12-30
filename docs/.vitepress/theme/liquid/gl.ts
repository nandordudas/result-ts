// The little WebGL that the liquid effects need: one shader that fills a canvas, and what makes a shape look wet.

type Value = number | readonly number[] | Float32Array

export type Painter = { gl: WebGL2RenderingContext; paint: (values: Record<string, Value>) => void }

/** Lengths are CSS pixels, from the top left corner. */
const PRELUDE = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 size;
uniform float density;
out vec4 color;

vec2 here() { return vec2(gl_FragCoord.x, size.y * density - gl_FragCoord.y) / density; }

/** The colors of the logo: Ok, on the way, Err. */
vec3 hue(float t) {
  vec3 ok = vec3(.063, .725, .506), way = vec3(.055, .647, .914), err = vec3(.957, .247, .369);
  return t < .5 ? mix(ok, way, smoothstep(.05, .5, t)) : mix(way, err, smoothstep(.5, .95, t));
}

/** Joins two shapes with a neck, like two drops that touch. */
float join(float a, float b, float neck) {
  float h = max(neck - abs(a - b), 0.) / neck;
  return min(a, b) - h * h * neck * .25;
}

/** A round, wet edge: \`depth\` is the distance to the edge, \`slope\` points out of the shape. */
vec3 wet(vec3 base, float depth, vec2 slope, float bevel) {
  float rise = clamp(depth / bevel, 0., 1.);
  vec3 normal = normalize(vec3(slope * (1. - rise), sqrt(1. - (1. - rise) * (1. - rise)) + .02));
  vec3 light = normalize(vec3(-.45, -.75, .55));
  vec3 mirrored = reflect(vec3(0., 0., -1.), normal);
  float shine = pow(max(dot(mirrored, light), 0.), 48.);
  float sky = smoothstep(.25, .9, -mirrored.y) * .28;
  float bounce = pow(max(dot(normal, normalize(vec3(.3, .9, .2))), 0.), 3.) * .35;
  return base * (.62 + .5 * max(dot(normal, light), 0.) + bounce) + sky + shine * .95;
}
`

const VERTEX = /* glsl */ `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0., 1.); }`

/** Prepares a canvas for a shader, or returns nothing where WebGL 2 is missing. */
export function createPainter(canvas: HTMLCanvasElement, shader: string): Painter | undefined {
  // It keeps its picture, so that a copy of the page can have it too (page.ts).
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
  const program = gl && link(gl, PRELUDE + shader)
  if (!program) return undefined
  gl.useProgram(program)
  // The pictures of the page, for a shader that asks for them (page.ts).
  gl.uniform1i(gl.getUniformLocation(program, 'after'), 1)
  const paint: Painter['paint'] = values => {
    fit(gl, canvas)
    const size = [canvas.clientWidth, canvas.clientHeight]
    for (const [name, value] of Object.entries({ size, density: canvas.width / canvas.clientWidth, ...values }))
      assign(gl, gl.getUniformLocation(program, name), value)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return { gl, paint }
}

function link(gl: WebGL2RenderingContext, fragment: string): WebGLProgram | undefined {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return undefined // the context is lost
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : undefined
}

/** One and a half pixels per CSS pixel are enough for soft shapes, and half the work of a sharp picture. */
function fit(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): void {
  const density = Math.min(devicePixelRatio, 1.5)
  const width = Math.round(canvas.clientWidth * density)
  const height = Math.round(canvas.clientHeight * density)
  if (canvas.width === width && canvas.height === height) return
  canvas.width = width
  canvas.height = height
  gl.viewport(0, 0, width, height)
}

/** A number, a pair, or a list of drops: x, y and radius of each. */
function assign(gl: WebGL2RenderingContext, place: WebGLUniformLocation | null, value: Value): void {
  if (typeof value === 'number') gl.uniform1f(place, value)
  else if (value.length === 2) gl.uniform2fv(place, value)
  else gl.uniform3fv(place, value)
}
