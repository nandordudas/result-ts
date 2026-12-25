// Scans the whole project and adds every word cspell does not know to cspell.json, the dictionary
// shared by `pnpm spell` and the VS Code spell checker. It cannot tell a typo from a new term:
// fix typos first (`pnpm spell` lists them) and review the diff.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const file = 'cspell.json'
const scan = spawnSync('cspell', ['--no-progress', '--no-summary', '--words-only', '--unique', '--dot', '.'], {
  encoding: 'utf8',
  shell: process.platform === 'win32', // cspell is a .cmd shim there
})
// Exit code 0: nothing unknown, 1: unknown words found. Anything else is a failed scan.
if (scan.error || scan.status === null || scan.status > 1)
  throw new Error(`cspell failed: ${scan.stderr}`, { cause: scan.error })

const config = JSON.parse(readFileSync(file, 'utf8')) as { words: string[] }
// cspell ignores case, so "Kysely" and "kysely" are one entry; the first spelling stays.
const words = new Map(config.words.map(word => [word.toLowerCase(), word]))
const added: string[] = []
for (const word of scan.stdout.split(/\r?\n/).filter(Boolean)) {
  if (words.has(word.toLowerCase())) continue
  words.set(word.toLowerCase(), word)
  added.push(word)
}
config.words = [...words.values()].toSorted((a, b) => a.localeCompare(b, 'en'))
if (added.length > 0) writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`)
console.log(added.length > 0 ? `Added ${added.length}: ${added.join(', ')}` : 'No unknown words.')
