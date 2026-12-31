// The docs state the size of the built files by hand. Requires `pnpm build` first (`pnpm check` runs it).
import { existsSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url))
const built = existsSync(new URL('../dist/result.min.js', import.meta.url))

describe.skipIf(!built)('the size of', () => {
  it.each([
    { file: 'result.min.js', page: 'README.md', stated: /([\d.]+) kB min\+gzip in full/ },
    { file: 'result.min.js', page: 'docs/index.md', stated: /tagline: .* ([\d.]+) kB/ },
    { file: 'result.min.js', page: 'docs/index.md', stated: /([\d.]+) kB min\+gzip/ },
    { file: 'result.min.js', page: 'docs/reference/performance.md', stated: /`dist\/result\.min\.js` *\| ([\d.]+) kB/ },
    { file: 'result.js', page: 'docs/reference/performance.md', stated: /`dist\/result\.js`.*\| ([\d.]+) kB/ },
    { file: 'mini.js', page: 'docs/reference/performance.md', stated: /`dist\/mini\.js`.*\| ([\d.]+) kB/ },
    {
      file: 'result.min.js',
      page: 'docs/diagrams/result-flow.architecture.json',
      stated: /([\d.]+) kB min\+gzip/,
    },
    { file: 'result.min.js', page: 'docs/public/diagrams/result-flow.html', stated: /([\d.]+) kB min\+gzip/ },
  ])('$file is up to date in $page: $stated', ({ file, page, stated }) => {
    const size = stated.exec(read(page).toString())?.[1] ?? 'not found'
    const decimals = size.split('.')[1]?.length ?? 0
    const actual = gzipSync(read(`dist/${file}`), { level: 9 }).length / 1_024
    // Rounding, plus 10 bytes: zlib does not compress equally well in every Node version.
    const tolerance = 0.5 / 10 ** decimals + 0.01
    expect(Math.abs(Number(size) - actual), `${size} kB, built: ${actual.toFixed(2)} kB`).toBeLessThan(tolerance)
  })
})
