// File management with typed errors: Node's errno codes become tagged variants, writes are
// atomic (temp file + rename), and `await using` removes the temp file on every failure path.
import { randomUUID } from 'node:crypto'
import { mkdir, open, readdir, readFile, rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { err, ok, Result } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

/** Every way a file operation can fail. */
export type FileError =
  | { type: 'NotFound'; path: string }
  | { type: 'PermissionDenied'; path: string }
  | { type: 'AlreadyExists'; path: string }
  | { type: 'NotADirectory'; path: string }
  | { type: 'InvalidJson'; path: string; message: string }
  | { type: 'Io'; path: string; code: string }

// #region errno
/** Maps a thrown Node.js fs error to a tagged FileError. */
const errnoTypes = {
  ENOENT: 'NotFound',
  EACCES: 'PermissionDenied',
  EPERM: 'PermissionDenied',
  EEXIST: 'AlreadyExists',
  ENOTDIR: 'NotADirectory',
} as const satisfies Record<string, FileError['type']>

/** Creates the mapper from a thrown Node.js fs error to a FileError for `path`. */
export function toFileError(path: string) {
  return (thrown: unknown): FileError => {
    const code = (thrown as NodeJS.ErrnoException | undefined)?.code ?? 'UNKNOWN'
    const type = Object.hasOwn(errnoTypes, code) ? errnoTypes[code as keyof typeof errnoTypes] : undefined
    return type ? { type, path } : { type: 'Io', path, code }
  }
}
// #endregion errno

/** Reads a UTF-8 file. */
export const readText = (path: string): AsyncResult<string, FileError> =>
  Result.fromAsync(() => readFile(path, 'utf8'), toFileError(path))

/** Reads and parses a JSON file; validate the unknown value before use. */
export function readJson(path: string): AsyncResult<unknown, FileError> {
  return Result.genAsync(async function* () {
    const text = yield* await readText(path)
    return Result.try(
      () => JSON.parse(text) as unknown,
      (e): FileError => ({ type: 'InvalidJson', path, message: String(e) }),
    )
  })
}

// #region atomic
/** A temp file that deletes itself unless it was committed (renamed into place). */
class TempFile implements AsyncDisposable {
  readonly path: string
  committed = false
  constructor(path: string) {
    this.path = path
  }

  /** Removes the file unless it was committed. */
  async [Symbol.asyncDispose]() {
    if (!this.committed) await rm(this.path, { force: true })
  }
}

/** Atomic write: readers see the old content or the new content, never a partial file. */
export function writeAtomic(path: string, content: string): AsyncResult<{ path: string; bytes: number }, FileError> {
  return Result.genAsync(async function* () {
    yield* await Result.fromAsync(() => mkdir(dirname(path), { recursive: true }), toFileError(dirname(path)))
    await using temp = new TempFile(join(dirname(path), `.${randomUUID()}.tmp`))
    {
      await using handle = yield* await Result.fromAsync(() => open(temp.path, 'wx'), toFileError(temp.path))
      yield* await Result.fromAsync(() => handle.writeFile(content, 'utf8'), toFileError(temp.path))
      yield* await Result.fromAsync(() => handle.sync(), toFileError(temp.path))
    } // handle closed here
    yield* await Result.fromAsync(() => rename(temp.path, path), toFileError(path))
    temp.committed = true
    return ok({ path, bytes: Buffer.byteLength(content) })
  })
}
// #endregion atomic

/** Copies only when the target does not exist yet. */
export function copyNew(from: string, to: string): AsyncResult<void, FileError> {
  return Result.genAsync(async function* () {
    const target = await Result.fromAsync(() => stat(to), toFileError(to))
    if (target.ok) return err({ type: 'AlreadyExists', path: to })
    if (target.error.type !== 'NotFound') return err(target.error) // e.g. PermissionDenied: not "free to write"
    const content = yield* await readText(from)
    yield* await writeAtomic(to, content)
    return ok()
  })
}

/** Lists a directory in sorted order. */
export const listDir = (path: string): AsyncResult<string[], FileError> =>
  Result.fromAsync(async () => (await readdir(path)).toSorted(), toFileError(path))
