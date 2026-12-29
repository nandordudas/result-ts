/**
 * The synchronous helpers. Must not import `async.ts` (a lint rule checks it). Internal: see `result.ts`.
 *
 * @module
 */
import { caught, Err, hasTag, Ok, start, textFor, UnwrapError } from './core.ts'
import type { AnyResult, ByTag, ErrOf, OkOf, Result, ResultJSON, TagHandlers, TagOf, WithoutTag } from './types.ts'

// ---------- assertions & guards ----------

/**
 * Asserts that `r` is Ok and narrows it. For tests, and where an Err would be a bug.
 * @example
 * ```ts
 * assertOk(r)
 * console.log(r.value) // no `if` needed
 * ```
 * @throws {UnwrapError} on an Err, with the error as `cause` and `message` as its text
 * @see {@link https://result-ts.dev/guide/assertions | Assertions & guards}
 * @since 1.0
 */
export function assertOk<T, E>(r: Result<T, E>, message?: string): asserts r is Ok<T, E>
/**
 * Asserts that a union of Results is Ok and narrows it to its Oks.
 * @throws {UnwrapError} on an Err, with the error as `cause` and `message` as its text
 * @since 1.10
 */
export function assertOk<R extends AnyResult>(r: R, message?: string): asserts r is Extract<R, { readonly ok: true }>
export function assertOk(r: AnyResult, message?: string): void {
  if (!r.ok) throw new UnwrapError(message ?? textFor('assertOk'), { cause: r.error })
}

/**
 * Asserts that `r` is Err and narrows it. Mostly for tests.
 * @throws {UnwrapError} on an Ok, with the value as `cause` and `message` as its text
 * @since 1.0
 */
export function assertErr<T, E>(r: Result<T, E>, message?: string): asserts r is Err<T, E>
/**
 * Asserts that a union of Results is Err and narrows it to its Errs.
 * @throws {UnwrapError} on an Ok, with the value as `cause` and `message` as its text
 * @since 1.10
 */
export function assertErr<R extends AnyResult>(r: R, message?: string): asserts r is Extract<R, { readonly ok: false }>
export function assertErr(r: AnyResult, message?: string): void {
  if (r.ok) throw new UnwrapError(message ?? textFor('assertErr'), { cause: r.value })
}

/** The key required besides `ok`; 'ok' itself for a lone `{ ok }`, as JSON.stringify drops an undefined payload. */
const requiredKey = (json: object, key: 'value' | 'error'): string =>
  key in json || Object.keys(json).length > 1 ? key : 'ok'

/**
 * Whether untrusted data, from `JSON.parse` or `postMessage`, is the plain form of a Result. Also available as
 * `Result.isJSON`. It checks the shape only: validate `value` and `error` yourself.
 *
 * Only own properties count, so a polluted prototype cannot supply them. A lone `{ ok }` passes too: JSON drops an
 * undefined payload.
 * @example
 * ```ts
 * const data: unknown = JSON.parse(text)
 * if (isResultJSON(data)) fromJSON(data) // Result<unknown, unknown>
 * ```
 * @see {@link https://result-ts.dev/guide/serialization#receiving | Receiving} for the validation of the payload
 * @since 1.0
 */
export function isResultJSON(value: unknown): value is ResultJSON<unknown, unknown> {
  if (typeof value !== 'object' || !value) return false
  const { ok } = value as { ok?: unknown }
  const keys = ['ok', requiredKey(value, ok ? 'value' : 'error')]
  return typeof ok === 'boolean' && keys.every(key => Object.hasOwn(value, key))
}

/**
 * Rebuilds a Result from its plain form. The types of the payload are your claim: validate it yourself if it is
 * untrusted.
 * @example
 * ```ts
 * const r = fromJSON<User, NotFound>(await response.json())
 * ```
 * @throws {TypeError} if `json` has another shape; {@linkcode isResultJSON} tells without throwing
 * @since 1.2 (`Result.fromJSON` since 1.0)
 */
export function fromJSON<T, E>(json: ResultJSON<T, E>): Result<T, E>
/**
 * Rebuilds a Result from a union of plain forms, as `toJSON` returns on a union of Results.
 * @throws {TypeError} if `json` has another shape; {@linkcode isResultJSON} tells without throwing
 * @since 1.10
 */
export function fromJSON<J extends ResultJSON<unknown, unknown>>(
  json: J,
): Result<Extract<J, { readonly ok: true }>['value'], Extract<J, { readonly ok: false }>['error']>
export function fromJSON(json: ResultJSON<unknown, unknown>): AnyResult {
  if (!isResultJSON(json)) throw new TypeError(textFor('fromJSON'), { cause: json })
  return json.ok ? new Ok(json.value) : new Err(json.error)
}

// ---------- tagged errors ----------

/** The text for a tag without a handler. JSON.stringify quotes the tag: a `\n` in it cannot start a new log line. */
const unhandled = (tag: PropertyKey): string => textFor('matchTag', JSON.stringify(String(tag)))

/**
 * Calls the handler for `tag`.
 * Own handlers only: a tag the types did not foresee (untrusted data) must not reach
 * Object.prototype members such as `constructor` or `toString`, nor the `constructor` of a class of handlers.
 */
function dispatch<R>(error: unknown, tag: PropertyKey, handlers: object): R {
  if (!Object.hasOwn(handlers, tag)) throw new TypeError(unhandled(tag), { cause: error })
  return ((handlers as Record<PropertyKey, unknown>)[tag] as (error: unknown) => R)(error)
}

/**
 * Exhaustive match on a tagged union: calls the handler for the `type` of the error, with the error narrowed to that
 * member, and returns what it returns.
 *
 * A missing handler does not compile, and neither does one for a tag the error cannot have, such as a removed variant.
 * Handlers must be own properties of the object: methods of a class are not found, though they compile.
 * @example
 * ```ts
 * const status = matchTag(error, {
 *   NotFound: () => 404,
 *   Invalid: e => (e.field === 'id' ? 400 : 422),
 * })
 * ```
 * @throws {TypeError} without a handler for the tag, when the data is not what its type says
 * @see {@linkcode TagHandlers} to declare the handlers before the call
 * @see {@linkcode taggedBy} for another field than `type`
 * @see {@link https://result-ts.dev/guide/tagged-errors#matchtag | Tagged errors}
 * @since 1.0
 */
export const matchTag: TaggedBy<'type'>['matchTag'] = (error: { readonly type: PropertyKey }, handlers: object) =>
  dispatch(error, error.type, handlers)

/**
 * What {@linkcode taggedBy} returns: the tag helpers, reading `Key` instead of `type`.
 * @since 1.5
 */
export interface TaggedBy<Key extends PropertyKey> {
  /** Like {@linkcode Result.isTagged}, reading `key` instead of `type`. */
  readonly isTagged: <E, K extends TagOf<E, Key>>(
    value: E,
    tag: K,
  ) => value is ByTag<E, K, Key> &
    ([WithoutTag<{ readonly [P in Key]: K }, K, Key>] extends [never]
      ? unknown
      : { readonly '(one of several tags)': never })
  /** Like {@linkcode matchTag}, reading `key` instead of `type`. */
  readonly matchTag: {
    /** Handlers written in the call: one per tag, and none for a tag the error cannot have. */
    <E extends { readonly [P in Key]: PropertyKey }, H extends TagHandlers<E, unknown, Key>>(
      error: E,
      handlers: H & { readonly [K in Exclude<keyof H, E[Key]>]: never },
    ): ReturnType<H[E[Key]]>
    /** A table declared before the call: it may have more handlers, as when several error unions share it. */
    <E extends { readonly [P in Key]: PropertyKey }, K extends E[Key], F extends (error: never) => unknown>(
      error: E,
      handlers: TagHandlers<E, unknown, Key> & Readonly<Record<K, F>>,
    ): ReturnType<F>
    /** A table of a generic function: `E` is not known yet, so the two signatures above cannot check it. */
    <E extends { readonly [P in Key]: PropertyKey }, R>(error: E, handlers: TagHandlers<E, R, Key>): R
  }
  /** Function form of the `catchTag` method, reading `key` instead of `type`. */
  readonly catchTag: {
    /** Recovers from one variant of a tagged error and removes it from the error type. */
    <T, E, K extends TagOf<E, Key>, U, F = never>(
      r: Result<T, E>,
      tag: K,
      f: (error: ByTag<E, K, Key>) => Result<U, F>,
    ): Result<T | U, WithoutTag<E, K, Key> | F>
    /**
     * Recovers from one variant of a tagged error on a union of Results.
     * @since 1.10
     */
    <R extends AnyResult, K extends TagOf<ErrOf<R>, Key>, U, F = never>(
      r: R,
      tag: K,
      f: (error: ByTag<ErrOf<R>, K, Key>) => Result<U, F>,
    ): Result<OkOf<R> | U, WithoutTag<ErrOf<R>, K, Key> | F>
  }
}

/**
 * Tag helpers for unions discriminated by another field than `type`, e.g. `_tag` or `kind`.
 * @example
 * ```ts
 * const { isTagged, matchTag, catchTag } = taggedBy('_tag')
 * const guest = catchTag(r, 'NotFound', () => ok('guest'))
 * ```
 * @see {@link https://result-ts.dev/guide/tagged-errors#taggedby | Another discriminant}
 * @since 1.2
 */
export function taggedBy<Key extends PropertyKey>(key: Key): TaggedBy<Key> {
  // Parameter types come from TaggedBy: repeating its generics here would not be assignable to it.
  return {
    isTagged: ((value, tag) => hasTag(key, value, tag)) as TaggedBy<Key>['isTagged'],
    matchTag: (error: { readonly [P in Key]: PropertyKey }, handlers: object) => dispatch(error, error[key], handlers),
    catchTag: (r: AnyResult, tag: unknown, f: (error: never) => AnyResult): any =>
      !r.ok && hasTag(key, r.error, tag) ? f(r.error as never) : r,
  }
}

// ---------- interop with throwing code ----------

/**
 * Runs `f`: an Ok with what it returns, or an Err with what it throws. Also available as `Result.try`. A thrown value
 * that is not an Error is wrapped in one, with the original as `cause`.
 *
 * Not for a function that returns a promise: its rejection is not caught. Use {@linkcode Result.fromAsync}.
 * @example
 * ```ts
 * const url = tryCatch(() => new URL(text)) // Result<URL, Error>
 * ```
 * @see {@linkcode wrap} for a function you call more than once
 * @see {@link https://result-ts.dev/guide/interop | Wrapping throwing code}
 * @since 1.2 (`Result.try` since 1.0)
 */
export function tryCatch<T>(f: () => T): Result<T>
/**
 * Runs `f`: an Ok with what it returns, or an Err with what `onThrow` makes of the thrown value. `onThrow` receives
 * bugs too: rethrow what you do not expect.
 * @example
 * ```ts
 * const json = tryCatch(
 *   (): unknown => JSON.parse(text),
 *   () => ({ type: 'InvalidJson' }),
 * )
 * ```
 * @see {@link https://result-ts.dev/guide/interop#mapping-only-what-you-expect | Mapping only what you expect}
 * @since 1.2 (`Result.try` since 1.0)
 */
export function tryCatch<T, const E>(f: () => T, onThrow: (thrown: unknown) => E): Result<T, E>
export function tryCatch<T, E>(f: () => T, onThrow?: (thrown: unknown) => E): Result<T, E | Error> {
  try {
    return new Ok(f())
  } catch (thrown) {
    return caught(thrown, onThrow)
  }
}

/**
 * Turns a function that throws into one that returns a Result, with the same parameters and `this`.
 *
 * In a class, assign it to a field. As a decorator it hides the Err: `@wrap` cannot change the type of a method, and
 * still compiles on one that returns `void` or `unknown`.
 *
 * A generic function stays generic. An overloaded one keeps only its last signature: wrap an arrow function to choose
 * another.
 * @example
 * ```ts
 * const parseJson = wrap((text: string): unknown => JSON.parse(text))
 * parseJson('{') // Err(SyntaxError)
 * ```
 * @example
 * ```ts
 * class Store {
 *   readonly save = wrap((text: string): void => this.write(text))
 * }
 * ```
 * @see {@linkcode tryCatch} for a single call
 * @see {@linkcode Result.wrapAsync} for a function that returns a promise
 * @see {@link https://result-ts.dev/guide/interop#wrap-method | Methods of a class}
 * @since 1.2 (`Result.wrap` since 1.0)
 */
export function wrap<A extends readonly unknown[], T, This = unknown>(
  f: (this: This, ...args: A) => T,
): (this: This, ...args: A) => Result<T>
/**
 * Turns a function that throws into one that returns a Result, whose error is what `onThrow` makes of the thrown value.
 * `onThrow` receives bugs too: rethrow what you do not expect.
 * @example
 * ```ts
 * const parseJson = wrap(
 *   (text: string): unknown => JSON.parse(text),
 *   () => ({ type: 'InvalidJson' }),
 * )
 * ```
 * @since 1.2 (`Result.wrap` since 1.0)
 */
export function wrap<A extends readonly unknown[], T, const E, This = unknown>(
  f: (this: This, ...args: A) => T,
  onThrow: (thrown: unknown) => E,
): (this: This, ...args: A) => Result<T, E>
export function wrap<A extends readonly unknown[], T, E, This = unknown>(
  f: (this: This, ...args: A) => T,
  onThrow?: (thrown: unknown) => E,
): (this: This, ...args: A) => Result<T, E | Error> {
  // A function expression, not an arrow: `this` is forwarded, so wrapped methods keep working.
  return function (this: This, ...args) {
    return tryCatch(() => f.call(this, ...args), onThrow!)
  }
}

// ---------- collections ----------

/**
 * Collects the values of a tuple or an array of Results, or returns the first Err. A tuple keeps the type of each
 * position.
 * @example
 * ```ts
 * const user = all([parseId(raw.id), parseName(raw.name)]) // Ok([id, name]), or the first Err
 * ```
 * @see {@link https://result-ts.dev/guide/collections | Collections}, also for how to collect every error
 * @since 1.2 (`Result.all` since 1.0)
 */
// Not `AnyResult[]`: as the context of an inline `ok(1)` or `err(e)`, it infers their other type as `unknown`.
export function all<const R extends readonly { isOk(): boolean; readonly ok: boolean }[]>(
  results: R,
): Result<{ -readonly [K in keyof R]: OkOf<R[K]> }, ErrOf<R[number]>>
/**
 * Collects the values of any iterable of Results in an array, or returns the first Err and reads no further. A Result
 * is iterable itself: `all(r)` does not compile, as it is a mistake for `all([r])`.
 * @since 1.2 (`Result.all` since 1.0)
 */
export function all<T, E>(results: Iterable<Result<T, E>> & { readonly isOk?: never }): Result<T[], E>
/**
 * Collects the values of an iterable whose items are a union of Results, or returns the first Err and reads no further.
 * @since 1.10
 */
export function all<R extends AnyResult>(results: Iterable<R> & { readonly isOk?: never }): Result<OkOf<R>[], ErrOf<R>>
/**
 * Collects the values of a record of Results under the same keys, or returns the first Err. Only its own enumerable
 * string keys count, as for `Object.entries`.
 * @example
 * ```ts
 * const user = all({ id: parseId(raw.id), name: parseName(raw.name) }) // Ok({ id, name }), or the first Err
 * ```
 * @since 1.2 (`Result.all` since 1.0)
 */
export function all<R extends Readonly<Record<string, AnyResult>>>(
  results: R,
): Result<{ -readonly [K in keyof R as K extends symbol ? never : K]: OkOf<R[K]> }, ErrOf<R[keyof R]>>
/**
 * Collects the values of a record whose type is an interface or has optional keys. An optional key may be missing or
 * undefined.
 * @since 1.10
 */
// Not the only signature for records: in a generic function `R` is not known yet, so its check for functions fails.
export function all<R extends object & { readonly [K in keyof R]: AnyResult }>(
  results: R & (R extends (...args: never) => unknown ? never : unknown),
): Result<{ -readonly [K in keyof R as K extends symbol ? never : K]: OkOf<R[K]> }, ErrOf<R[keyof R]>>
export function all(results: Iterable<AnyResult> | Readonly<Record<string, AnyResult>>): AnyResult {
  if (Symbol.iterator in results) return allOf(results)
  const entries: [string, unknown][] = Object.entries(results)
  for (const entry of entries) {
    const r = entry[1] as AnyResult | undefined
    if (!r) continue // an optional key
    if (r.isErr()) return r
    entry[1] = r.value
  }
  // fromEntries defines properties: a "__proto__" key stays a key instead of replacing the prototype.
  return new Ok(Object.fromEntries(entries))
}

/** `all` for iterables. Leaving the loop early also closes the iterator. */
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
 * Do-notation with `self` as the `this` of the body, because a generator cannot be an arrow function. The rest is as in
 * `gen(body)`.
 * @example
 * ```ts
 * class Teams {
 *   rename(id: string, name: string): Result<Team, NotFound> {
 *     return gen(this, function* () {
 *       const team = yield* this.find(id)
 *       return ok({ ...team, name })
 *     })
 *   }
 * }
 * ```
 * @see {@link https://result-ts.dev/guide/generators#this | `this` in a class method}
 * @since 1.9
 */
export function gen<This, Y extends Err<never, unknown>, R extends AnyResult>(
  self: This,
  body: (this: This) => Generator<Y, R>,
): Result<OkOf<R>, ErrOf<Y> | ErrOf<R>>
/**
 * Do-notation for Results: in the body, `yield* result` is the value of an Ok, and an Err ends the body and is what
 * `gen` returns.
 *
 * - When an Err ends the body, `finally` blocks run and `using` declarations are disposed before `gen` returns.
 * - Exceptions of the body are not caught: they are defects, not Errs. Use {@linkcode tryCatch} for code that throws.
 * - Do not `yield*` an Err inside `finally`. If an Err is already ending the body, `gen` throws there, and a `using`
 *   outside may stay open; after a `return` or a throw, that Err replaces the outcome.
 * @example
 * ```ts
 * const total = gen(function* () {
 *   const price = yield* parsePrice(input)
 *   const quantity = yield* parseQuantity(input)
 *   return ok(price * quantity)
 * })
 * ```
 * @see {@linkcode Result.genAsync} for async steps
 * @see {@link https://result-ts.dev/guide/generators | Generators}
 * @see {@link https://result-ts.dev/guide/resources | Resource cleanup} with `using`
 * @since 1.2 (`Result.gen` since 1.0)
 */
export function gen<Y extends Err<never, unknown>, R extends AnyResult>(
  body: () => Generator<Y, R>,
): Result<OkOf<R>, ErrOf<Y> | ErrOf<R>>
export function gen<Y extends Err<never, unknown>, R extends AnyResult>(
  self: unknown,
  body?: unknown,
): Result<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = start<Generator<Y, R>>(self, body)
  const step = it.next()
  if (step.done) return step.value as Result<OkOf<R>, ErrOf<R>>
  if (it.return(undefined as never).done) return step.value as Err<OkOf<R>, ErrOf<Y>>
  // A `finally` block has yielded. Throw at that place first: the cleanup around it runs only when the body goes on.
  const defect = new Error(textFor('gen'), { cause: step.value.error })
  it.throw(defect)
  throw defect
}
