// The API reference and the agent skill are written by hand, and the skill ships in the package.
import { readdirSync, readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import * as messages from '../src/messages.ts'
import * as mini from '../src/mini.ts'
import * as library from '../src/result.ts'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const skill = 'skills/result-ts/references/api.md'

describe.each(['docs/reference/api.md', skill])('%s', path => {
  it('names every export', () => {
    const page = read(path)
    // At the start of a code span: `all(results)`, `Result.all(results)`, `class ResultPromise<T, E>`.
    const isNamed = (name: string) => new RegExp(`\`(?:class |Result\\.)?${name}\\b`).test(page)
    const names = [...Object.keys(library), ...Object.keys(mini), 'defineMessages']
    expect(names.filter(name => !isNamed(name))).toStrictEqual([])
  })
})

it(`${skill} lists every error key, as it is read offline`, () => {
  const { defineMessages: _, ...english } = messages
  const [, list = ''] = /^The library's own errors show a key.*?: (.*?)\. /m.exec(read(skill)) ?? []
  const keys = list.split(', ').map(code => code.replaceAll('`', '').replace('result-ts:', ''))
  expect(keys.toSorted()).toStrictEqual(Object.keys(english).toSorted())
})

it('SKILL.md links to every reference file, and to no other', () => {
  const links = read('skills/result-ts/SKILL.md').matchAll(/\]\(references\/([^)#]+)/g)
  const files = readdirSync(new URL('../skills/result-ts/references', import.meta.url))
  expect(new Set(Array.from(links, ([, file]) => file))).toStrictEqual(new Set(files))
})
