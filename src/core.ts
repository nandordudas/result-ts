/**
 * What sync and async code share at runtime: `Ok` and `Err`, the brand, the tag check, thrown values and the error texts.
 * Internal: `result.ts` decides what is public.
 *
 * @module
 */
import * as defaults from './messages.ts'
import type { AnyResult, ByTag, Messages, Result, ResultJSON, TagOf, WithoutTag } from './types.ts'

// ---------- error messages ----------

/** The texts set by `setMessages`; importers always see the current map. Read as `custom.x ?? defaults.x`. */
// oxlint-disable-next-line import/no-mutable-exports -- only `setMessages` can assign it
export let custom: Partial<Messages> = {}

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

/** Whether `value` is an object whose `key` field equals `tag`. */
export const hasTag = (key: PropertyKey, value: unknown, tag: unknown): boolean =>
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

/** Brand check behind `instanceof Ok` / `instanceof Err`; safe for any value. */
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
   * @example ok(2).map(n => n * 2) // Ok(4)
   */
  map<U>(f: (value: T) => U): Result<U, E>
  /**
   * Transforms the error; an `Ok` passes through. Literal types are kept, as in `err`.
   * @example r.mapErr(cause => ({ type: 'Unavailable', cause }))
   */
  mapErr<const F>(f: (error: E) => F): Result<T, F>
  /**
   * Chains a step that can fail itself; an `Err` skips it. The error types are unioned.
   * @example parse(text).andThen(validate)
   */
  andThen<U, F>(f: (value: T) => Result<U, F>): Result<U, E | F>
  /** Recovers from an `Err` with another Result; an `Ok` passes through. */
  orElse<U, F>(f: (error: E) => Result<U, F>): Result<T | U, F>
  /**
   * Recovers from one variant of a tagged error and removes it from the error type.
   * @example r.catchTag('NotFound', () => ok(guest))
   */
  catchTag<K extends TagOf<E>, U, F = never>(
    tag: K,
    f: (error: ByTag<E, K>) => Result<U, F>,
  ): Result<T | U, WithoutTag<E, K> | F>
  /** Runs a side effect on the value and returns the same instance. */
  inspect(f: (value: T) => void): this
  /** Runs a side effect on the error and returns the same instance. */
  inspectErr(f: (error: E) => void): this
  /**
   * Handles both cases and returns what the matching handler returns.
   * @example r.match({ ok: user => user.name, err: e => e.type })
   */
  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): A | B
  /** The value; throws `UnwrapError` on an `Err`. Only for errors that would be a bug. */
  unwrap(): T
  /** Like `unwrap`, with your own message: state why an `Err` is impossible here. */
  expect(message: string): T
  /** The error; throws `UnwrapError` on an `Ok`. Mostly for tests. */
  unwrapErr(): E
  /** The value, or `fallback` on an `Err`. */
  unwrapOr<U>(fallback: U): T | U
  /** The value, or what `f` computes from the error. */
  unwrapOrElse<U>(f: (error: E) => U): T | U
  /** Plain form for JSON, workers and storage; rebuild it with `Result.fromJSON`. Called by `JSON.stringify`. */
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
  Object.defineProperty(C.prototype, BRAND, { value: true })
  // Chai and Vitest format a value by calling its `inspect` method, which is something else here.
  // They look for this symbol first.
  Object.defineProperty(C.prototype, Symbol.for('chai/inspect'), { value: C.prototype.toJSON })
}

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

// ---------- thrown values ----------

// Error.isError (ES2026) also recognizes Errors from other realms (vm, iframes).
// Runtimes without it (older browsers) fall back to instanceof.
const isError: (value: unknown) => value is Error =
  typeof Error.isError === 'function'
    ? (value): value is Error => Error.isError(value)
    : (value): value is Error => value instanceof Error

/**
 * Text for a thrown non-Error value.
 * String() throws for a null-prototype object or a throwing toString; the default mapper must never throw.
 */
function describe(thrown: unknown): string {
  try {
    return String(thrown)
  } catch {
    return 'Non-Error value thrown'
  }
}

/** Default mapper: an Error is kept, anything else is wrapped in one with the original as `cause`. */
const toError = (e: unknown): Error => (isError(e) ? e : new Error(describe(e), { cause: e }))

/**
 * The Err for a thrown value. Anything but a function counts as "no mapper":
 * `thunks.map(Result.try)` passes the array index as the second argument.
 */
export const caught = <E>(thrown: unknown, mapper: ((thrown: unknown) => E) | undefined): Err<never, E | Error> =>
  new Err(typeof mapper === 'function' ? mapper(thrown) : toError(thrown))

/** Ok or Err (brand-based, so it also recognizes instances from another copy of this module). */
export const isResult = (value: unknown): value is AnyResult => value instanceof Ok || value instanceof Err
