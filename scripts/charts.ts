// Draws the charts in docs/public/charts/ from the tables in docs/reference/, so a picture never shows other numbers
// than the text. Run `pnpm charts` after changing a table; test/charts.test.ts fails when a chart is stale.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const THEMES = {
  light: {
    surface: '#ffffff',
    border: '#e7e7e7',
    axis: '#c2c2c2',
    ink: '#191919',
    muted: '#666666',
    series: ['#257de0', '#f47230', '#00b894'],
  },
  dark: {
    surface: '#191919',
    border: '#303030',
    axis: '#474747',
    ink: '#efefef',
    muted: '#9c9c9c',
    series: ['#338ced', '#e76624', '#00a888'],
  },
} as const

/** Colors of one color scheme. */
type Theme = (typeof THEMES)[keyof typeof THEMES]
/** A position in the SVG. */
type Point = [x: number, y: number]
/** One row of the table: a bar per series. */
type Group = { label: string; values: number[] }
/** Everything needed to draw one chart. */
type Chart = { title: string; subtitle: string; unit: string; series: string[]; groups: Group[]; labelWidth: number }

const WIDTH = 720
const PAD = 24
const BAR = 18
const BAR_GAP = 2
const GROUP_GAP = 18
const VALUE_WIDTH = 64

/** Body rows of the first Markdown table whose header starts with `header`, as cells without markup. */
function table(file: string, header: string): string[][] {
  const lines = readFileSync(new URL(`../docs/reference/${file}`, import.meta.url), 'utf8').split(/\r?\n/)
  const start = lines.findIndex(line => line.startsWith(`| ${header} `))
  if (start === -1) throw new Error(`${file}: no table starting with "${header}"`)
  const rows = lines.slice(start + 2)
  const end = rows.findIndex(line => !line.startsWith('|'))
  return rows.slice(0, end === -1 ? undefined : end).map(row =>
    row
      .split('|')
      .slice(1, -1)
      .map(cell => cell.replaceAll(/[*`]/g, '').trim()),
  )
}

/** The leading number of a cell; throws when there is none. */
function number(cell: string | undefined): number {
  const value = Number.parseFloat(cell ?? '')
  if (Number.isNaN(value)) throw new TypeError(`Not a number: "${cell}"`)
  return value
}

/** Escapes text for SVG. */
const escape = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

/** An SVG text element. */
const text = ([x, y]: Point, content: string, attributes: string): string =>
  `<text x="${x}" y="${y}" ${attributes}>${escape(content)}</text>`

/** A bar with a square start on the axis and a rounded end at the value. */
const bar = ([x, y]: Point, width: number, fill: string): string =>
  `<path d="M${x} ${y}h${width - 4}a4 4 0 0 1 4 4v${BAR - 8}a4 4 0 0 1 -4 4h${4 - width}z" fill="${fill}"/>`

/** Color keys, omitted for a single series. */
function legend(chart: Chart, theme: Theme): string[] {
  if (chart.series.length < 2) return []
  let x = PAD
  return chart.series.flatMap((name, i) => {
    const at = x
    x += 34 + name.length * 7.5
    return [
      `<rect x="${at}" y="76" width="12" height="12" rx="3" fill="${theme.series[i]}"/>`,
      text([at + 18, 86], name, `fill="${theme.muted}" font-size="13"`),
    ]
  })
}

/** Draws a horizontal bar chart as an SVG string. */
function render(chart: Chart, theme: Theme): string {
  const top = chart.series.length < 2 ? 84 : 112
  const left = PAD + chart.labelWidth
  const groupHeight = chart.series.length * (BAR + BAR_GAP) - BAR_GAP
  const bottom = top + chart.groups.length * (groupHeight + GROUP_GAP) - GROUP_GAP
  const height = bottom + PAD
  const scale = (WIDTH - PAD - VALUE_WIDTH - left) / Math.max(...chart.groups.flatMap(group => group.values))

  const bars = chart.groups.flatMap((group, g) => {
    const y = top + g * (groupHeight + GROUP_GAP)
    return [
      text([left - 12, y + groupHeight / 2 + 5], group.label, `fill="${theme.ink}" font-size="14" text-anchor="end"`),
      ...group.values.flatMap((value, s) => {
        const width = Math.round(value * scale)
        const barY = y + s * (BAR + BAR_GAP)
        return [
          bar([left, barY], width, theme.series[s] ?? theme.series[0]),
          text([left + width + 8, barY + 14], `${value} ${chart.unit}`, `fill="${theme.ink}" font-size="13"`),
        ]
      }),
    ]
  })

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img" aria-label="${escape(chart.title)}" font-family="system-ui, sans-serif">`,
    `<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="12" fill="${theme.surface}" stroke="${theme.border}"/>`,
    text([PAD, 38], chart.title, `fill="${theme.ink}" font-size="18" font-weight="600"`),
    text([PAD, 59], chart.subtitle, `fill="${theme.muted}" font-size="13"`),
    ...legend(chart, theme),
    ...bars,
    `<path d="M${left} ${top - 6}V${bottom + 6}" stroke="${theme.axis}"/>`,
    '</svg>',
    '',
  ].join('\n')
}

const costs: Chart = {
  title: 'When calls fail, andThen is cheaper than throwing',
  subtitle: 'Time per request, lower is better. Parse JSON, validate, compute; Node 26, Apple Silicon.',
  unit: 'ns',
  series: ['throw / catch', 'Result andThen', 'Result.gen'],
  // Column 3 is the manual early return, which measures the same as `andThen`.
  groups: table('cost-benefit.md', 'Invalid requests').map(([rate, thrown, chained, , generated]) => ({
    label: `${rate} invalid`,
    values: [number(thrown), number(chained), number(generated)],
  })),
  labelWidth: 100,
}

const sizes: Chart = {
  title: 'You ship only what you import',
  subtitle: 'Bundle size by import, minified + gzip, measured with esbuild.',
  unit: 'kB',
  series: ['gzip'],
  groups: table('performance.md', 'Import').map(([name, size]) => ({
    label: (name ?? '').replace(/ \(.*\)$/, ''),
    values: [number(size)],
  })),
  labelWidth: 170,
}

/** File name in docs/public/charts/ → SVG source. */
export const charts: Record<string, string> = Object.fromEntries(
  Object.entries({ costs, sizes }).flatMap(([name, chart]) =>
    Object.entries(THEMES).map(([mode, theme]) => [`${name}-${mode}.svg`, render(chart, theme)]),
  ),
)

if (import.meta.main) {
  const directory = new URL('../docs/public/charts/', import.meta.url)
  mkdirSync(directory, { recursive: true })
  for (const [name, svg] of Object.entries(charts)) writeFileSync(new URL(name, directory), svg)
}
