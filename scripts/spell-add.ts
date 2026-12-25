// Adds words to the project dictionary (cspell.json), which the VS Code spell checker and the cspell CLI share.
// Usage: pnpm spell:add <word> [word ...]
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../cspell.json', import.meta.url)
const added = process.argv.slice(2)

if (added.length === 0 || added.some(word => !/^\p{L}[\p{L}\p{M}'’-]*$/u.test(word))) {
  console.error('Usage: pnpm spell:add <word> [word ...]   (letters, apostrophes and hyphens only)')
  process.exitCode = 1
} else {
  const config = JSON.parse(readFileSync(file, 'utf8')) as { words?: string[] }
  // cspell ignores case, so "Kysely" and "kysely" are one entry; the first spelling stays.
  const words = new Map<string, string>()
  for (const word of [...(config.words ?? []), ...added])
    if (!words.has(word.toLowerCase())) words.set(word.toLowerCase(), word)
  const before = config.words?.length ?? 0
  config.words = [...words.values()].toSorted((a, b) => a.localeCompare(b, 'en'))
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`)
  console.log(`cspell.json: ${config.words.length} words (${config.words.length - before} new)`)
}
