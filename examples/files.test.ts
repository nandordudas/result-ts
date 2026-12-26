import { chmod, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { copyNew, listDir, readJson, toFileError, writeAtomic } from './files.ts'

let dir = ''
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'result-ts-files-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('files', () => {
  it('writeAtomic + readJson round-trip, no temp files left behind', async () => {
    const path = join(dir, 'nested', 'config.json')
    expect((await writeAtomic(path, '{"port":8080}')).unwrap()).toStrictEqual({ path, bytes: 13 })
    expect((await readJson(path)).unwrap()).toStrictEqual({ port: 8_080 })
    expect(await readdir(join(dir, 'nested'))).toStrictEqual(['config.json'])
  })

  it('missing file → NotFound', async () => {
    expect((await readJson(join(dir, 'missing.json'))).unwrapErr()).toStrictEqual({
      type: 'NotFound',
      path: join(dir, 'missing.json'),
    })
  })

  it('invalid JSON → InvalidJson', async () => {
    const path = join(dir, 'broken.json')
    await writeFile(path, '{oops')
    expect((await readJson(path)).unwrapErr().type).toBe('InvalidJson')
  })

  it('copyNew refuses to overwrite', async () => {
    const a = join(dir, 'a.txt')
    const b = join(dir, 'b.txt')
    await writeFile(a, 'A')
    expect((await copyNew(a, b)).ok).toBe(true)
    expect((await copyNew(a, b)).unwrapErr()).toStrictEqual({ type: 'AlreadyExists', path: b })
  })

  // Windows reports ENOENT (not ENOTDIR) for a path below a file, so there is no check failure to observe.
  it.skipIf(process.platform === 'win32')('copyNew stops when the target cannot even be checked', async () => {
    const a = join(dir, 'c.txt')
    await writeFile(a, 'C')
    const inside = join(a, 'x.txt') // a file used as a directory
    expect((await copyNew(a, inside)).unwrapErr()).toStrictEqual({ type: 'NotADirectory', path: inside })
  })

  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
    'failed write removes its temp file (await using)',
    async () => {
      const locked = join(dir, 'locked')
      await writeAtomic(join(locked, 'x.txt'), 'x')
      await chmod(locked, 0o500) // read + execute only: creating the temp file fails
      const r = await writeAtomic(join(locked, 'y.txt'), 'y')
      await chmod(locked, 0o700)
      expect(r.unwrapErr().type).toBe('PermissionDenied')
      expect(await readdir(locked)).toStrictEqual(['x.txt'])
    },
  )

  it('listDir sorts entries; a file path → NotADirectory', async () => {
    for (const name of ['b.txt', 'c.txt', 'a.txt']) await writeFile(join(dir, name), '')
    expect((await listDir(dir)).unwrap()).toStrictEqual(['a.txt', 'b.txt', 'c.txt'])
    expect((await listDir(join(dir, 'a.txt'))).unwrapErr().type).toBe('NotADirectory')
  })

  it('unknown errno codes become Io', () => {
    expect(toFileError('/x')({ code: 'EBUSY' })).toStrictEqual({ type: 'Io', path: '/x', code: 'EBUSY' })
    expect(toFileError('/x')(new Error('no code'))).toStrictEqual({ type: 'Io', path: '/x', code: 'UNKNOWN' })
  })
})
