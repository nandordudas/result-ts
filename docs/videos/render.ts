// Renders the videos of the docs and their still pictures into docs/public/videos: `pnpm render [name …]`.
// Uses an installed Chrome; set CHROME to its path if it is not in the usual place.
import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const cwd = fileURLToPath(new URL('.', import.meta.url))
const out = fileURLToPath(new URL('../public/videos/', import.meta.url))
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = [`--browser-executable=${chrome}`, '--chrome-mode=chrome-for-testing']

const remotion = (...args: string[]) => run('node_modules/.bin/remotion', args, { cwd, maxBuffer: 1e8 })

const bundle = mkdtempSync(join(tmpdir(), 'videos-'))
try {
  await remotion('bundle', 'src/index.tsx', `--out-dir=${bundle}`)
  const every = async () => (await remotion('compositions', bundle, '--quiet', ...browser)).stdout.trim().split(/\s+/)
  const names = process.argv.length > 2 ? process.argv.slice(2) : await every()
  // Four side by side, with two tabs each: more would only compete for the processor.
  const work = async () => {
    for (let name = names.shift(); name; name = names.shift()) {
      await remotion('render', bundle, name, `${out}${name}.mp4`, '--muted', '--crf=23', '--concurrency=2', ...browser)
      await remotion('still', bundle, name, `${out}${name}.webp`, '--frame=-1', '--image-format=webp', ...browser)
      console.log(`✓ ${name}`)
    }
  }
  await Promise.all(Array.from({ length: 4 }, work))
} finally {
  rmSync(bundle, { recursive: true })
}
