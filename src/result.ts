/**
 * Result<T, E>: a value that is either a success (`Ok<T>`) or an expected failure (`Err<E>`).
 *
 * - Expected failures (validation, not found, network) → return `Err`.
 * - Bugs / invariant violations → keep throwing. `Result.gen` and the combinators do not catch them.
 *
 * Tagged errors: errors shaped `{ type: "SomeTag", ... }` get `catchTag` / `matchTag` support.
 *
 * Erasable syntax only: runs directly with Node's type stripping, no build step.
 */

export type Result<T, E = Error> = Ok<T, E> | Err<T, E>
export type AsyncResult<T, E = Error> = Promise<Result<T, E>>

/** Plain-object form for JSON / structuredClone / postMessage boundaries (class instances lose their methods there). */
export type ResultJSON<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }

/**
 * Success type of a Result, a Promise of one, or a function returning either.
 * @example type Receipt = OkOf<typeof transfer>
 */
export type OkOf<R> = R extends (...args: any) => infer X
  ? OkOf<X>
  : R extends PromiseLike<infer X>
    ? OkOf<X>
    : R extends Ok<infer T, unknown>
      ? T
      : never

/**
 * Error type of a Result, a Promise of one, or a function returning either.
 * @example type TransferError = ErrOf<typeof transfer>
 */
export type ErrOf<R> = R extends (...args: any) => infer X
  ? ErrOf<X>
  : R extends PromiseLike<infer X>
    ? ErrOf<X>
    : R extends Err<unknown, infer E>
      ? E
      : never

/** Discriminant values of a tagged error union (`{ type: K }`); `never` for untagged errors. */
export type TagOf<E> = E extends { readonly type: infer K extends PropertyKey } ? K : never
/** The member(s) of a tagged union with discriminant `K`. */
export type ByTag<E, K> = Extract<E, { readonly type: K }>

/** Thrown by `unwrap`, `expect` and `unwrapErr`. The unexpected payload is in `cause`. */
export class UnwrapError extends Error {
  override name = 'UnwrapError'
}

/** Type guard: `value` is a tagged object with discriminant `tag`. Narrows a tagged union to that member. */
export function isTagged<E, K extends TagOf<E>>(value: E, tag: K): value is ByTag<E, K> {
  return typeof value === 'object' && value !== null && (value as { type?: unknown }).type === tag
}

/**
 * Cross-copy brand. `Symbol.for` is shared by every copy of this module in the process
 * (duplicate installs, bundles, `?query` imports), so `instanceof Ok` / `Result.is`
 * keep working when two copies meet. The version suffix keeps incompatible majors apart.
 */
const BRAND = Symbol.for('result-ts.Result@1')

const branded = (value: unknown, ok: boolean): boolean =>
  typeof value === 'object' &&
  value !== null &&
  (value as Record<symbol, unknown>)[BRAND] === true &&
  (value as { ok?: unknown }).ok === ok

/**
 * Shared surface of Ok and Err. `implements` keeps both classes in sync, and identical
 * signatures are what let methods be called on the `Ok | Err` union without narrowing.
 */
interface ResultApi<T, E> {
  readonly ok: boolean
  isOk(): this is Ok<T, E>
  isErr(): this is Err<T, E>
  map<U>(f: (value: T) => U): Result<U, E>
  mapErr<F>(f: (error: E) => F): Result<T, F>
  andThen<U, F>(f: (value: T) => Result<U, F>): Result<U, E | F>
  orElse<U, F>(f: (error: E) => Result<U, F>): Result<T | U, F>
  catchTag<K extends TagOf<E>, U, F = never>(
    tag: K,
    f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, Exclude<E, { readonly type: K }> | F>
  inspect(f: (value: T) => void): this
  inspectErr(f: (error: E) => void): this
  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): A | B
  unwrap(): T
  expect(message: string): T
  unwrapErr(): E
  unwrapOr<U>(fallback: U): T | U
  unwrapOrElse<U>(f: (error: E) => U): T | U
  toJSON(): ResultJSON<T, E>
  [Symbol.iterator](): Generator<Err<never, E>, T>
}

export class Ok<T, E = never> implements ResultApi<T, E> {
  /** Brand-based, so `instanceof Ok` also recognizes instances from another copy of this module. */
  static [Symbol.hasInstance](value: unknown): value is Ok<unknown, unknown> {
    return branded(value, true)
  }

  readonly ok = true as const
  readonly value: T

  constructor(value: T) {
    this.value = value
  }

  isOk(): this is Ok<T, E> {
    return true
  }
  isErr(): this is Err<T, E> {
    return false
  }

  map<U>(f: (value: T) => U): Result<U, E> {
    return new Ok(f(this.value))
  }
  mapErr<F>(_f: (error: E) => F): Result<T, F> {
    return new Ok(this.value)
  }
  andThen<U, F>(f: (value: T) => Result<U, F>): Result<U, E | F> {
    return f(this.value)
  }
  orElse<U, F>(_f: (error: E) => Result<U, F>): Result<T | U, F> {
    return new Ok(this.value)
  }
  catchTag<K extends TagOf<E>, U, F = never>(
    _tag: K,
    _f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, Exclude<E, { readonly type: K }> | F> {
    return new Ok(this.value)
  }

  inspect(f: (value: T) => void): this {
    f(this.value)
    return this
  }
  inspectErr(_f: (error: E) => void): this {
    return this
  }

  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): A | B {
    return handlers.ok(this.value)
  }

  unwrap(): T {
    return this.value
  }
  expect(_message: string): T {
    return this.value
  }
  unwrapErr(): never {
    throw new UnwrapError('Called unwrapErr on Ok', { cause: this.value })
  }
  unwrapOr<U>(_fallback: U): T | U {
    return this.value
  }
  unwrapOrElse<U>(_f: (error: E) => U): T | U {
    return this.value
  }

  toJSON(): ResultJSON<T, E> {
    return { ok: true, value: this.value }
  }

  /** `yield* ok` inside `Result.gen` evaluates to the value without suspending. */
  // oxlint-disable-next-line require-yield -- an Ok never suspends the driver
  *[Symbol.iterator](): Generator<Err<never, E>, T> {
    return this.value
  }
}

export class Err<T, E> implements ResultApi<T, E> {
  /** Brand-based, so `instanceof Err` also recognizes instances from another copy of this module. */
  static [Symbol.hasInstance](value: unknown): value is Err<unknown, unknown> {
    return branded(value, false)
  }

  readonly ok = false as const
  readonly error: E

  constructor(error: E) {
    this.error = error
  }

  isOk(): this is Ok<T, E> {
    return false
  }
  isErr(): this is Err<T, E> {
    return true
  }

  map<U>(_f: (value: T) => U): Result<U, E> {
    return new Err(this.error)
  }
  mapErr<F>(f: (error: E) => F): Result<T, F> {
    return new Err(f(this.error))
  }
  andThen<U, F>(_f: (value: T) => Result<U, F>): Result<U, E | F> {
    return new Err(this.error)
  }
  orElse<U, F>(f: (error: E) => Result<U, F>): Result<T | U, F> {
    return f(this.error)
  }
  catchTag<K extends TagOf<E>, U, F = never>(
    tag: K,
    f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, Exclude<E, { readonly type: K }> | F> {
    return isTagged(this.error, tag) ? f(this.error) : new Err(this.error as Exclude<E, { readonly type: K }>)
  }

  inspect(_f: (value: T) => void): this {
    return this
  }
  inspectErr(f: (error: E) => void): this {
    f(this.error)
    return this
  }

  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): A | B {
    return handlers.err(this.error)
  }

  unwrap(): never {
    throw new UnwrapError('Called unwrap on Err', { cause: this.error })
  }
  expect(message: string): never {
    throw new UnwrapError(message, { cause: this.error })
  }
  unwrapErr(): E {
    return this.error
  }
  unwrapOr<U>(fallback: U): T | U {
    return fallback
  }
  unwrapOrElse<U>(f: (error: E) => U): T | U {
    return f(this.error)
  }

  toJSON(): ResultJSON<T, E> {
    return { ok: false, error: this.error }
  }

  /** `yield* err` inside `Result.gen` hands this Err to the driver, which stops the generator. */
  *[Symbol.iterator](): Generator<Err<never, E>, never> {
    yield new Err<never, E>(this.error)
    throw new Error('Result.gen: generator was resumed after yielding an Err')
  }
}

// Non-enumerable prototype property: no per-instance cost, invisible to JSON / console / spread.
for (const C of [Ok, Err]) Object.defineProperty(C.prototype, BRAND, { value: true })

// ---------- constructors ----------

export function ok<E = never>(): Result<void, E>
export function ok<T, E = never>(value: T): Result<T, E>
export function ok<T, E>(value?: T): Result<T | undefined, E> {
  return new Ok(value)
}

/** `const E`: literal types survive without `as const`, e.g. err({ type: "NotFound" }) keeps "NotFound". */
export function err<const E, T = never>(error: E): Result<T, E> {
  return new Err(error)
}

// ---------- assertions & guards ----------

/** Assertion: throws `UnwrapError` (error as `cause`) unless `r` is Ok; afterwards `r` is narrowed. */
export function assertOk<T, E>(r: Result<T, E>, message = 'Expected Ok, got Err'): asserts r is Ok<T, E> {
  if (r.isErr()) throw new UnwrapError(message, { cause: r.error })
}

/** Assertion: throws `UnwrapError` (value as `cause`) unless `r` is Err; afterwards `r` is narrowed. */
export function assertErr<T, E>(r: Result<T, E>, message = 'Expected Err, got Ok'): asserts r is Err<T, E> {
  if (r.isOk()) throw new UnwrapError(message, { cause: r.value })
}

/** Guard for untrusted input (JSON.parse, postMessage): checks the shape only, not T or E. */
export function isResultJSON(value: unknown): value is ResultJSON<unknown, unknown> {
  if (typeof value !== 'object' || value === null || !('ok' in value)) return false
  return value.ok === true ? 'value' in value : value.ok === false && 'error' in value
}

// ---------- tagged errors ----------

/**
 * Exhaustive match on a tagged union: one handler per `type`, each receiving the narrowed member.
 * A missing handler is a compile error; the result is the union of the handlers' return types.
 */
export function matchTag<
  E extends { readonly type: PropertyKey },
  H extends { readonly [K in E['type']]: (error: ByTag<E, K>) => unknown },
>(error: E, handlers: H): ReturnType<H[E['type']]> {
  const handler = handlers[error.type as E['type']] as (error: E) => ReturnType<H[E['type']]>
  return handler(error)
}

// ---------- interop with throwing code ----------

// Error.isError (ES2026) also recognizes Errors from other realms (vm, iframes).
// Runtimes without it (older browsers) fall back to instanceof.
const isError: (value: unknown) => value is Error =
  typeof Error.isError === 'function'
    ? (value): value is Error => Error.isError(value)
    : (value): value is Error => value instanceof Error

const toError = (e: unknown): Error => (isError(e) ? e : new Error(String(e), { cause: e }))

function tryCatch<T>(f: () => T): Result<T>
function tryCatch<T, E>(f: () => T, onThrow: (thrown: unknown) => E): Result<T, E>
function tryCatch<T, E>(f: () => T, onThrow: (thrown: unknown) => E | Error = toError): Result<T, E | Error> {
  try {
    return new Ok(f())
  } catch (thrown) {
    return new Err(onThrow(thrown))
  }
}

function fromAsync<T>(f: () => T | PromiseLike<T>): AsyncResult<Awaited<T>>
function fromAsync<T, E>(f: () => T | PromiseLike<T>, onReject: (thrown: unknown) => E): AsyncResult<Awaited<T>, E>
function fromAsync<T, E>(
  f: () => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E | Error = toError,
): AsyncResult<Awaited<T>, E | Error> {
  // Same semantics as Promise.try (ES2025) without requiring it: the executor runs f
  // synchronously, so a throw before the first await becomes a rejection instead of escaping.
  return new Promise<Awaited<T>>(resolve => resolve(f() as Awaited<T> | PromiseLike<Awaited<T>>)).then(
    value => new Ok(value),
    (thrown: unknown) => new Err(onReject(thrown)),
  )
}

/**
 * Lift a throwing function into one returning Result, keeping its parameter list.
 * Generic or overloaded functions are lifted at their last signature; wrap a typed arrow if that matters.
 * @example const parseJson = Result.wrap((text: string): unknown => JSON.parse(text));
 */
function wrap<A extends readonly unknown[], T>(f: (...args: A) => T): (...args: A) => Result<T>
function wrap<A extends readonly unknown[], T, E>(
  f: (...args: A) => T,
  onThrow: (thrown: unknown) => E,
): (...args: A) => Result<T, E>
function wrap<A extends readonly unknown[], T, E>(
  f: (...args: A) => T,
  onThrow: (thrown: unknown) => E | Error = toError,
): (...args: A) => Result<T, E | Error> {
  return (...args) => tryCatch(() => f(...args), onThrow)
}

/** Async counterpart of `wrap`: the returned function never rejects. */
function wrapAsync<A extends readonly unknown[], T>(
  f: (...args: A) => T | PromiseLike<T>,
): (...args: A) => AsyncResult<Awaited<T>>
function wrapAsync<A extends readonly unknown[], T, E>(
  f: (...args: A) => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E,
): (...args: A) => AsyncResult<Awaited<T>, E>
function wrapAsync<A extends readonly unknown[], T, E>(
  f: (...args: A) => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E | Error = toError,
): (...args: A) => AsyncResult<Awaited<T>, E | Error> {
  return (...args) => fromAsync(() => f(...args), onReject)
}

// ---------- collections ----------

type AnyResult = Result<unknown, unknown>

/**
 * First Err wins; otherwise Ok of all values, in the input's shape:
 * tuple → tuple, iterable → array, record → record.
 */
function all<const R extends readonly AnyResult[]>(
  results: R,
): Result<{ -readonly [K in keyof R]: OkOf<R[K]> }, ErrOf<R[number]>>
function all<T, E>(results: Iterable<Result<T, E>>): Result<T[], E>
function all<const R extends Readonly<Record<string, AnyResult>>>(
  results: R,
): Result<{ -readonly [K in keyof R]: OkOf<R[K]> }, ErrOf<R[keyof R]>>
function all(results: Iterable<AnyResult> | Readonly<Record<string, AnyResult>>): AnyResult {
  if (Symbol.iterator in results) {
    const values: unknown[] = []
    for (const r of results) {
      if (r.isErr()) return new Err(r.error)
      values.push(r.value)
    }
    return new Ok(values)
  }
  const record: Record<string, unknown> = {}
  for (const [key, r] of Object.entries(results)) {
    if (r.isErr()) return new Err(r.error)
    record[key] = r.value
  }
  return new Ok(record)
}

// ---------- generators (do-notation) ----------

const INTERRUPTED_CLEANUP =
  'Result.gen: the generator yielded again while closing (yield* inside finally?); cleanup did not finish'

/**
 * Do-notation for Results. Inside the generator, `const x = yield* result` unwraps an Ok,
 * or stops the generator and makes `gen` return that Err.
 *
 * On early exit the generator is closed with `return()`, so `finally` blocks run and every
 * `using` declaration in it is disposed (in reverse order) before `gen` returns.
 * Exceptions thrown by the body are not caught: they are defects, not Errs.
 * Do not `yield*` inside `finally`: cleanup would be suspended, so `gen` throws instead.
 */
function gen<Y extends Err<never, unknown>, R extends AnyResult>(
  body: () => Generator<Y, R>,
): Result<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = body()
  const step = it.next()
  if (step.done) return step.value as Result<OkOf<R>, ErrOf<R>>
  if (!it.return(undefined as never).done) throw new Error(INTERRUPTED_CLEANUP)
  return step.value as Err<OkOf<R>, ErrOf<Y>>
}

/**
 * Async do-notation: like `gen`, but the body is an async generator, so it can
 * `yield* await asyncResult` and use `await using` (Symbol.asyncDispose).
 * Async disposal finishes before the returned promise settles.
 */
async function genAsync<Y extends Err<never, unknown>, R extends AnyResult>(
  body: () => AsyncGenerator<Y, R>,
): AsyncResult<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = body()
  const step = await it.next()
  if (step.done) return step.value as Result<OkOf<R>, ErrOf<R>>
  if (!(await it.return(undefined as never)).done) throw new Error(INTERRUPTED_CLEANUP)
  return step.value as Err<OkOf<R>, ErrOf<Y>>
}

/** Same name as the `Result` type: usable as a type and as a value namespace. */
export const Result = {
  ok,
  err,
  is: (value: unknown): value is AnyResult => value instanceof Ok || value instanceof Err,
  isJSON: isResultJSON,
  /**
   * Rebuild a Result from its plain form. The shape is validated (TypeError if malformed);
   * the payload types are the caller's claim: validate `value` / `error` yourself if untrusted.
   */
  fromJSON: <T, E>(json: ResultJSON<T, E>): Result<T, E> => {
    if (!isResultJSON(json))
      throw new TypeError('Result.fromJSON: expected { ok: true, value } or { ok: false, error }')
    return json.ok ? new Ok(json.value) : new Err(json.error)
  },
  isTagged,
  try: tryCatch,
  fromAsync,
  wrap,
  wrapAsync,
  all,
  matchTag,
  gen,
  genAsync,
} as const
