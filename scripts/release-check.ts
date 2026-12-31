// Run by `pnpm release` after bumpp has raised the version and before it commits: a failure stops the release.
import { readdirSync, readFileSync } from 'node:fs'

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const { version } = JSON.parse(read('package.json')) as { version: string }
const [major = 0, minor = 0, patch = 0] = version.split('.').map(Number)

/** `@since` tags of a version that is newer than this release. */
const tooNew = readdirSync(new URL('../src', import.meta.url))
  .filter(file => file.endsWith('.ts') && !file.includes('test'))
  .flatMap(file =>
    [...read(`src/${file}`).matchAll(/@since (\d+)\.(\d+)/g)]
      .filter(([, a, b]) => Number(a) > major || (Number(a) === major && Number(b) > minor))
      .map(([tag]) => `src/${file}: ${tag}`),
  )

const history = read('docs/reference/releases.md')
const isDescribed = patch === 0 ? history.includes(`\n## ${major}.${minor}\n`) : history.includes(`\n${version} `)

const problems = tooNew.map(tag => `${tag} is newer than ${version}: release a minor version, or correct the tag`)
if (!isDescribed) problems.push(`docs/reference/releases.md does not describe ${version}`)

for (const problem of problems) console.error(`✗ ${problem}`)
if (problems.length > 0) process.exitCode = 1
