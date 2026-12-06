import { err, ok } from '@nandordudas/result-ts'
import type { Result } from '@nandordudas/result-ts'

// #region basics
const port = ok(8_080) // Result<number, never>
const failure = err('timeout') // Result<never, 'timeout'> - literal type kept
const done = ok() // Result<void, never>: success without a value
// #endregion basics

// #region tagged
type UserError = { type: 'NotFound'; id: string } | { type: 'Suspended'; until: Date }

function findUser(id: string): Result<{ id: string; name: string }, UserError> {
  if (id === 'ada') return ok({ id, name: 'Ada' })
  return err({ type: 'NotFound', id }) // no `as const` needed
}
// #endregion tagged

// #region annotate
// Exported functions: annotate the return type, so the error contract is explicit and stable.
export function divide(a: number, b: number): Result<number, 'DivisionByZero'> {
  return b === 0 ? err('DivisionByZero') : ok(a / b)
}
// #endregion annotate

export { done, failure, findUser, port }
