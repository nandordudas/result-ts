import { Result, ResultPromise } from '@nandordudas/result-ts'

// #region try
const config = Result.try(() => JSON.parse('{"port": 8080}') as unknown) // Result<unknown, Error>

const typed = Result.try(
  () => JSON.parse('{oops') as unknown,
  thrown => ({ type: 'InvalidJson', message: String(thrown) }),
) // Result<unknown, { type: 'InvalidJson'; message: string }>
// #endregion try

// #region fromAsync
const body = await Result.fromAsync(
  async () => {
    throw new Error('ECONNRESET')
  },
  cause => ({ type: 'Network', cause }),
) // never rejects: Err({ type: 'Network', cause })
// #endregion fromAsync

// #region wrap
// Lift a throwing function once, keep its parameter list.
const parseJson = Result.wrap((text: string): unknown => JSON.parse(text))
parseJson('[1, 2]') // Result<unknown, Error>

const readFile = Result.wrapAsync(async (path: string) => {
  if (path === '') throw new Error('empty path')
  return `contents of ${path}`
})
const file = await readFile('a.txt') // Result<string, Error>
// #endregion wrap

// #region wrap-method
class DiskFull extends Error {}
class Store {
  readonly free = 3
  readonly save = Result.wrap(
    (text: string): void => {
      if (text.length > this.free) throw new DiskFull()
    },
    cause => {
      if (cause instanceof DiskFull) return { type: 'DiskFull' }
      throw cause // a bug stays an exception
    },
  )
}
const saved = new Store().save('too long') // Result<void, { type: 'DiskFull' }>
// #endregion wrap-method

// #region async-pitfall
const wrong = Result.try(async () => 42) // Result<Promise<number>, Error>: a rejection would escape
const right = await Result.fromAsync(async () => 42) // Result<number, Error>
// #endregion async-pitfall

// #region async-mapper
const offline = async (): Promise<string> => {
  throw new Error('ECONNREFUSED')
}
const toNetwork = async () => ({ type: 'Network' }) as const

const held = await Result.fromAsync(offline, toNetwork) // ✗ Result<string, Promise<{ readonly type: 'Network' }>>
const settled = await ResultPromise.from(Result.fromAsync(offline))
  .mapErr(toNetwork) // ✅ Result<string, { readonly type: 'Network' }>
// #endregion async-mapper

// #region rethrow
class HttpError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`HTTP ${status}`)
    this.status = status
  }
}
const callApi = async (status: number) => {
  if (status !== 200) throw new HttpError(status)
  return 'payload'
}

const reply = await Result.fromAsync(
  () => callApi(404),
  (thrown): { type: 'NotFound' } => {
    if (thrown instanceof HttpError && thrown.status === 404) return { type: 'NotFound' }
    throw thrown // not an expected failure: the promise rejects, like any defect
  },
) // Err({ type: 'NotFound' })
// #endregion rethrow

export { body, config, file, held, reply, right, saved, settled, typed, wrong }
