// Compiles the published declarations from inside another project, as users do, on the oldest TypeScript the docs
// promise and on the current one. Type checking the source finds neither a type that other projects cannot name
// nor syntax that an older compiler cannot read. Requires `pnpm build` first (`pnpm check` runs it).
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const name = '@nandordudas/result-ts'

describe.skipIf(!existsSync(join(root, 'dist/result.d.ts')))('the published declarations', () => {
  let project: string

  beforeAll(async () => {
    project = await mkdtemp(join(tmpdir(), 'result-ts-consumer-'))
    for (const path of ['package.json', 'dist'])
      await cp(join(root, path), join(project, 'node_modules', name, path), { recursive: true })

    await cp(join(root, 'test/consumer/library.ts'), join(project, 'library.ts'))
    for (const file of await readdir(join(root, 'src'))) {
      if (!file.endsWith('.type-test.ts')) continue
      const source = await readFile(join(root, 'src', file), 'utf8')
      await writeFile(
        join(project, file),
        source.replaceAll(
          /'\.\/(?:result|(messages|mini))\.ts'/g,
          (_, sub?: string) => `'${name}${sub ? `/${sub}` : ''}'`,
        ),
      )
    }

    // A dependency may bring a copy of its own. Its Results are the same type.
    await cp(join(root, 'dist'), join(project, 'other-copy'), { recursive: true })
    await writeFile(
      join(project, 'two-copies.ts'),
      `import type { Result } from '${name}'
      import type { Result as Foreign } from './other-copy/result.js'
      export const mine = (r: Foreign<number, 'nan'>): Result<number, 'nan'> => r
      export const tagged = (r: Foreign<string, { type: 'A' }>): Result<string, { type: 'A' }> => r
      `,
    )

    const compilerOptions = {
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      target: 'esnext',
      module: 'nodenext',
      lib: ['esnext'],
      types: [],
      skipLibCheck: false,
      declaration: true,
      emitDeclarationOnly: true,
      outDir: 'types',
    }
    await writeFile(join(project, 'package.json'), JSON.stringify({ type: 'module' }))
    await writeFile(join(project, 'tsconfig.json'), JSON.stringify({ compilerOptions, include: ['*.ts'] }))
  })

  afterAll(async () => rm(project, { recursive: true, force: true }))

  it.each(['typescript-5.8', 'typescript'])(
    'type-check and can be named in other declarations: %s',
    async version => {
      const tsc = join(root, 'node_modules', version, 'bin/tsc')
      // tsc prints the errors to stdout and exits with an error code, which rejects.
      const run = await promisify(execFile)(process.execPath, [tsc], { cwd: project }).catch(
        ({ stdout, stderr, code }) => ({ stdout, stderr, code }),
      )
      expect(run).toStrictEqual({ stdout: '', stderr: '' })
    },
    60_000,
  )
})
