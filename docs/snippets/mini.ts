import * as full from '@nandordudas/result-ts'
import type { Result } from '@nandordudas/result-ts/mini'
import { andThen, err, gen, map, matchTag, ok, tryCatch, use } from '@nandordudas/result-ts/mini'

// #region use
type PortError = { type: 'NotJson' } | { type: 'NotAPort'; value: unknown }

const parse = (text: string) => tryCatch((): unknown => JSON.parse(text), () => ({ type: 'NotJson' }))

const toPort = (value: unknown): Result<number, PortError> =>
  Number.isInteger(value) ? ok(value as number) : err({ type: 'NotAPort', value })

const readPort = (text: string): Result<number, PortError> => andThen(parse(text), toPort)

const url = map(readPort('8080'), port => `http://localhost:${port}`)

const shown = url.ok
  ? url.value // http://localhost:8080
  : matchTag(url.error, { NotJson: () => 'not JSON', NotAPort: e => `no port: ${JSON.stringify(e.value)}` })
// #endregion use

// #region gen
const range = gen(function* () {
  const from = yield* use(readPort('8080'))
  const to = yield* use(readPort('"http"')) // Err → stop here
  return ok({ from, to })
})
// #endregion gen

// #region convert
const withMethods = full.Result.fromJSON(range) // mini → full
  .mapErr(e => e.type)

const doubled = map(full.ok(21), n => n * 2) // a full result is accepted as it is
// #endregion convert

// #region clone
const copy = structuredClone(range) // what postMessage does on the way

const answer = copy.ok ? copy.value.to : matchTag(copy.error, { NotJson: () => 0, NotAPort: () => -1 })
// #endregion clone

export { answer, copy, doubled, range, readPort, shown, withMethods }
