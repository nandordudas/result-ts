import { err, ok, Result } from '@nandordudas/result-ts'
import type { Result as R } from '@nandordudas/result-ts'

type FieldError = { type: 'Invalid'; field: string }
const required = (field: string, v: string | undefined): R<string, FieldError> =>
  v ? ok(v) : err({ type: 'Invalid', field })

// #region tuple
const pair = Result.all([ok(1), ok('one')]) // Result<[number, string], never>: no `as const` needed
// #endregion tuple

// #region record
const form = { email: 'ada@example.com', name: '' }
const valid = Result.all({
  email: required('email', form.email),
  name: required('name', form.name),
}) // Result<{ email: string; name: string }, FieldError> - Err({ field: 'name' })
// #endregion record

// #region iterable
const ports = Result.all(['80', '443'].values().map(p => ok(Number(p)))) // Result<number[], never>
// #endregion iterable

// #region collect
// Result.all stops at the first Err. For forms, collect every error instead:
const checks = [required('email', ''), required('name', '')]
const errors = checks.flatMap(r => (r.isErr() ? [r.error] : [])) // both FieldErrors
// #endregion collect

export { errors, pair, ports, valid }
