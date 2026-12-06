// Builds the Slidev decks in docs/slides into docs/public/slides/<name>/, where VitePress
// copies them into the site. Run by `pnpm docs:build`; the output is generated, not committed.
import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'

const decks = [
  { entry: 'docs/slides/wrapping.md', name: 'wrapping' },
  { entry: 'docs/slides/wrapping.hu.md', name: 'wrapping-hu' },
]

for (const { entry, name } of decks) {
  const out = `docs/public/slides/${name}`
  rmSync(out, { recursive: true, force: true })
  // --out is resolved against the deck's folder (docs/slides).
  execFileSync(
    'slidev',
    ['build', entry, '--base', `/result-ts/slides/${name}/`, '--out', `../public/slides/${name}`],
    {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    },
  )
}
