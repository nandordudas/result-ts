import { readdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'

/** The width and height of the drawing in every diagram of `docs/public/diagrams`, by name. */
type Sizes = Record<string, [width: number, height: number]>

declare const data: Sizes
export { data }

const folder = new URL('../../public/diagrams/', import.meta.url)

function sizeOf(file: string): Sizes[string] {
  const html = readFileSync(new URL(file, folder), 'utf8')
  const [, width, height] = /class="diagram-container"[^>]*>\s*<svg[^>]*\sviewBox="0 0 (\d+) (\d+)"/.exec(html) ?? []
  if (!width || !height) throw new Error(`No size found in the diagram ${file}`)
  return [Number(width), Number(height)]
}

export default {
  watch: ['../../public/diagrams/*.html'],
  load: (): Sizes =>
    Object.fromEntries(
      readdirSync(folder)
        .filter(file => file.endsWith('.html'))
        .map(file => [basename(file, '.html'), sizeOf(file)]),
    ),
}
