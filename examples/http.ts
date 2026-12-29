// HTTP client: every failure mode is a tagged error in the signature, not a surprise exception.
// Shows: fromAsync around fetch, AbortSignal.timeout/any, Result.try for parsing,
// decoding unknown JSON into a typed value, ResultPromise chaining, and a generic retry helper driven by the error type.
import { setTimeout as sleep } from 'node:timers/promises'

import { err, ok, Result, ResultPromise } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

// #region errors
/** Every way `getJson` can fail. */
export type HttpError =
  | { type: 'Network'; url: string; cause: unknown }
  | { type: 'Timeout'; url: string; ms: number }
  | { type: 'Aborted'; url: string } // by the caller's signal
  | { type: 'HttpStatus'; url: string; status: number }
  | { type: 'InvalidJson'; url: string; message: string }
// #endregion errors

/** The JSON was valid but did not have the expected shape. */
export type DecodeError = { type: 'Decode'; path: string; expected: string }

/** `signal` cancels the request on top of the timeout. */
export type GetJsonOptions = { timeoutMs?: number; signal?: AbortSignal }

// #region getJson
/** GETs `url` and parses the body as JSON; never rejects. */
export function getJson(
  url: string,
  { timeoutMs = 5_000, signal }: GetJsonOptions = {},
): AsyncResult<unknown, HttpError> {
  // One deadline for the whole exchange (headers + body), optionally linked to the caller's signal.
  const deadline = AbortSignal.timeout(timeoutMs)
  const combined = signal ? AbortSignal.any([deadline, signal]) : deadline
  const failure = (cause: unknown): HttpError => {
    if (deadline.aborted) return { type: 'Timeout', url, ms: timeoutMs }
    return signal?.aborted ? { type: 'Aborted', url } : { type: 'Network', url, cause }
  }

  return Result.genAsync(async function* () {
    const res = yield* await Result.fromAsync(() => fetch(url, { signal: combined }), failure)
    if (!res.ok) {
      await res.body?.cancel() // free the connection; the body is not needed
      return err({ type: 'HttpStatus', url, status: res.status })
    }
    const text = yield* await Result.fromAsync(() => res.text(), failure)
    return Result.try(
      () => JSON.parse(text) as unknown,
      (e): HttpError => ({ type: 'InvalidJson', url, message: String(e) }),
    )
  })
}
// #endregion getJson

// ---------- decoding: unknown → typed ----------

/** The decoded payload of `/users/:id`. */
export type User = { id: number; name: string; email: string }

/** A type guard plus the name it reports when it fails. */
type Check<T> = { is: (v: unknown) => v is T; expected: string }

/** Reads one property and checks its type. */
const field = <T>(obj: Record<string, unknown>, key: string, check: Check<T>) =>
  check.is(obj[key]) ? ok(obj[key]) : err<DecodeError>({ type: 'Decode', path: `$.${key}`, expected: check.expected })

const number: Check<number> = { is: (v): v is number => typeof v === 'number', expected: 'number' }
const string: Check<string> = { is: (v): v is string => typeof v === 'string', expected: 'string' }

/** Turns unknown JSON into a `User`, or reports the first bad field. */
export function decodeUser(json: unknown): Result<User, DecodeError> {
  if (typeof json !== 'object' || json === null) return err({ type: 'Decode', path: '$', expected: 'object' })
  const obj: Record<string, unknown> = { ...json }
  return Result.all({
    id: field(obj, 'id', number),
    name: field(obj, 'name', string),
    email: field(obj, 'email', string),
  })
}

// #region getUser
/** Fetches and decodes one user. */
export const getUser = (baseUrl: string, id: number, options?: GetJsonOptions) =>
  ResultPromise.from(getJson(`${baseUrl}/users/${id}`, options))
    .andThen(decodeUser)
//  ^? ResultPromise<User, HttpError | DecodeError>: chainable, and still a Promise<Result>
// #endregion getUser

// ---------- retry ----------

/** Settings for `withRetry`. */
export type RetryOptions<E> = {
  retries: number
  baseDelayMs: number
  /** No single wait is longer than this; 30 s by default. */
  maxDelayMs?: number
  /** Ends the wait and stops retrying. Pass it to the attempt too, to cancel a running request. */
  signal?: AbortSignal
  /** Only errors this returns true for are retried; everything else is returned immediately. */
  isRetryable: (error: E) => boolean
}

/** Waits before retry number `i`. An Err means that the caller has aborted. */
const backoff = <E>({ baseDelayMs, maxDelayMs = 30_000, signal }: RetryOptions<E>, i: number) =>
  Result.fromAsync(() => sleep(Math.min(baseDelayMs * 2 ** i, maxDelayMs), undefined, { signal }))

// #region withRetry
/** Retries with exponential backoff (base, 2×base, 4×base, … up to the maximum). Returns the last Result, also on abort. */
export async function withRetry<T, E>(attempt: () => AsyncResult<T, E>, options: RetryOptions<E>): AsyncResult<T, E> {
  let result = await attempt()
  for (let i = 0; i < options.retries && result.isErr() && options.isRetryable(result.error); i++) {
    // Sequential by design: each attempt waits for the previous one and the backoff.
    // oxlint-disable-next-line no-await-in-loop
    if ((await backoff(options, i)).isErr()) return result
    // oxlint-disable-next-line no-await-in-loop
    result = await attempt()
  }
  return result
}
// #endregion withRetry

// #region isTransient
/** Transient failures: network, timeout, 5xx and 429. Caller aborts, client errors and bad payloads are final. */
export const isTransient = (e: HttpError | DecodeError): boolean =>
  e.type === 'Network' || e.type === 'Timeout' || (e.type === 'HttpStatus' && (e.status >= 500 || e.status === 429))
// #endregion isTransient
