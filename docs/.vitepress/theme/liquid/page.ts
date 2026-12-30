// The page as a picture for WebGL, with the HTML-in-Canvas API (https://github.com/WICG/html-in-canvas). The API draws only
// elements inside a canvas, so this draws a copy of the page. It is young, and so far in one browser engine only:
// everything here is an extra, and the liquid is opaque without it.
//
// The copy has a 2D canvas of its own, which then becomes a texture. In the canvas of the liquid, Chrome does not paint it
// while a view transition runs, and that is when the page gets its new colors.

/** What TypeScript does not know yet. */
type PageCanvas = HTMLCanvasElement & { onpaint: (() => void) | null; requestPaint: () => void }

type PageContext = CanvasRenderingContext2D & {
  drawElementImage: (...place: [element: Element, x: number, y: number, width: number, height: number]) => void
}

export type PagePictures = {
  /** Copies the page into the document. */
  open: () => void
  /** Puts the page, as it is when the browser next paints it, into a texture. Tells whether it did. */
  take: (unit: number) => Promise<boolean>
  close: () => void
}

/** A picture that takes longer than this is not worth the wait. */
const PATIENCE = 300

export function createPagePictures(gl: WebGL2RenderingContext): PagePictures | undefined {
  const canvas = document.createElement('canvas') as PageCanvas
  const context = canvas.getContext('2d') as PageContext | null
  if (!context || !('requestPaint' in canvas) || !('drawElementImage' in context)) return undefined
  canvas.className = 'page-picture'
  canvas.ariaHidden = 'true'
  canvas.setAttribute('content', 'drawable')

  /** The API may still change: an error only costs the effect. */
  const draw = (unit: number): boolean => {
    const { width, height } = canvas
    const copy = canvas.firstElementChild
    if (!copy) return false
    try {
      context.drawElementImage(copy, 0, 0, width, height)
      upload(gl, unit, canvas)
      return true
    } catch {
      return false
    } finally {
      context.clearRect(0, 0, width, height) // before anyone sees it
    }
  }

  return {
    open() {
      // As sharp as the liquid.
      canvas.width = gl.canvas.width
      canvas.height = gl.canvas.height
      copyPage(canvas)
    },
    take: unit =>
      new Promise(resolve => {
        const timer = setTimeout(resolve, PATIENCE, false)
        canvas.onpaint = () => {
          canvas.onpaint = null
          clearTimeout(timer)
          resolve(draw(unit))
        }
        canvas.requestPaint()
      }),
    close() {
      canvas.onpaint = null
      canvas.replaceChildren()
      canvas.remove()
    },
  }
}

function upload(gl: WebGL2RenderingContext, unit: number, picture: HTMLCanvasElement): void {
  gl.activeTexture(gl.TEXTURE0 + unit)
  if (!gl.getParameter(gl.TEXTURE_BINDING_2D)) gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture)
}

/**
 * What is on the screen, once more. The outer box holds what is fixed to the window, the inner one scrolls as the page
 * does. `inert` keeps the copy away from the keyboard and from screen readers.
 */
function copyPage(canvas: HTMLCanvasElement): void {
  const page = document.querySelector('.Layout')
  if (!page) return
  const box = document.createElement('div')
  box.className = 'page-copy'
  box.inert = true
  box.setAttribute('drawable', '')
  const scroller = document.createElement('div')
  const copy = page.cloneNode(true) as Element
  // They would load again.
  for (const media of copy.querySelectorAll('iframe, video, audio')) {
    media.removeAttribute('src')
    media.replaceChildren()
  }
  // A copied canvas is empty.
  const originals = page.querySelectorAll('canvas')
  for (const [index, target] of copy.querySelectorAll('canvas').entries())
    target.getContext('2d')?.drawImage(originals[index]!, 0, 0)
  scroller.append(copy)
  box.append(scroller)
  canvas.replaceChildren(box)
  document.body.append(canvas)
  scroller.scrollTop = scrollY
}
