// Plain-text docs for LLMs (https://llmstxt.org): an index, all pages in one file, and each page as Markdown.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'

/** The VitePress sidebar: sections of links, by path prefix. */
type Sidebar = Record<string, { text: string; items: { text: string; link: string }[] }[]>

/** What is needed to generate the files. */
interface Options {
  title: string
  description: string
  /** Deployed URL including the base, without a trailing slash. */
  url: string
  srcDir: string
  sidebar: Sidebar
}

/** The page being converted, for resolving links and snippets. */
interface Page {
  srcDir: string
  siteUrl: string
  /** Site path of the page, e.g. `/guide/async`. */
  link: string
}

/** File name → content, relative to the site root. */
export function llmsFiles({ title, description, url, srcDir, sidebar }: Options): Map<string, string> {
  const files = new Map<string, string>()
  const header = `# ${title}\n\n> ${description}\n`
  let index = header
  let full = header
  for (const { text, items } of Object.values(sidebar).flat()) {
    index += `\n## ${text}\n\n`
    for (const item of items) {
      const source = readText(join(srcDir, `${item.link}.md`))
      const summary = /^---\n[\s\S]*?^description: '(.+)'$/m.exec(source)?.[1]
      const page = toMarkdown(source, {
        srcDir,
        siteUrl: url,
        link: item.link,
      })
      files.set(`${item.link.slice(1)}.md`, page)
      index += `- [${item.text}](${url}${item.link}.md)${summary ? `: ${summary}` : ''}\n`
      full += `\n---\n\nSource: ${url}${item.link}\n\n${page}`
    }
  }
  return files.set('llms.txt', index).set('llms-full.txt', full)
}

/** Writes the generated files into `outDir`. */
export function writeLlmsFiles(outDir: string, options: Options): void {
  for (const [name, content] of llmsFiles(options)) {
    const path = join(outDir, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
}

/** Resolves what only VitePress understands. Fenced code may contain the same syntax as an example: only its markers go. */
function toMarkdown(source: string, page: Page): string {
  const parts = source.replace(/^---\n[\s\S]*?\n---\n/, '').split(/(^```[\s\S]+?^```$)/m)
  const markdown = parts
    .map(part => (part.startsWith('```') ? part.replaceAll(/ *\/\/ \[!code [^\]]+\]/g, '') : resolveProse(part, page)))
    .join('')
  return `${markdown.replace(/\n{3,}/g, '\n\n').trim()}\n`
}

/** Replaces VitePress syntax outside fenced code with plain Markdown. */
function resolveProse(prose: string, { srcDir, siteUrl, link: pageLink }: Page): string {
  return (
    prose
      .replace(/^<script[\s\S]+?^<\/script>\n/gm, '')
      .replace(/^<[A-Z][^>]*\/>\n/gm, '')
      .replace(/ \{#[\w-]+\}$/gm, '')
      // `::: tip Title` becomes a bold line; `::: code-group` and the closing `:::` disappear.
      .replace(/^:::(.*)$/gm, (_, container: string) => containerTitle(container.trim()))
      .replace(/\]\((\.{0,2}\/[^)]*)\)/g, (_, link: string) =>
        link.startsWith('/') ? `](${siteUrl}${link})` : `](${new URL(link, siteUrl + pageLink).href})`,
      )
      // `<<< @/path/file.ts#region{lines} [label]`: the highlighted lines and the label are dropped.
      .replace(/^<<< @\/(.+)$/gm, (_, target: string) => {
        const path = target.split(/[\s#{]/, 1)[0]!
        const region = /#([\w-]+)/.exec(target)?.[1]
        const code = snippet(readText(join(srcDir, path)), region, path)
        return `\`\`\`${extname(path).slice(1)}\n${code}\n\`\`\``
      })
  )
}

/** The bold line that stands in for a `:::` container. */
function containerTitle(container: string): string {
  if (container === '' || container === 'code-group') return ''
  const [type = '', ...title] = container.split(' ')
  return `**${title.join(' ') || type[0]!.toUpperCase() + type.slice(1)}**\n`
}

/** Windows checkouts have CRLF line endings; everything here matches on `\n`. */
function readText(path: string): string {
  return readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
}

/** One region of a source file, or all of it, without region markers and common indentation. */
function snippet(source: string, region: string | undefined, path: string): string {
  let lines = source.split('\n')
  if (region) {
    const start = lines.findIndex(line => line.trim() === `// #region ${region}`)
    const end = lines.findIndex(line => line.trim() === `// #endregion ${region}`)
    if (start < 0 || end < start) throw new Error(`llms: no region "${region}" in ${path}`)
    lines = lines.slice(start + 1, end)
  }
  lines = lines.filter(line => !/^\s*\/\/ #(?:end)?region\b/.test(line))
  const indent = Math.min(...lines.filter(line => line.trim()).map(line => line.search(/\S/)))
  return lines
    .map(line => line.slice(indent))
    .join('\n')
    .trim()
}
