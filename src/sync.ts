/**
 * The synchronous helpers. Must not import `async.ts` (a lint rule checks it). Internal: see `result.ts`.
 *
 * @module
 */
import { caught, Err, hasTag, Ok, start, textFor, UnwrapError } from './core.ts'
import type { AnyResult, ByTag, ErrOf, OkOf, Result, ResultJSON, TagHandlers, TagOf, WithoutTag } from './types.ts'

// ---------- assertions & guards ----------

/**
 * Assertion: throws `UnwrapError` (error as `cause`) unless `r` is Ok; afterwards `r` is narrowed.
 * @since 1.0
 */
export function assertOk<T, E>(r: Result<T, E>, message?: string): asserts r is Ok<T, E>
/**
 * The same for a union of Results: narrows it to its Oks.
 * @since 1.10
 */
export function assertOk<R extends AnyResult>(r: R, message?: string): asserts r is Extract<R, { readonly ok: true }>
export function assertOk(r: AnyResult, message?: string): void {
  if (!r.ok) throw new UnwrapError(message ?? textFor('assertOk'), { cause: r.error })
}

/**
 * Assertion: throws `UnwrapError` (value as `cause`) unless `r` is Err; afterwards `r` is narrowed.
 * @since 1.0
 */
export function assertErr<T, E>(r: Result<T, E>, message?: string): asserts r is Err<T, E>
/**
 * The same for a union of Results: narrows it to its Errs.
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
 * Guard for untrusted input (JSON.parse, postMessage): checks the shape only, not T or E.
 * Own properties only, so a polluted prototype cannot supply `ok`, `value` or `error`.
 * A lone `{ ok }` passes too: the JSON form of an undefined payload.
 * @since 1.0
 */
export function isResultJSON(value: unknown): value is ResultJSON<unknown, unknown> {
  if (typeof value !== 'object' || !value) return false
  const { ok } = value as { ok?: unknown }
  const keys = ['ok', requiredKey(value, ok ? 'value' : 'error')]
  return typeof ok === 'boolean' && keys.every(key => Object.hasOwn(value, key))
}

/**
 * Rebuild a Result from its plain form. The shape is validated (TypeError if malformed);
 * the payload types are the caller's claim: validate `value` / `error` yourself if untrusted.
 * @since 1.2 (`Result.fromJSON` since 1.0)
 */
export function fromJSON<T, E>(json: ResultJSON<T, E>): Result<T, E>
/**
 * The same for a union of plain forms, as `toJSON` returns on a union of Results.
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
 * Exhaustive match on a tagged union: one handler per `type`, each receiving the narrowed member.
 * A missing handler is a compile error (and a `TypeError` at runtime, for data that lied about its type);
 * so is a handler for a tag the error cannot have, such as one left over from a removed variant.
 * The result is the union of the handlers' return types.
 * Handlers must be own properties of the object: methods of a class are not found, though they compile.
 * @since 1.0
 */
export const matchTag: TaggedBy<'type'>['matchTag'] = (error: { readonly type: PropertyKey }, handlers: object) =>
  dispatch(error, error.type, handlers)

/**
 * What `taggedBy(key)` returns: the tag helpers, reading `Key` instead of `type`.
 * @since 1.5
 */
export interface TaggedBy<Key extends PropertyKey> {
  /** Like `isTagged`, reading `key` instead of `type`. */
  readonly isTagged: <E, K extends TagOf<E, Key>>(
    value: E,
    tag: K,
  ) => value is ByTag<E, K, Key> &
    ([WithoutTag<{ readonly [P in Key]: K }, K, Key>] extends [never]
      ? unknown
      : { readonly '(one of several tags)': never })
  /** Like `matchTag`, reading `key` instead of `type`. */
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
    <T, E, K extends TagOf<E, Key>, U, F = never>(
      r: Result<T, E>,
      tag: K,
      f: (error: ByTag<E, K, Key>) => Result<U, F>,
    ): Result<T | U, WithoutTag<E, K, Key> | F>
    /**
     * The same on a union of Results.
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
 * @example const { isTagged, matchTag, catchTag } = taggedBy('_tag')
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
 * Runs `f` and turns a throw into an Err. Also available as `Result.try`.
 * A thrown value that is not an Error is wrapped in one, with the original as `cause`.
 * @since 1.2 (`Result.try` since 1.0)
 */
export function tryCatch<T>(f: () => T): Result<T>
/**
 * Runs `f` and turns a throw into an Err holding what `onThrow` returns.
 * @example const json = tryCatch((): unknown => JSON.parse(text), () => ({ type: 'InvalidJson' }))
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
 * Lift a throwing function into one returning Result, keeping its parameter list and `this`.
 * A function that declares its `this` still needs it: calling the wrapped one without does not compile.
 * A generic function stays generic. An overloaded one keeps only its last signature; wrap a typed arrow if that matters.
 * @example const parseJson = Result.wrap((text: string): unknown => JSON.parse(text));
 * @since 1.2 (`Result.wrap` since 1.0)
 */
export function wrap<A extends readonly unknown[], T, This = unknown>(
  f: (this: This, ...args: A) => T,
): (this: This, ...args: A) => Result<T>
/**
 * Like `wrap(f)`, with `onThrow` mapping the thrown value to the error.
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
 * First Err wins; otherwise Ok of all values, in the input's shape:
 * tuple → tuple, iterable → array, record → record.
 * @since 1.2 (`Result.all` since 1.0)
 */
// Not `AnyResult[]`: as the context of an inline `ok(1)` or `err(e)`, it infers their other type as `unknown`.
export function all<const R extends readonly { isOk(): boolean; readonly ok: boolean }[]>(
  results: R,
): Result<{ -readonly [K in keyof R]: OkOf<R[K]> }, ErrOf<R[number]>>
/**
 * Any iterable of Results → a Result of an array. Stops at the first Err.
 * A Result is iterable itself; `isOk?: never` rejects `all(r)`, a mistake for `all([r])`.
 * @since 1.2 (`Result.all` since 1.0)
 */
export function all<T, E>(results: Iterable<Result<T, E>> & { readonly isOk?: never }): Result<T[], E>
/**
 * An iterable of a union of Results → a Result of an array.
 * @since 1.10
 */
export function all<R extends AnyResult>(results: Iterable<R> & { readonly isOk?: never }): Result<OkOf<R>[], ErrOf<R>>
/**
 * A record of Results → a Result of a record with the same keys. Only its own enumerable string keys count, as for
 * `Object.entries`. An optional key may be missing or undefined.
 * @example const user = all({ id: parseId(raw.id), name: parseName(raw.name) })
 * @since 1.2 (`Result.all` since 1.0)
 */
export function all<R extends Readonly<Record<string, AnyResult>>>(
  results: R,
): Result<{ -readonly [K in keyof R as K extends symbol ? never : K]: OkOf<R[K]> }, ErrOf<R[keyof R]>>
/**
 * The same for a record whose type is an interface or has optional keys.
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
 * Like `gen(body)`, with `self` as the `this` of the body, as a generator cannot be an arrow function.
 * @example return gen(this, function* () { return ok(yield* this.load(id)) })
 * @since 1.9
 */
export function gen<This, Y extends Err<never, unknown>, R extends AnyResult>(
  self: This,
  body: (this: This) => Generator<Y, R>,
): Result<OkOf<R>, ErrOf<Y> | ErrOf<R>>
/**
 * Do-notation for Results. Inside the generator, `const x = yield* result` unwraps an Ok,
 * or stops the generator and makes `gen` return that Err.
 *
 * On early exit the generator is closed with `return()`, so `finally` blocks run and every
 * `using` declaration in it is disposed (in reverse order) before `gen` returns.
 * Exceptions thrown by the body are not caught: they are defects, not Errs.
 * Do not `yield*` an Err inside `finally`: a cleanup cannot stop halfway, so `gen` throws there.
 * If a `finally` block around it does the same, the generator stops there: `using` resources outside stay open.
 * After a `return` or a throw in the body it cannot tell, and that Err replaces the outcome.
 * @example
 * const total = gen(function* () {
 *   const price = yield* parsePrice(input)
 *   const quantity = yield* parseQuantity(input)
 *   return ok(price * quantity)
 * })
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
