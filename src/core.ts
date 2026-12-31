/**
 * What sync and async code share at runtime: `Ok` and `Err`, the brand, the tag check, thrown values and the texts in use.
 * Internal: `result.ts` decides what is public.
 *
 * @module
 */
import type { Messages } from './messages.ts'
import type { AnyResult, ByTag, ErrOf, OkOf, Result, ResultJSON, TagOf, WithoutTag } from './types.ts'

// ---------- error messages ----------

/**
 * The name under which copies of this module find each other. `Symbol.for` is shared by the whole process, so it reaches
 * duplicate installs, a bundle per route or layer, and `?query` imports. The version keeps incompatible majors apart.
 *
 * - On `Ok` and `Err` it is the brand: `instanceof` and `Result.is` keep working when two copies meet.
 * - On `globalThis` it holds the texts: an application sets them once, for every copy.
 */
const SHARED = Symbol.for('result-ts.Result@1')
const globals = globalThis as { [SHARED]?: Partial<Messages> }

/**
 * Sets the texts of the errors this library throws. Without them, an error shows its key, such as `result-ts:unwrap`.
 *
 * They apply to the whole process or page: set them in the application, not in a library. Every call starts over, so
 * `setMessages({})` is back to keys.
 * @example
 * ```ts
 * setMessages(await import('@nandordudas/result-ts/messages')) // the English texts
 * setMessages({ unwrap: 'Unexpected failure', matchTag: tag => `Unhandled case ${tag}` }) // your own
 * ```
 * @see {@linkcode Messages} for the keys
 * @see {@link https://result-ts.dev/guide/messages | Error messages} for translations
 * @since 1.4
 */
export function setMessages(messages: Partial<Messages>): void {
  globals[SHARED] = { ...messages }
}

/**
 * `text` with the tag in it. What a function returns is final: a `{tag}` in it may come from the tag itself. It becomes a
 * string here, where `textFor` catches what cannot, such as a symbol.
 */
const filled = (text: Messages[keyof Messages] | undefined, tag: string): string | undefined =>
  typeof text === 'function' ? `${text(tag) || ''}` : text?.replaceAll('{tag}', () => tag)

/**
 * The message of an error: the text set for `key`, or else the key, in the `namespace:key` form of i18n libraries.
 * Never empty, and never throws. `tag` is for `matchTag`: a function receives it, and in a string it replaces `{tag}`.
 * By default `{tag}` stands for itself, as it means nothing in the other texts.
 */
export function textFor(key: keyof Messages, tag = '{tag}'): string {
  let text
  try {
    text = filled(globals[SHARED]?.[key], tag)
  } catch {
    // Not the user's logic but the report of an error: a broken text must not replace the error it describes.
  }
  return text || `result-ts:${key}`
}

/**
 * Thrown when a Result is not the expected case: by `unwrap`, `expect`, `unwrapErr`, `assertOk` and `assertErr`. The
 * unexpected payload is in `cause`.
 * @see {@link https://result-ts.dev/guide/assertions#unwraperror | UnwrapError} when copies of this package meet
 * @since 1.0
 */
export class UnwrapError extends Error {}
// On the prototype like the built-in errors: not an own enumerable key that loggers print as an extra field.
UnwrapError.prototype.name = 'UnwrapError'

/** Whether `value` is an object whose `key` field equals `tag`. */
export const hasTag = (key: PropertyKey, value: unknown, tag: unknown): boolean =>
  typeof value === 'object' && value !== null && (value as Record<PropertyKey, unknown>)[key] === tag

/**
 * Type guard: whether `value` is an object whose `type` is `tag`. Narrows a tagged union to that member.
 * @example
 * ```ts
 * if (!r.ok && isTagged(r.error, 'NotFound')) console.log(r.error.id)
 * ```
 * @see {@linkcode Result.matchTag} to handle every tag
 * @see `taggedBy` for another field than `type`
 * @since 1.0
 */
// If `K` is a union, `false` rules out only one of its tags, and nobody knows which. A property that no value has
// then keeps TypeScript from removing all of them.
export function isTagged<E, K extends TagOf<E>>(
  value: E,
  tag: K,
): value is ByTag<E, K> &
  ([WithoutTag<{ readonly type: K }, K>] extends [never] ? unknown : { readonly '(one of several tags)': never }) {
  return hasTag('type', value, tag)
}

type Branded = { readonly [SHARED]?: unknown; readonly ok?: unknown }

/** Brand check behind `instanceof Ok` / `instanceof Err`. Not two `hasTag` calls: fixed keys are twice as fast. */
const branded = (value: unknown, ok: boolean): boolean =>
  typeof value === 'object' && value !== null && (value as Branded)[SHARED] === true && (value as Branded).ok === ok

/**
 * Shared surface of Ok and Err. `implements` keeps both classes in sync, and identical
 * signatures are what let methods be called on the `Ok | Err` union without narrowing.
 * Results are immutable: a method that passes a result through returns the same instance
 * (only the phantom type parameter changes) instead of allocating a copy.
 *
 * `andThen`, `orElse` and `catchTag` return what the callback returns without looking at it: `ResultPromise` passes
 * callbacks that return a promise.
 *
 * Methods are documented here only, not on both classes. TypeScript 6 editors show these comments
 * on Ok, Err and the union. TypeScript 7.0 does not inherit them, and shows none on the union wherever they are.
 */
interface ResultApi<T, E> extends Iterable<Err<never, E>, T> {
  /** Discriminant: `if (r.ok)` narrows to `Ok`, otherwise to `Err`. */
  readonly ok: boolean
  /** Type guard for `Ok`, e.g. as a filter callback. Same check as `r.ok`. */
  isOk(): this is Ok<T, E>
  /** Type guard for `Err`. Same check as `!r.ok`. */
  isErr(): this is Err<T, E>
  /**
   * Transforms the value; an `Err` passes through.
   * @example
   * ```ts
   * ok(2).map(n => n * 2) // Ok(4)
   * ```
   */
  map<U>(f: (value: T) => U): Result<U, E>
  /**
   * Transforms the error; an `Ok` passes through. Literal types are kept, as in {@linkcode err}.
   * @example
   * ```ts
   * r.mapErr(cause => ({ type: 'Unavailable', cause }))
   * ```
   */
  mapErr<const F>(f: (error: E) => F): Result<T, F>
  /**
   * Chains a step that can fail itself; an `Err` skips it. The error types are unioned.
   * @example
   * ```ts
   * parse(text).andThen(validate)
   * ```
   */
  andThen<U, F>(f: (value: T) => Result<U, F>): Result<U, E | F>
  /**
   * Recovers from an `Err` with another Result; an `Ok` passes through.
   * @example
   * ```ts
   * readCache(id).orElse(() => readDatabase(id))
   * ```
   */
  orElse<U, F>(f: (error: E) => Result<U, F>): Result<T | U, F>
  /**
   * Recovers from one variant of a tagged error and removes it from the error type.
   * @example
   * ```ts
   * r.catchTag('NotFound', () => ok(guest))
   * ```
   * @see `taggedBy` for another field than `type`
   */
  catchTag<K extends TagOf<E>, U, F = never>(
    tag: K,
    f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, WithoutTag<E, K> | F>
  /**
   * Recovers from one variant of a tagged error on a union of Results, such as the inferred return type of a function
   * with several `return err(…)`. It reads the types from `this`: a union has only the signatures that all its members
   * share.
   * @since 1.10
   */
  catchTag<S extends AnyResult, K extends TagOf<ErrOf<S>>, U, F = never>(
    this: S,
    tag: K,
    f: (error: ByTag<ErrOf<S>, K>) => Result<U, F>,
  ): Result<OkOf<S> | U, WithoutTag<ErrOf<S>, K> | F>
  /** Runs a side effect on the value and returns the same instance. */
  inspect(f: (value: T) => void): this
  /** Runs a side effect on the error and returns the same instance. */
  inspectErr(f: (error: E) => void): this
  /**
   * Handles both cases and returns what the matching handler returns.
   * @example
   * ```ts
   * r.match({ ok: user => user.name, err: e => e.type })
   * ```
   * @see {@linkcode Result.matchTag} to handle each kind of error
   */
  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): A | B
  /**
   * The value. Only where an `Err` would be a bug, because it throws then.
   * @throws {UnwrapError} on an `Err`, with the error as `cause`
   */
  unwrap(): T
  /**
   * Like `unwrap`, with your own message: state why an `Err` is impossible here.
   * @throws {UnwrapError} on an `Err`, with the error as `cause`
   */
  expect(message: string): T
  /**
   * The error. Mostly for tests.
   * @throws {UnwrapError} on an `Ok`, with the value as `cause`
   */
  unwrapErr(): E
  /** The value, or `fallback` on an `Err`. */
  unwrapOr<U>(fallback: U): T | U
  /** The value, or what `f` computes from the error. */
  unwrapOrElse<U>(f: (error: E) => U): T | U
  /**
   * Plain form for JSON, workers and storage; rebuild it with {@linkcode Result.fromJSON}. Called by `JSON.stringify`.
   */
  toJSON(): ResultJSON<T, E>
}

/**
 * The success case of a {@linkcode Result}, holding `value`. Usually created with {@linkcode ok}.
 * @since 1.0
 */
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
  ): Result<T | U, WithoutTag<E, K> | F>
  catchTag<S extends AnyResult, K extends TagOf<ErrOf<S>>, U, F = never>(
    this: S,
    _tag: K,
    _f: (error: ByTag<ErrOf<S>, K>) => Result<U, F>,
  ): Result<OkOf<S> | U, WithoutTag<ErrOf<S>, K> | F>
  catchTag(): AnyResult {
    return this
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
    throw new UnwrapError(textFor('unwrapErr'), { cause: this.value })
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

/**
 * The failure case of a {@linkcode Result}, holding `error`. Usually created with {@linkcode err}.
 * @since 1.0
 */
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
  ): Result<T | U, WithoutTag<E, K> | F>
  catchTag<S extends AnyResult, K extends TagOf<ErrOf<S>>, U, F = never>(
    this: S,
    tag: K,
    f: (error: ByTag<ErrOf<S>, K>) => Result<U, F>,
  ): Result<OkOf<S> | U, WithoutTag<ErrOf<S>, K> | F>
  catchTag(tag: unknown, f: (error: never) => AnyResult): AnyResult {
    return hasTag('type', this.error, tag) ? f(this.error as never) : this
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
    throw new UnwrapError(textFor('unwrap'), { cause: this.error })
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

  /**
   * `yield* err` inside `Result.gen` hands this Err to the driver, which stops the generator.
   * It must also survive being iterated to the end: Jest and Vitest do that to compare two results.
   */
  *[Symbol.iterator](): Generator<Err<never, E>, never> {
    yield this as unknown as Err<never, E>
    return undefined as never
  }
}

// Non-enumerable prototype properties: no per-instance cost, invisible to JSON / console / spread.
for (const C of [Ok, Err]) {
  Object.defineProperty(C.prototype, SHARED, { value: true })
  // Chai and Vitest format a value by calling its `inspect` method, which is something else here.
  // They look for this symbol first.
  Object.defineProperty(C.prototype, Symbol.for('chai/inspect'), { value: C.prototype.toJSON })
}

// ---------- constructors ----------

/**
 * A successful Result without a value, for functions that return nothing.
 * @since 1.0
 */
export function ok<E = never>(): Result<void, E>
/**
 * A successful Result holding `value`.
 * @example
 * ```ts
 * const user = ok({ id: 1, name: 'Ada' })
 * ```
 * @since 1.0
 */
export function ok<T, E = never>(value: T): Result<T, E>
export function ok<T, E>(value?: T): Result<T | undefined, E> {
  return new Ok(value)
}

/**
 * A failed Result holding `error`. Literal types are kept without `as const`.
 * @example
 * ```ts
 * err({ type: 'NotFound' }) // the error type keeps 'NotFound', not string
 * ```
 * @see {@link https://result-ts.dev/guide/creating#tagged-errors | Tagged errors} for the recommended shape
 * @since 1.0
 */
export function err<const E, T = never>(error: E): Result<T, E> {
  return new Err(error)
}

// ---------- thrown values ----------

/**
 * Error.isError (ES2026) also recognizes Errors from other realms (vm, iframes); older runtimes do not have it.
 * It is false for errors made without calling `Error`, such as those of `util.inherits`: `instanceof` finds these.
 */
const isError = (value: unknown): value is Error =>
  value instanceof Error || (typeof Error.isError === 'function' && Error.isError(value))

/**
 * Default mapper: an Error is kept, anything else is wrapped in one with the original as `cause`. It must never throw:
 * `instanceof` does for a revoked Proxy, `String` for a null-prototype object or a throwing toString.
 */
function toError(thrown: unknown): Error {
  let text
  try {
    if (isError(thrown)) return thrown
    text = String(thrown)
  } catch {
    text = textFor('nonError')
  }
  return new Error(text, { cause: thrown })
}

/**
 * The Err for a thrown value. Anything but a function counts as "no mapper":
 * `thunks.map(Result.try)` passes the array index as the second argument.
 */
export const caught = <E>(thrown: unknown, mapper: ((thrown: unknown) => E) | undefined): Err<never, E | Error> =>
  new Err(typeof mapper === 'function' ? mapper(thrown) : toError(thrown))

/**
 * Starts the body of `gen` or `genAsync`: called as `(body)` or as `(self, body)`.
 * The type is checked, not the number of arguments: `bodies.map(gen)` passes an index too.
 */
export const start = <G>(self: unknown, body: unknown): G =>
  typeof body === 'function' ? (body.call(self) as G) : (self as () => G)()

/**
 * Whether `value` is an Ok or an Err, from this or another copy of this package. Also available as `Result.is`.
 * @see {@linkcode Result.isJSON} for the plain form, which data from JSON or `postMessage` has
 * @since 1.2 (`Result.is` since 1.0)
 */
export const isResult = (value: unknown): value is AnyResult => value instanceof Ok || value instanceof Err
