import { assertErr, assertOk, err, Ok, ok, Result, UnwrapError } from '@nandordudas/result-ts'
import type { Result as R } from '@nandordudas/result-ts'

const loaded: R<{ port: number }, string> = ok({ port: 8_080 })

// #region assert
assertOk(loaded) // throws UnwrapError unless Ok…
loaded.value.port // …and narrows afterwards: no `if` needed

const rejected: R<number, string> = err('nope')
assertErr(rejected, 'expected the validator to reject')
rejected.error // string
// #endregion assert

// #region guards
const unknownValue: unknown = ok(1)
Result.is(unknownValue) // true for any Ok / Err
unknownValue instanceof Ok // true, even across duplicate installs of the package
// #endregion guards

// #region unwrap-error
try {
  err({ type: 'Boom' })
    .unwrap()
} catch (e) {
  if (e instanceof UnwrapError) e.cause // { type: 'Boom' }
}
// #endregion unwrap-error
