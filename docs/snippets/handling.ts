import { err, ok } from '@nandordudas/result-ts'
import type { Result } from '@nandordudas/result-ts'

declare const lookup: (key: string) => Result<number, 'NotFound'>
const fake: typeof lookup = key => (key === 'a' ? ok(1) : err('NotFound'))
const r = fake('a')

// #region narrow
if (r.ok) {
  r.value // number
}
if (r.isErr()) {
  r.error // 'NotFound'
}
// #endregion narrow

// #region match
const label = r.match({
  ok: n => `found ${n}`,
  err: e => `error: ${e}`,
}) // string
// #endregion match

// #region fallbacks
const a = r.unwrapOr(0) // number
const b = r.unwrapOrElse(e => (e === 'NotFound' ? -1 : 0)) // number
// #endregion fallbacks

// #region unwrap
// Only where an Err is a bug: they throw UnwrapError with the payload as `cause`.
const c = r.unwrap()
const d = r.expect('key "a" is seeded in every environment')
// #endregion unwrap

export { a, b, c, d, label }
