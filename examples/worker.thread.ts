// Worker entry: runs directly on Node's type stripping (erasable syntax only).
import { parentPort } from 'node:worker_threads'

import { err, ok } from '@nandordudas/result-ts'
import type { Result } from '@nandordudas/result-ts'

// #region errors
/** Every way the computation can fail. */
export type ComputeError =
  | { type: 'NotAnInteger'; n: number }
  | { type: 'Negative'; n: number }
  | { type: 'Overflow'; n: number; max: number }
// #endregion errors

const MAX = 170 // 171! exceeds Number.MAX_VALUE

/** Computes `n!` for integers from 0 to 170. */
export function factorial(n: number): Result<number, ComputeError> {
  if (!Number.isInteger(n)) return err({ type: 'NotAnInteger', n })
  if (n < 0) return err({ type: 'Negative', n })
  if (n > MAX) return err({ type: 'Overflow', n, max: MAX })
  let acc = 1
  for (let i = 2; i <= n; i++) acc *= i
  return ok(acc)
}

// #region reply
parentPort?.on('message', ({ id, n }: { id: number; n: number }) => {
  const result = factorial(n)
    .toJSON()
  parentPort?.postMessage({ id, result })
})
// #endregion reply
