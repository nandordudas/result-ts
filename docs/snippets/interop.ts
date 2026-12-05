import { Result } from '@nandordudas/result-ts'

// #region try
const config = Result.try(() => JSON.parse('{"port": 8080}') as unknown) // Result<unknown, Error>

const typed = Result.try(
  () => JSON.parse('{oops') as unknown,
  thrown => ({ type: 'InvalidJson' as const, message: String(thrown) }),
) // Result<unknown, { type: 'InvalidJson'; message: string }>
// #endregion try

// #region fromAsync
const body = await Result.fromAsync(
  async () => {
    throw new Error('ECONNRESET')
  },
  cause => ({ type: 'Network' as const, cause }),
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

export { body, config, file, typed }
