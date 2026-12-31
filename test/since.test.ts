// Every public export says since when it exists, in the editor (`@since`) and in the API reference, and both agree.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// TypeScript 7 has no compiler API; the oldest supported version still has one.
import ts from 'typescript-5.8'
import { describe, expect, it } from 'vitest'

const path = (file: string) => fileURLToPath(new URL(`../${file}`, import.meta.url))
const entries = [path('src/result.ts'), path('src/messages.ts'), path('src/mini.ts')]
const program = ts.createProgram(entries, {
  strict: true,
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.NodeNext,
  allowImportingTsExtensions: true,
  noEmit: true,
})
const checker = program.getTypeChecker()

/** What a doc tag says, once per documented declaration: overloads have their own comments. */
const tagsOf = (node: ts.Node, tag: string): string[] =>
  ts
    .getJSDocTags(node)
    .filter(({ tagName }) => tagName.text === tag)
    .map(({ comment }) => ts.getTextOfJSDocComment(comment) ?? '')

/** What the module exports, with aliases followed to the declarations. */
function exportsOf(file: string) {
  const module = checker.getSymbolAtLocation(program.getSourceFile(file)!)!
  return checker.getExportsOfModule(module).map(symbol => {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    return { name: symbol.name, nodes: target.declarations ?? [] }
  })
}

const main = exportsOf(entries[0]!)
const mini = exportsOf(entries[2]!)
const all = [...main, ...exportsOf(entries[1]!), ...mini]

/** Members inherit the version of their class or interface; only a later one is written down. */
const members = main
  .flatMap(({ nodes }) => nodes)
  .filter(node => ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node))
  .flatMap(node => [...node.members])
  .map(node => ({ name: node.name?.getText() ?? '', nodes: [node] }))

/** Everything but the implementation behind a list of overloads, which nobody sees. */
const isPublic = (node: ts.Node, _: number, nodes: readonly ts.Node[]) =>
  nodes.length === 1 || !ts.isFunctionDeclaration(node) || !node.body

/** One entry per tag on an export or a member. */
const claims = (list: typeof all, tag: string) =>
  list.flatMap(({ name, nodes }) => nodes.flatMap(node => tagsOf(node, tag)).map(text => ({ name, text })))

const api = readFileSync(path('docs/reference/api.md'), 'utf8')
// A table row or a paragraph; a heading belongs to the paragraph below it.
const passages = api.replaceAll(/^(#.*)\r?\n\r?\n/gm, '$1 ').split('\n')

/** Whether one passage names `name` in code and has `claim`, such as "since 1.6". */
function isDocumented(name: string, claim: string): boolean {
  const code = new RegExp(`\`(?:class |Result\\.)?${name}\\b`)
  const said = new RegExp(`${claim.replace('.', '\\.')}(?!\\d)`, 'i') // 1.1 is not 1.10
  return passages.some(passage => code.test(passage) && said.test(passage))
}

/** The version a tag starts with: `1.2` of "1.2 (`Result.gen` since 1.0)". */
const versionOf = (text: string) => /^\d+\.\d+(?= |$)/.exec(text)?.[0]

describe('@since', () => {
  it('is on every export, and on each of its overloads', () => {
    const isTagged = (node: ts.Node) => tagsOf(node, 'since').some(versionOf)
    const isComplete = ({ nodes }: { nodes: readonly ts.Node[] }) =>
      nodes.some(isPublic) && nodes.filter(isPublic).every(isTagged)
    expect(all.filter(entry => !isComplete(entry)).map(({ name }) => name)).toStrictEqual([])
  })

  it('agrees with docs/reference/api.md, where 1.0 is the default', () => {
    const later = claims([...main, ...members, ...mini], 'since').filter(({ text }) => versionOf(text) !== '1.0')
    expect(later.map(({ name }) => name)).toContain('expect') // a member: the list is not only exports
    expect(later.filter(({ name, text }) => !isDocumented(name, `since ${versionOf(text)}`))).toStrictEqual([])
  })
})

it('@deprecated says since when and what to use instead, and is in docs/reference/api.md', () => {
  const isComplete = ({ name, text }: { name: string; text: string }) => {
    const [, version] = /^since (\d+\.\d+): use `/.exec(text) ?? []
    return version !== undefined && isDocumented(name, `deprecated since ${version}`)
  }
  expect(claims([...all, ...members], 'deprecated').filter(claim => !isComplete(claim))).toStrictEqual([])
})
