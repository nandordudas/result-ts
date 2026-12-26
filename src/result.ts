/**
 * Result<T, E>: a value that is either a success (`Ok<T>`) or an expected failure (`Err<E>`).
 *
 * - Expected failures (validation, not found, network) → return `Err`.
 * - Bugs / invariant violations → keep throwing. `Result.gen` and the combinators do not catch them.
 *
 * Tagged errors: errors shaped `{ type: "SomeTag", ... }` get `catchTag` / `matchTag` support.
 *
 * Erasable syntax only: runs directly with Node's type stripping, no build step.
 *
 * @module
 */
import * as defaults from './messages.ts'

/** A success (`Ok<T>`) or an expected failure (`Err<E>`). Check `r.ok` to narrow it, or call the methods directly. */
export type Result<T, E = Error> = Ok<T, E> | Err<T, E>

/** A Promise of a Result: the return type of async functions that can fail. Wrap in `ResultPromise` to chain. */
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

/**
 * Discriminant values of a tagged error union (`{ type: K }`); `never` for untagged errors.
 * `Key` selects another field.
 */
export type TagOf<E, Key extends PropertyKey = 'type'> = E extends { readonly [P in Key]: infer K extends PropertyKey }
  ? K
  : never
/** The member(s) of a tagged union with discriminant `K`. `Key` selects another field. */
export type ByTag<E, K, Key extends PropertyKey = 'type'> = Extract<E, { readonly [P in Key]: K }>
/** The other members: what is left of the union once `K` has been handled. */
type WithoutTag<E, K, Key extends PropertyKey = 'type'> = Exclude<E, { readonly [P in Key]: K }>

/** Texts of the errors this library throws, for `setMessages`. The defaults are in the `/messages` entry. */
export type Messages = { readonly [K in keyof typeof defaults]: (typeof defaults)[K] }

let custom: Partial<Messages> = {}

/**
 * Replaces the texts of the errors this library throws. Messages left out keep their default, and every
 * call starts from the defaults: `setMessages({})` restores them.
 * The map is global to this copy of the module: set it once, in the application, not in a library.
 * @example setMessages({ unwrap: 'Unexpected failure', matchTag: tag => `Unhandled case ${tag}` })
 * @example setMessages(await import('./my-messages.ts')) // a module with the same export names
 */
export function setMessages(messages: Partial<Messages>): void {
  custom = { ...messages }
}

/** Thrown by `unwrap`, `expect` and `unwrapErr`. The unexpected payload is in `cause`. */
export class UnwrapError extends Error {}
// On the prototype like the built-in errors: not an own enumerable key that loggers print as an extra field.
UnwrapError.prototype.name = 'UnwrapError'

const hasTag = (key: PropertyKey, value: unknown, tag: unknown): boolean =>
  typeof value === 'object' && value !== null && (value as Record<PropertyKey, unknown>)[key] === tag

/** Type guard: `value` is a tagged object with discriminant `tag`. Narrows a tagged union to that member. */
export function isTagged<E, K extends TagOf<E>>(value: E, tag: K): value is ByTag<E, K> {
  return hasTag('type', value, tag)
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
 * Results are immutable: a method that passes a result through returns the same instance
 * (only the phantom type parameter changes) instead of allocating a copy.
 */
interface ResultApi<T, E> extends Iterable<Err<never, E>, T> {
  readonly ok: boolean
  isOk(): this is Ok<T, E>
  isErr(): this is Err<T, E>
  map<U>(f: (value: T) => U): Result<U, E>
  mapErr<const F>(f: (error: E) => F): Result<T, F>
  andThen<U, F>(f: (value: T) => Result<U, F>): Result<U, E | F>
  orElse<U, F>(f: (error: E) => Result<U, F>): Result<T | U, F>
  catchTag<K extends TagOf<E>, U, F = never>(
    tag: K,
    f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, WithoutTag<E, K> | F>
  inspect(f: (value: T) => void): this
  inspectErr(f: (error: E) => void): this
  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): A | B
  unwrap(): T
  expect(message: string): T
  unwrapErr(): E
  unwrapOr<U>(fallback: U): T | U
  unwrapOrElse<U>(f: (error: E) => U): T | U
  toJSON(): ResultJSON<T, E>
}

/** The success case of a `Result`, holding `value`. Usually created with `ok(value)`. */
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

  mapErr<const F>(_f: (error: E) => F): Result<T, F> {
    return this as unknown as Ok<T, F>
  }

  andThen<U, F>(f: (value: T) => Result<U, F>): Result<U, E | F> {
    return f(this.value)
  }

  orElse<U, F>(_f: (error: E) => Result<U, F>): Result<T | U, F> {
    return this as unknown as Ok<T, F>
  }

  catchTag<K extends TagOf<E>, U, F = never>(
    _tag: K,
    _f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, WithoutTag<E, K> | F> {
    return this as unknown as Ok<T, F>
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
    throw new UnwrapError(custom.unwrapErr ?? defaults.unwrapErr, { cause: this.value })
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

/** The failure case of a `Result`, holding `error`. Usually created with `err(error)`. */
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
    return this as unknown as Err<U, E>
  }

  mapErr<const F>(f: (error: E) => F): Result<T, F> {
    return new Err(f(this.error))
  }

  andThen<U, F>(_f: (value: T) => Result<U, F>): Result<U, E | F> {
    return this as unknown as Err<U, E>
  }

  orElse<U, F>(f: (error: E) => Result<U, F>): Result<T | U, F> {
    return f(this.error)
  }

  catchTag<K extends TagOf<E>, U, F = never>(
    tag: K,
    f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, WithoutTag<E, K> | F> {
    return isTagged(this.error, tag) ? f(this.error) : (this as unknown as Err<T, WithoutTag<E, K>>)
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
    throw new UnwrapError(custom.unwrap ?? defaults.unwrap, { cause: this.error })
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
    yield this as unknown as Err<never, E>
    throw new Error('Result.gen: generator was resumed after yielding an Err')
  }
}

// Non-enumerable prototype property: no per-instance cost, invisible to JSON / console / spread.
for (const C of [Ok, Err]) Object.defineProperty(C.prototype, BRAND, { value: true })

// ---------- constructors ----------

/** A successful Result without a value, for functions that return nothing. */
export function ok<E = never>(): Result<void, E>
/**
 * A successful Result holding `value`.
 * @example const user = ok({ id: 1, name: 'Ada' })
 */
export function ok<T, E = never>(value: T): Result<T, E>
export function ok<T, E>(value?: T): Result<T | undefined, E> {
  return new Ok(value)
}

/** `const E`: literal types survive without `as const`, e.g. err({ type: "NotFound" }) keeps "NotFound". Error mappers do the same. */
export function err<const E, T = never>(error: E): Result<T, E> {
  return new Err(error)
}

// ---------- assertions & guards ----------

/** Assertion: throws `UnwrapError` (error as `cause`) unless `r` is Ok; afterwards `r` is narrowed. */
export function assertOk<T, E>(r: Result<T, E>, message = custom.assertOk ?? defaults.assertOk): asserts r is Ok<T, E> {
  if (r.isErr()) throw new UnwrapError(message, { cause: r.error })
}

/** Assertion: throws `UnwrapError` (value as `cause`) unless `r` is Err; afterwards `r` is narrowed. */
export function assertErr<T, E>(
  r: Result<T, E>,
  message = custom.assertErr ?? defaults.assertErr,
): asserts r is Err<T, E> {
  if (r.isOk()) throw new UnwrapError(message, { cause: r.value })
}

/**
 * Guard for untrusted input (JSON.parse, postMessage): checks the shape only, not T or E.
 * Own properties only, so a polluted prototype cannot supply `ok`, `value` or `error`.
 */
export function isResultJSON(value: unknown): value is ResultJSON<unknown, unknown> {
  if (typeof value !== 'object' || !value) return false
  const { ok } = value as { ok?: unknown }
  return typeof ok === 'boolean' && ['ok', ok ? 'value' : 'error'].every(key => Object.hasOwn(value, key))
}

// ---------- tagged errors ----------

// Own handlers only: a tag the types did not foresee (untrusted data) must not reach
// Object.prototype members such as `constructor` or `toString`.
function dispatch<R>(error: unknown, tag: PropertyKey, handlers: object): R {
  // JSON.stringify quotes the tag: no log injection.
  if (!Object.hasOwn(handlers, tag)) {
    const text = custom.matchTag ?? defaults.matchTag
    throw new TypeError(text(JSON.stringify(String(tag))))
  }
  return ((handlers as Record<PropertyKey, unknown>)[tag] as (error: unknown) => R)(error)
}

/**
 * Exhaustive match on a tagged union: one handler per `type`, each receiving the narrowed member.
 * A missing handler is a compile error (and a `TypeError` at runtime, for data that lied about its type);
 * the result is the union of the handlers' return types.
 */
export function matchTag<
  E extends { readonly type: PropertyKey },
  H extends { readonly [K in E['type']]: (error: ByTag<E, K>) => unknown },
>(error: E, handlers: H): ReturnType<H[E['type']]> {
  return dispatch(error, error.type, handlers)
}

/** What `taggedBy(key)` returns: the tag helpers, reading `Key` instead of `type`. */
interface TagHelpers<Key extends PropertyKey> {
  readonly isTagged: <E, K extends TagOf<E, Key>>(value: E, tag: K) => value is ByTag<E, K, Key>
  readonly matchTag: <
    E extends { readonly [P in Key]: PropertyKey },
    H extends { readonly [K in E[Key]]: (error: ByTag<E, K, Key>) => unknown },
  >(
    error: E,
    handlers: H,
  ) => ReturnType<H[E[Key]]>
  /** Function form of the `catchTag` method, reading `key` instead of `type`. */
  readonly catchTag: <T, E, K extends TagOf<E, Key>, U, F = never>(
    r: Result<T, E>,
    tag: K,
    f: (error: ByTag<E, K, Key>) => Result<U, F>,
  ) => Result<T | U, WithoutTag<E, K, Key> | F>
}

/**
 * Tag helpers for unions discriminated by another field than `type`, e.g. `_tag` or `kind`.
 * @example const { isTagged, matchTag, catchTag } = taggedBy('_tag')
 */
export function taggedBy<Key extends PropertyKey>(key: Key): TagHelpers<Key> {
  // Parameter types come from TagHelpers: repeating its generics here would not be assignable to it.
  return {
    isTagged: ((value, tag) => hasTag(key, value, tag)) as TagHelpers<Key>['isTagged'],
    matchTag: (error, handlers) => dispatch(error, error[key], handlers),
    catchTag: (r, tag, f) => (!r.ok && hasTag(key, r.error, tag) ? f(r.error as never) : (r as never)),
  }
}

// ---------- interop with throwing code ----------

// Error.isError (ES2026) also recognizes Errors from other realms (vm, iframes).
// Runtimes without it (older browsers) fall back to instanceof.
const isError: (value: unknown) => value is Error =
  typeof Error.isError === 'function'
    ? (value): value is Error => Error.isError(value)
    : (value): value is Error => value instanceof Error

// String() throws for a null-prototype object or a throwing toString; the default mapper must never throw.
function describe(thrown: unknown): string {
  try {
    return String(thrown)
  } catch {
    return 'Non-Error value thrown'
  }
}

const toError = (e: unknown): Error => (isError(e) ? e : new Error(describe(e), { cause: e }))

/**
 * Runs `f` and turns a throw into an Err. Also available as `Result.try`.
 * A thrown value that is not an Error is wrapped in one, with the original as `cause`.
 */
export function tryCatch<T>(f: () => T): Result<T>
/**
 * Runs `f` and turns a throw into an Err holding what `onThrow` returns.
 * @example const json = tryCatch((): unknown => JSON.parse(text), () => ({ type: 'InvalidJson' }))
 */
export function tryCatch<T, const E>(f: () => T, onThrow: (thrown: unknown) => E): Result<T, E>
export function tryCatch<T, E>(f: () => T, onThrow: (thrown: unknown) => E | Error = toError): Result<T, E | Error> {
  try {
    return new Ok(f())
  } catch (thrown) {
    return new Err(onThrow(thrown))
  }
}

/**
 * Runs `f` and turns a throw or rejection into an Err; the returned promise does not reject.
 * A thrown value that is not an Error is wrapped in one, with the original as `cause`.
 */
export function fromAsync<T>(f: () => T | PromiseLike<T>): AsyncResult<Awaited<T>>
/**
 * Runs `f` and turns a throw or rejection into an Err holding what `onReject` returns.
 * @example const response = await fromAsync(() => fetch(url), cause => ({ type: 'Network', cause }))
 */
export function fromAsync<T, const E>(
  f: () => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E,
): AsyncResult<Awaited<T>, E>
export function fromAsync<T, E>(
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
 * Lift a throwing function into one returning Result, keeping its parameter list and `this`.
 * Generic or overloaded functions are lifted at their last signature; wrap a typed arrow if that matters.
 * @example const parseJson = Result.wrap((text: string): unknown => JSON.parse(text));
 */
export function wrap<A extends readonly unknown[], T>(f: (...args: A) => T): (...args: A) => Result<T>
/** Like `wrap(f)`, with `onThrow` mapping the thrown value to the error. */
export function wrap<A extends readonly unknown[], T, const E>(
  f: (...args: A) => T,
  onThrow: (thrown: unknown) => E,
): (...args: A) => Result<T, E>
export function wrap<A extends readonly unknown[], T, E>(
  f: (...args: A) => T,
  onThrow: (thrown: unknown) => E | Error = toError,
): (...args: A) => Result<T, E | Error> {
  // A function expression, not an arrow: `this` is forwarded, so wrapped methods keep working.
  return function (this: unknown, ...args) {
    return tryCatch(() => f.call(this, ...args), onThrow)
  }
}

/** Async counterpart of `wrap`: the returned function never rejects. */
export function wrapAsync<A extends readonly unknown[], T>(
  f: (...args: A) => T | PromiseLike<T>,
): (...args: A) => AsyncResult<Awaited<T>>
/** Like `wrapAsync(f)`, with `onReject` mapping the thrown or rejected value to the error. */
export function wrapAsync<A extends readonly unknown[], T, const E>(
  f: (...args: A) => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E,
): (...args: A) => AsyncResult<Awaited<T>, E>
export function wrapAsync<A extends readonly unknown[], T, E>(
  f: (...args: A) => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E | Error = toError,
): (...args: A) => AsyncResult<Awaited<T>, E | Error> {
  return function (this: unknown, ...args) {
    return fromAsync(() => f.call(this, ...args), onReject)
  }
}

// ---------- collections ----------

type AnyResult = Result<unknown, unknown>

/**
 * First Err wins; otherwise Ok of all values, in the input's shape:
 * tuple → tuple, iterable → array, record → record.
 */
export function all<const R extends readonly AnyResult[]>(
  results: R,
): Result<{ -readonly [K in keyof R]: OkOf<R[K]> }, ErrOf<R[number]>>
/** Any iterable of Results → a Result of an array. Stops at the first Err. */
export function all<T, E>(results: Iterable<Result<T, E>>): Result<T[], E>
/**
 * A record of Results → a Result of a record with the same keys.
 * @example const user = all({ id: parseId(raw.id), name: parseName(raw.name) })
 */
export function all<R extends Readonly<Record<string, AnyResult>>>(
  results: R,
): Result<{ -readonly [K in keyof R]: OkOf<R[K]> }, ErrOf<R[keyof R]>>
export function all(results: Iterable<AnyResult> | Readonly<Record<string, AnyResult>>): AnyResult {
  if (Symbol.iterator in results) return allOf(results)
  const entries: [string, unknown][] = Object.entries(results)
  for (const entry of entries) {
    const r = entry[1] as AnyResult
    if (r.isErr()) return r
    entry[1] = r.value
  }
  // fromEntries defines properties: a "__proto__" key stays a key instead of replacing the prototype.
  return new Ok(Object.fromEntries(entries))
}

function allOf(results: Iterable<AnyResult>): AnyResult {
  const values: unknown[] = []
  for (const r of results) {
    if (r.isErr()) return r
    values.push(r.value)
  }
  return new Ok(values)
}

// ---------- generators (do-notation) ----------

/**
 * Do-notation for Results. Inside the generator, `const x = yield* result` unwraps an Ok,
 * or stops the generator and makes `gen` return that Err.
 *
 * On early exit the generator is closed with `return()`, so `finally` blocks run and every
 * `using` declaration in it is disposed (in reverse order) before `gen` returns.
 * Exceptions thrown by the body are not caught: they are defects, not Errs.
 * Do not `yield*` inside `finally`: cleanup would be suspended, so `gen` throws instead.
 */
export function gen<Y extends Err<never, unknown>, R extends AnyResult>(
  body: () => Generator<Y, R>,
): Result<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = body()
  const step = it.next()
  if (step.done) return step.value as Result<OkOf<R>, ErrOf<R>>
  if (!it.return(undefined as never).done) throw new Error(custom.gen ?? defaults.gen)
  return step.value as Err<OkOf<R>, ErrOf<Y>>
}

/**
 * Async do-notation: like `gen`, but the body is an async generator, so it can
 * `yield* await asyncResult` and use `await using` (Symbol.asyncDispose).
 * Async disposal finishes before the returned promise settles.
 */
export async function genAsync<Y extends Err<never, unknown>, R extends AnyResult>(
  body: () => AsyncGenerator<Y, R>,
): AsyncResult<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = body()
  const step = await it.next()
  if (step.done) return step.value as Result<OkOf<R>, ErrOf<R>>
  if (!(await it.return(undefined as never)).done) throw new Error(custom.gen ?? defaults.gen)
  return step.value as Err<OkOf<R>, ErrOf<Y>>
}

// ---------- async chaining ----------

type MaybeAsync<R> = R | PromiseLike<R>

/**
 * A Promise of a Result with the Result methods on it, so async steps chain without an
 * `await` per step. Callbacks may return values or promises. It is a real Promise:
 * `await` it, or return it where an `AsyncResult` is expected.
 * Like the sync methods, it never catches: a callback that throws rejects the promise.
 * @example const name = await ResultPromise.from(getUser(id)).map(user => user.name).unwrapOr('guest')
 */
export class ResultPromise<T, E = Error> extends Promise<Result<T, E>> {
  // `then` / `catch` / `finally` return plain Promises: their callbacks may resolve to anything.
  static override get [Symbol.species](): PromiseConstructor {
    return Promise
  }

  /** Wraps a Result or a Promise of one (returned as is if it already is a ResultPromise). */
  static from<R extends MaybeAsync<AnyResult>>(source: R): ResultPromise<OkOf<R>, ErrOf<R>> {
    return source instanceof ResultPromise
      ? source
      : new ResultPromise<OkOf<R>, ErrOf<R>>(resolve => resolve(source as MaybeAsync<Result<OkOf<R>, ErrOf<R>>>))
  }

  map<U>(f: (value: T) => MaybeAsync<U>): ResultPromise<Awaited<U>, E> {
    return chain(this, async r => (r.ok ? new Ok(await f(r.value)) : (r as Err<never, E>)))
  }

  mapErr<const F>(f: (error: E) => MaybeAsync<F>): ResultPromise<T, Awaited<F>> {
    return chain(this, async r => (r.ok ? (r as Ok<T, never>) : new Err(await f(r.error))))
  }

  andThen<R extends MaybeAsync<AnyResult>>(f: (value: T) => R): ResultPromise<OkOf<R>, E | ErrOf<R>> {
    return chain<T, E, OkOf<R>, E | ErrOf<R>>(this, r =>
      r.ok ? (f(r.value) as MaybeAsync<Result<OkOf<R>, ErrOf<R>>>) : (r as Err<never, E>),
    )
  }

  orElse<R extends MaybeAsync<AnyResult>>(f: (error: E) => R): ResultPromise<T | OkOf<R>, ErrOf<R>> {
    return chain<T, E, T | OkOf<R>, ErrOf<R>>(this, r =>
      r.ok ? (r as Ok<T, never>) : (f(r.error) as MaybeAsync<Result<OkOf<R>, ErrOf<R>>>),
    )
  }

  catchTag<K extends TagOf<E>, R extends MaybeAsync<AnyResult>>(
    tag: K,
    f: (error: ByTag<E, K>) => R,
  ): ResultPromise<T | OkOf<R>, WithoutTag<E, K> | ErrOf<R>> {
    return chain<T, E, T | OkOf<R>, WithoutTag<E, K> | ErrOf<R>>(this, r =>
      r.ok || !isTagged(r.error, tag)
        ? (r as Result<T, WithoutTag<E, K>>)
        : (f(r.error) as MaybeAsync<Result<OkOf<R>, ErrOf<R>>>),
    )
  }

  /** Waits for `f`: a rejection from an async callback rejects the chain instead of going unhandled. */
  inspect(f: (value: T) => unknown): ResultPromise<T, E> {
    return chain(this, async r => {
      if (r.ok) await f(r.value)
      return r
    })
  }

  /** Waits for `f`, like `inspect`. */
  inspectErr(f: (error: E) => unknown): ResultPromise<T, E> {
    return chain(this, async r => {
      if (!r.ok) await f(r.error)
      return r
    })
  }

  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): Promise<Awaited<A | B>> {
    return this.then(r => r.match(handlers)) as Promise<Awaited<A | B>>
  }

  async unwrap(): Promise<T> {
    return this.then(r => r.unwrap())
  }

  async unwrapOr<U>(fallback: U): Promise<T | Awaited<U>> {
    return this.then(r => r.unwrapOr(fallback)) as Promise<T | Awaited<U>>
  }

  async unwrapOrElse<U>(f: (error: E) => U): Promise<T | Awaited<U>> {
    return this.then(r => r.unwrapOrElse(f)) as Promise<T | Awaited<U>>
  }
}

// A module function, not a method: a `private` method would still be a public `next` at runtime.
function chain<T, E, U, F>(
  source: Promise<Result<T, E>>,
  f: (r: Result<T, E>) => MaybeAsync<Result<U, F>>,
): ResultPromise<U, F> {
  return ResultPromise.from(source.then(f) as Promise<Result<U, F>>)
}

// ---------- namespace ----------

/** Ok or Err (brand-based, so it also recognizes instances from another copy of this module). */
export const isResult = (value: unknown): value is AnyResult => value instanceof Ok || value instanceof Err

/**
 * Rebuild a Result from its plain form. The shape is validated (TypeError if malformed);
 * the payload types are the caller's claim: validate `value` / `error` yourself if untrusted.
 */
export function fromJSON<T, E>(json: ResultJSON<T, E>): Result<T, E> {
  if (!isResultJSON(json)) throw new TypeError(custom.fromJSON ?? defaults.fromJSON)
  return json.ok ? new Ok(json.value) : new Err(json.error)
}

/**
 * Same name as the `Result` type: usable as a type and as a value namespace.
 * Every member is also a standalone export; import those to let bundlers drop the rest.
 */
export const Result = {
  ok,
  err,
  is: isResult,
  isJSON: isResultJSON,
  fromJSON,
  isTagged,
  try: tryCatch,
  fromAsync,
  wrap,
  wrapAsync,
  all,
  matchTag,
  gen,
  genAsync,
  setMessages,
} as const
