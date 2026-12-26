// Layered signup flow: validation → service → HTTP controller.
// Shows: Result.all over a record, collecting *every* field error for forms,
// genAsync across repository calls, and mapping domain errors to HTTP with an exhaustive matchTag.
import { err, ok, Result } from '@nandordudas/result-ts'

export type Field = 'email' | 'password' | 'age'
export type InvalidField = { type: 'InvalidField'; field: Field; reason: string }
export type ValidSignup = { email: string; password: string; age: number }

const invalid = (field: Field, reason: string): Result<never, InvalidField> =>
  err({ type: 'InvalidField', field, reason })

const email = (v: unknown): Result<string, InvalidField> => {
  const normalized = typeof v === 'string' ? v.trim().toLowerCase() : ''
  return /^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(normalized)
    ? ok(normalized)
    : invalid('email', 'must be an email address')
}

const password = (v: unknown): Result<string, InvalidField> =>
  typeof v !== 'string' || v.length < 12 ? invalid('password', 'must be at least 12 characters') : ok(v)

const age = (v: unknown): Result<number, InvalidField> =>
  typeof v === 'number' && Number.isInteger(v) && v >= 18 ? ok(v) : invalid('age', 'must be an integer ≥ 18')

const fields = (input: Record<string, unknown>) => ({
  email: email(input.email),
  password: password(input.password),
  age: age(input.age),
})

/** Fail-fast: the first invalid field (Result.all stops at the first Err). */
export const validateSignup = (input: Record<string, unknown>): Result<ValidSignup, InvalidField> =>
  Result.all(fields(input))

/** Form-friendly: every invalid field at once. */
export function validateSignupAll(input: Record<string, unknown>): Result<ValidSignup, InvalidField[]> {
  const checked = fields(input)
  const errors = Object.values(checked).flatMap(r => (r.isErr() ? [r.error] : []))
  if (errors.length > 0) return err(errors)
  return Result.all(checked)
    .mapErr(e => [e])
}

// ---------- service ----------

export interface UserRepo {
  emailExists(email: string): Promise<boolean>
  /** `undefined` when the email is already taken (unique index + `on conflict do nothing`). */
  insert(user: ValidSignup): Promise<{ id: string } | undefined>
}

const unavailable = (cause: unknown) => ({ type: 'Unavailable', cause }) as const

export function signup(repo: UserRepo, input: Record<string, unknown>) {
  return Result.genAsync(async function* () {
    const data = yield* validateSignup(input)
    const taken = yield* await Result.fromAsync(() => repo.emailExists(data.email), unavailable)
    if (taken) return err({ type: 'EmailTaken', email: data.email })
    const user = yield* await Result.fromAsync(() => repo.insert(data), unavailable)
    // The check above is only a shortcut: another request can take the email in between, so the insert decides.
    return user ? ok(user) : err({ type: 'EmailTaken', email: data.email })
  })
}
// Error type is inferred: InvalidField | { type: "Unavailable" } | { type: "EmailTaken" }

// ---------- controller ----------

export type HttpResponse = { status: number; body: unknown }

export async function signupHandler(repo: UserRepo, body: Record<string, unknown>): Promise<HttpResponse> {
  const result = await signup(repo, body)
  return result.match({
    ok: (user): HttpResponse => ({ status: 201, body: user }),
    // Adding an error variant to `signup` without a branch here is a compile error.
    err: e =>
      Result.matchTag(e, {
        InvalidField: (e): HttpResponse => ({ status: 422, body: { field: e.field, reason: e.reason } }),
        EmailTaken: (): HttpResponse => ({ status: 409, body: { error: 'email already registered' } }),
        Unavailable: (): HttpResponse => ({ status: 503, body: { error: 'try again later' } }),
      }),
  })
}
