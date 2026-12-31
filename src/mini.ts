/**
 * Results as plain objects, with standalone functions instead of methods: what is not imported is not bundled.
 *
 * A result has the shape of `ResultJSON`, so it survives `structuredClone`, `postMessage` and JSON unchanged, and
 * `fromJSON` of the full package turns it into one with methods.
 * @example
 * ```ts
 * import { err, map, ok, type Result } from '@nandordudas/result-ts/mini'
 *
 * const parsePort = (text: string): Result<number, 'not a port'> =>
 *   /^\d+$/.test(text) ? ok(Number(text)) : err('not a port')
 *
 * const url = map(parsePort('80'), port => `http://localhost:${port}`)
 * if (url.ok) console.log(url.value)
 * ```
 * @see {@link https://result-ts.dev/guide/mini | The mini entry}
 * @module
 */
import type { TaggedBy } from './sync.ts'

/**
 * A success.
 * @since 1.11
 */
export type Ok<T> = { readonly ok: true; readonly value: T }
/**
 * An expected failure.
 * @since 1.11
 */
export type Err<E> = { readonly ok: false; readonly error: E }
/**
 * A success or an expected failure: check `r.ok` to narrow it.
 * @since 1.11
 */
export type Result<T, E = Error> = Ok<T> | Err<E>
/**
 * A Promise of a Result.
 * @since 1.11
 */
export type AsyncResult<T, E = Error> = Promise<Result<T, E>>
/**
 * Any Result, whatever its types.
 * @since 1.11
 */
export type AnyResult = Result<unknown, unknown>
/**
 * Success type of a Result, also of the full package.
 * @since 1.11
 */
export type OkOf<R> = R extends { readonly ok: true; readonly value: infer T } ? T : never
/**
 * Error type of a Result, also of the full package.
 * @since 1.11
 */
export type ErrOf<R> = R extends { readonly ok: false; readonly error: infer E } ? E : never

// ---------- create ----------

/**
 * A success without a value.
 * @since 1.11
 */
export function ok(): Ok<void>
/**
 * A success.
 * @since 1.11
 */
export function ok<T>(value: T): Ok<T>
export function ok(value?: unknown): Ok<unknown> {
  return { ok: true, value }
}

/**
 * An expected failure. Literal types are kept without `as const`.
 * @since 1.11
 */
export const err = <const E>(error: E): Err<E> => ({ ok: false, error })

/**
 * Runs code that throws: an Ok, or an Err with what `onThrow` makes of the thrown value.
 * @since 1.11
 */
export function tryCatch<T, const E>(f: () => T, onThrow: (thrown: unknown) => E): Result<T, E> {
  try {
    return ok(f())
  } catch (thrown) {
    return err(onThrow(thrown))
  }
}

/**
 * Runs and awaits code that throws or rejects: like {@linkcode tryCatch}.
 * @since 1.11
 */
export async function fromAsync<T, const E>(
  f: () => T | PromiseLike<T>,
  onThrow: (thrown: unknown) => E,
): AsyncResult<Awaited<T>, E> {
  try {
    return ok(await f())
  } catch (thrown) {
    return err(onThrow(thrown))
  }
}

// ---------- transform ----------

// They take `R`, not `Result<T, E>`: from a union of Results, TypeScript would infer only one `E`.

/**
 * Transforms the value; an Err passes through.
 * @since 1.11
 */
export const map = <R extends AnyResult, U>(r: R, f: (value: OkOf<R>) => U): Result<U, ErrOf<R>> =>
  r.ok ? ok(f(r.value as OkOf<R>)) : (r as Err<ErrOf<R>>)

/**
 * Transforms the error; an Ok passes through.
 * @since 1.11
 */
export const mapErr = <R extends AnyResult, const F>(r: R, f: (error: ErrOf<R>) => F): Result<OkOf<R>, F> =>
  r.ok ? (r as Ok<OkOf<R>>) : err(f(r.error as ErrOf<R>))

/**
 * Chains a step that can fail itself; an Err skips it. The error types are unioned.
 * @since 1.11
 */
export const andThen = <R extends AnyResult, S extends AnyResult>(
  r: R,
  f: (value: OkOf<R>) => S,
): Result<OkOf<S>, ErrOf<R> | ErrOf<S>> => (r.ok ? f(r.value as OkOf<R>) : r) as Result<OkOf<S>, ErrOf<R> | ErrOf<S>>

/**
 * The value, or `fallback` for an Err.
 * @since 1.11
 */
export const unwrapOr = <R extends AnyResult, U>(r: R, fallback: U): OkOf<R> | U =>
  r.ok ? (r.value as OkOf<R>) : fallback

/**
 * All values in order, or the first Err. A tuple keeps the type of each position.
 * @since 1.11
 */
export function all<const R extends readonly AnyResult[]>(
  results: R,
): Result<{ -readonly [K in keyof R]: OkOf<R[K]> }, ErrOf<R[number]>> {
  const values: unknown[] = []
  for (const r of results) {
    if (!r.ok) return r as Err<ErrOf<R[number]>>
    values.push(r.value)
  }
  return ok(values as { -readonly [K in keyof R]: OkOf<R[K]> })
}

/**
 * Exhaustive match on the `type` of a tagged error: a missing or a superfluous handler does not compile.
 * @throws {TypeError} without a handler for the tag, when the data is not what its type says
 * @since 1.11
 */
export const matchTag: TaggedBy<'type'>['matchTag'] = (error: { readonly type: PropertyKey }, handlers: object) => {
  // Own handlers only: a tag from untrusted data must not reach `constructor` or `toString`.
  if (!Object.hasOwn(handlers, error.type)) throw new TypeError('result-ts:matchTag', { cause: error })
  return (handlers as Record<PropertyKey, (error: unknown) => never>)[error.type]!(error)
}

// ---------- generators (do-notation) ----------

/**
 * Unpacks a Result in the body of {@linkcode gen} or {@linkcode genAsync}: `yield* use(result)`.
 * @since 1.11
 */
export function* use<R extends AnyResult>(r: R): Generator<Err<ErrOf<R>>, OkOf<R>> {
  return r.ok ? (r.value as OkOf<R>) : ((yield r as Err<ErrOf<R>>) as never)
}

const cutShort = (r: Err<unknown>): Error => new Error('result-ts:gen', { cause: r.error })

/**
 * Do-notation: `yield* use(result)` is the value of an Ok, and an Err ends the body and is what `gen` returns.
 * Exceptions are not caught.
 * @example
 * ```ts
 * const total = gen(function* () {
 *   const price = yield* use(parsePrice(input))
 *   const quantity = yield* use(parseQuantity(input))
 *   return ok(price * quantity)
 * })
 * ```
 * @since 1.11
 */
export function gen<Y extends Err<unknown>, R extends AnyResult>(
  body: () => Generator<Y, R>,
): Result<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = body()
  const step = it.next()
  if (!step.done && !it.return(undefined as never).done) {
    // A `finally` block has yielded. Throw at that place first: the cleanup around it runs only when the body goes on.
    const defect = cutShort(step.value)
    it.throw(defect)
    throw defect
  }
  return step.value as Result<OkOf<R>, ErrOf<Y> | ErrOf<R>>
}

/**
 * Do-notation for async steps: {@linkcode gen} with an async generator as the body.
 * @since 1.11
 */
export async function genAsync<Y extends Err<unknown>, R extends AnyResult>(
  body: () => AsyncGenerator<Y, R>,
): AsyncResult<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = body()
  const step = await it.next()
  if (!step.done && !(await it.return(undefined as never)).done) {
    const defect = cutShort(step.value) // as in `gen`
    await it.throw(defect)
    throw defect
  }
  return step.value as Result<OkOf<R>, ErrOf<Y> | ErrOf<R>>
}
