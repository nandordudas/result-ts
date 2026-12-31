// Installs the *published* package from the npm registry with npm and pnpm into fresh
// projects and checks what a consumer would hit: ESM import, require() (Node >= 22.12),
// TypeScript types under nodenext, and (npm) registry signatures + provenance.
//
// Usage: node scripts/install-test.ts [version]   (default: latest)
//        node scripts/install-test.ts ./x.tgz     a packed, not yet published package (no provenance check)
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const name = '@nandordudas/result-ts'
// Accepts a tag too (v0.1.0 → 0.1.0); empty means latest.
const version = process.argv[2]?.replace(/^v/, '') || 'latest'
const tarball = version.endsWith('.tgz')
const spec = tarball ? resolve(version) : `${name}@${version}`
const isWindows = process.platform === 'win32'

/** Runs a command in `cwd` and returns its output; throws on a non-zero exit code. */
function run(cwd: string, command: string, args: string[]): string {
  // npm/pnpm are .cmd shims on Windows and need a shell there.
  return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: isWindows })
}

const esm = `
import { err, ok, Ok, Result } from '${name}'
const parse = raw => Number.isNaN(Number(raw)) ? err({ type: 'NaN', raw }) : ok(Number(raw))
const sum = Result.gen(function* () {
  const a = yield* parse('20')
  const b = yield* parse('22')
  return ok(a + b)
})
if (sum.unwrap() !== 42) throw new Error('gen: wrong result')
if (parse('x').unwrapErr().type !== 'NaN') throw new Error('err: wrong payload')
if (!(ok(1) instanceof Ok)) throw new Error('instanceof Ok failed')
console.log('esm ok')
`

const cjs = `
const { ok, Result } = require('${name}')
if (!Result.is(ok(1))) throw new Error('require(): Result.is failed')
console.log('require ok')
`

const consumer = `
import { err, ok, Result } from '${name}'
import type { AsyncResult, ErrOf } from '${name}'

type NotFound = { type: 'NotFound'; id: string }
const find = (id: string): Result<number, NotFound> => (id === 'a' ? ok(1) : err({ type: 'NotFound', id }))
const load = async (id: string): AsyncResult<number, NotFound> => find(id)

const handled: string = find('b').match({
  ok: n => String(n),
  err: e => Result.matchTag(e, { NotFound: e => e.id }),
})
const check: ErrOf<typeof load> extends NotFound ? true : false = true
export { check, handled }
`

const tsconfig = {
  compilerOptions: {
    strict: true,
    target: 'esnext',
    module: 'nodenext',
    moduleResolution: 'nodenext',
    noEmit: true,
    skipLibCheck: false,
  },
  include: ['consumer.ts'],
}

/** Retries `attempt`, because a new version takes a while to reach the registry. */
async function withRetry<T>(label: string, attempt: () => T): Promise<T> {
  if (tarball) return attempt()
  // A just-published version can take several minutes to appear on every registry edge
  // (v1.0.0 took ~4 min), so wait up to 10 minutes.
  for (let i = 1; ; i++) {
    try {
      return attempt()
    } catch (error) {
      if (i === 60) throw error
      console.log(`  ${label}: not available yet, retrying (${i}/60)`)
      await sleep(10_000)
    }
  }
}

/** Verifies registry signature and provenance attestation of the only installed package. */
function verifyProvenance(dir: string): void {
  const audit = run(dir, 'npm', ['audit', 'signatures'])
  if (!/verified attestation/.test(audit)) throw new Error(`no verified attestation:\n${audit}`)
  const lines = audit
    .trim()
    .split('\n')
    .filter(l => /verified/.test(l))
  console.log(`  ${lines.join('; ')}`)
}

/** Installs the package with one package manager and verifies it. */
async function check(pm: 'npm' | 'pnpm'): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), `result-ts-install-${pm}-`))
  try {
    console.log(`▶ ${pm}: ${spec} on Node ${process.versions.node} in ${dir}`)
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'install-test', private: true, type: 'module' }))
    writeFileSync(join(dir, 'esm.mjs'), esm)
    writeFileSync(join(dir, 'cjs.cjs'), cjs)
    writeFileSync(join(dir, 'consumer.ts'), consumer)
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify(tsconfig))

    // --prefer-online: npm keeps the list of versions for five minutes, and every retry would read the old one.
    const add = pm === 'npm' ? ['install', '--no-audit', '--no-fund', '--prefer-online'] : ['add']
    await withRetry(pm, () => run(dir, pm, [...add, spec]))
    // Before TypeScript is there too: npm only counts attestations, it does not say whose they are.
    if (pm === 'npm' && !tarball) verifyProvenance(dir)
    run(dir, pm, [...add, 'typescript@^7'])
    const installed = JSON.parse(run(dir, 'node', ['-p', `JSON.stringify(require('${name}/package.json').version)`]))
    console.log(`  installed ${name}@${installed}`)

    process.stdout.write(`  ${run(dir, 'node', ['esm.mjs'])}`)
    process.stdout.write(`  ${run(dir, 'node', ['cjs.cjs'])}`)
    run(dir, pm, pm === 'npm' ? ['exec', '--', 'tsc', '-p', '.'] : ['exec', 'tsc', '-p', '.'])
    console.log('  types ok (strict, nodenext)')

    console.log(`✓ ${pm}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Checks every package manager in turn. */
async function main(): Promise<void> {
  for (const pm of ['npm', 'pnpm'] as const) await check(pm)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
