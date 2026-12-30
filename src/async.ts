/**
 * The helpers that return promises. Internal: see `result.ts`.
 *
 * @module
 */
import { caught, Err, Ok, start, textFor, UnwrapError } from './core.ts'
import type { AnyResult, AsyncResult, ByTag, ErrOf, OkOf, Result, TagOf, WithoutTag } from './types.ts'

// ---------- interop with throwing code ----------

/**
 * Runs `f` and awaits it: an Ok with what it returns, or an Err with what it throws or rejects with. The returned
 * promise does not reject. A thrown value that is not an Error is wrapped in one, with the original as `cause`.
 * @example
 * ```ts
 * const response = await fromAsync(() => fetch(url)) // Result<Response, Error>
 * ```
 * @see {@linkcode wrapAsync} for a function you call more than once
 * @see {@link https://result-ts.dev/guide/interop | Wrapping throwing code}
 * @since 1.2 (`Result.fromAsync` since 1.0)
 */
export function fromAsync<T>(f: () => T | PromiseLike<T>): AsyncResult<Awaited<T>>
/**
 * Runs `f` and awaits it: an Ok with what it returns, or an Err with what `onReject` makes of the thrown value.
 * `onReject` receives bugs too: rethrow what you do not expect, and the promise rejects with it.
 * @example
 * ```ts
 * const response = await fromAsync(() => fetch(url), cause => ({ type: 'Network', cause }))
 * ```
 * @see {@link https://result-ts.dev/guide/interop#mapping-only-what-you-expect | Mapping only what you expect}
 * @since 1.2 (`Result.fromAsync` since 1.0)
 */
export function fromAsync<T, const E>(
  f: () => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E,
): AsyncResult<Awaited<T>, E>
export async function fromAsync<T, E>(
  f: () => T | PromiseLike<T>,
  onReject?: (thrown: unknown) => E,
): AsyncResult<Awaited<T>, E | Error> {
  // `f` is called synchronously; a synchronous throw and a rejection both end up in the catch.
  try {
    return new Ok(await f())
  } catch (thrown) {
    return caught(thrown, onReject)
  }
}

/**
 * Turns a function that throws or rejects into one that resolves to a Result, with the same parameters and `this`. In a
 * class, assign it to a field; what {@linkcode Result.wrap} says about decorators and overloads applies here too.
 * @example
 * ```ts
 * const load = wrapAsync((path: string) => readFile(path, 'utf8'))
 * const text = await load('config.json') // Result<string, Error>
 * ```
 * @see {@linkcode fromAsync} for a single call
 * @since 1.2 (`Result.wrapAsync` since 1.0)
 */
export function wrapAsync<A extends readonly unknown[], T, This = unknown>(
  f: (this: This, ...args: A) => T | PromiseLike<T>,
): (this: This, ...args: A) => AsyncResult<Awaited<T>>
/**
 * Turns a function that throws or rejects into one that resolves to a Result, whose error is what `onReject` makes of
 * the thrown value. `onReject` receives bugs too: rethrow what you do not expect.
 * @since 1.2 (`Result.wrapAsync` since 1.0)
 */
export function wrapAsync<A extends readonly unknown[], T, const E, This = unknown>(
  f: (this: This, ...args: A) => T | PromiseLike<T>,
  onReject: (thrown: unknown) => E,
): (this: This, ...args: A) => AsyncResult<Awaited<T>, E>
export function wrapAsync<A extends readonly unknown[], T, E, This = unknown>(
  f: (this: This, ...args: A) => T | PromiseLike<T>,
  onReject?: (thrown: unknown) => E,
): (this: This, ...args: A) => AsyncResult<Awaited<T>, E | Error> {
  return function (this: This, ...args) {
    return fromAsync(() => f.call(this, ...args), onReject!)
  }
}

// ---------- generators (do-notation) ----------

/**
 * Async do-notation with `self` as the `this` of the body, because a generator cannot be an arrow function. The rest is
 * as in `genAsync(body)`.
 * @example
 * ```ts
 * class Teams {
 *   rename(id: string, name: string): AsyncResult<Team, NotFound> {
 *     return genAsync(this, async function* () {
 *       const team = yield* await this.load(id)
 *       return ok({ ...team, name })
 *     })
 *   }
 * }
 * ```
 * @see {@link https://result-ts.dev/guide/generators#this | `this` in a class method}
 * @since 1.9
 */
export function genAsync<This, Y extends Err<never, unknown>, R extends AnyResult>(
  self: This,
  body: (this: This) => AsyncGenerator<Y, R>,
): AsyncResult<OkOf<R>, ErrOf<Y> | ErrOf<R>>
/**
 * Async do-notation: like {@linkcode Result.gen}, with an async generator as the body. It can `yield* await` a promise
 * of a Result, and use `await using`: the disposal finishes before the returned promise settles.
 *
 * As everywhere in an async generator, `yield*` awaits: the value of an Ok that holds a promise arrives resolved.
 * @example
 * ```ts
 * const report = await genAsync(async function* () {
 *   const user = yield* await loadUser(id)
 *   const orders = yield* await loadOrders(user.id)
 *   return ok({ user, orders })
 * })
 * ```
 * @see {@linkcode ResultPromise} to chain methods instead
 * @see {@link https://result-ts.dev/guide/generators | Generators}
 * @since 1.2 (`Result.genAsync` since 1.0)
 */
export function genAsync<Y extends Err<never, unknown>, R extends AnyResult>(
  body: () => AsyncGenerator<Y, R>,
): AsyncResult<OkOf<R>, ErrOf<Y> | ErrOf<R>>
export async function genAsync<Y extends Err<never, unknown>, R extends AnyResult>(
  self: unknown,
  body?: unknown,
): AsyncResult<OkOf<R>, ErrOf<Y> | ErrOf<R>> {
  const it = start<AsyncGenerator<Y, R>>(self, body)
  const step = await it.next()
  if (step.done) return step.value as Result<OkOf<R>, ErrOf<R>>
  if ((await it.return(undefined as never)).done) return step.value as Err<OkOf<R>, ErrOf<Y>>
  const defect = new Error(textFor('gen'), { cause: step.value.error }) // as in `gen`
  await it.throw(defect)
  throw defect
}

/** A value or a promise of one, as the callbacks below may return. */
type MaybeAsync<R> = R | PromiseLike<R>

// ---------- transactions ----------

/**
 * Lets an Err roll a transaction back. Database drivers commit unless their callback throws, so a returned Err would
 * keep the writes made before it. Here an Ok commits, and an Err rolls back and is returned as it is.
 *
 * `run` starts the transaction with the callback it receives; return its promise. The driver must await the callback.
 * Synchronous SQLite transactions do not: their writes stay, whatever `body` returns.
 * @example
 * ```ts
 * const inTransaction = <T, E>(body: (trx: Transaction<Database>) => AsyncResult<T, E>) =>
 *   rollbackOnErr(callback => db.transaction().execute(callback), body)
 * ```
 * @throws whatever the driver or `body` throws; wrap the call in {@linkcode fromAsync} to get it as an Err
 * @throws {Error} if `run` resolves before the callback has a Result
 * @see {@link https://result-ts.dev/reference/api#rollbackonerr | Requirements} on the driver, retries and Postgres
 * @see {@link https://result-ts.dev/recipes/kysely | Kysely transactions}
 * @see {@link https://result-ts.dev/recipes/drizzle | Drizzle transactions}
 * @since 1.6
 */
export async function rollbackOnErr<Tx, R extends AnyResult>(
  run: (callback: (tx: Tx) => Promise<void>) => PromiseLike<unknown>,
  body: (tx: Tx) => MaybeAsync<R>,
): AsyncResult<OkOf<R>, ErrOf<R>> {
  // A driver may call back again to retry: the last attempt counts, and an earlier one leaves nothing behind.
  let last: { result?: AnyResult; error?: UnwrapError } = {}
  try {
    const outcome = await run(async tx => {
      const attempt: typeof last = (last = {})
      const result = (attempt.result = await body(tx))
      if (!result.ok) throw (attempt.error = new UnwrapError(textFor('unwrap'), { cause: result.error }))
    })
    if (!last.result) throw new Error(textFor('rollbackOnErr'), { cause: outcome })
  } catch (thrown) {
    // Only our own error means "rolled back because of the Err". A failed commit or rollback is something else.
    if (!last.error || thrown !== last.error) throw thrown
  }
  return last.result as Result<OkOf<R>, ErrOf<R>>
}

// ---------- async chaining ----------

/**
 * A Promise of a Result with the Result methods on it, so async steps chain without an `await` per step. Callbacks may
 * return values or promises. It is a real Promise: `await` it, or return it where an {@linkcode AsyncResult} is
 * expected.
 *
 * Like the sync methods, it never catches: a callback that throws rejects the promise.
 * @example
 * ```ts
 * const name = await ResultPromise.from(getUser(id))
 *   .map(user => user.name)
 *   .unwrapOr('guest')
 * ```
 * @see {@linkcode genAsync} when a step needs the values of earlier ones
 * @see {@link https://result-ts.dev/guide/async | Async chaining}
 * @since 1.2
 */
export class ResultPromise<T, E = Error> extends Promise<Result<T, E>> {
  // `then` / `catch` / `finally` return plain Promises: their callbacks may resolve to anything.
  static override get [Symbol.species](): PromiseConstructor {
    return Promise
  }

  /** Wraps a Result or a Promise of one (returned as is if it already is a ResultPromise). */
  static from<R extends MaybeAsync<AnyResult>>(source: R): ResultPromise<OkOf<R>, ErrOf<R>> {
    return source instanceof ResultPromise
      ? (source as ResultPromise<OkOf<R>, ErrOf<R>>)
      : new ResultPromise<OkOf<R>, ErrOf<R>>(resolve => resolve(source as MaybeAsync<Result<OkOf<R>, ErrOf<R>>>))
  }

  /** Transforms the value; waits for an async callback. An `Err` passes through. */
  map<U>(f: (value: T) => MaybeAsync<U>): ResultPromise<Awaited<U>, E> {
    return chain(this, async r => (r.ok ? new Ok(await f(r.value)) : (r as Err<never, E>)))
  }

  /** Transforms the error; waits for an async callback. An `Ok` passes through. Literal types are kept, as in `err`. */
  mapErr<const F>(f: (error: E) => MaybeAsync<F>): ResultPromise<T, Awaited<F>> {
    return chain(this, async r => (r.ok ? (r as Ok<T, never>) : new Err(await f(r.error))))
  }

  // `as never` in the next three: Ok and Err are typed for a callback that returns a Result, but let a promise of one
  // through to `chain` (see `ResultApi`).

  /** Chains a sync or async step that can fail itself; an `Err` skips it. The error types are unioned. */
  andThen<R extends MaybeAsync<AnyResult>>(f: (value: T) => R): ResultPromise<OkOf<R>, E | ErrOf<R>> {
    return chain(this, r => r.andThen(f as never))
  }

  /** Recovers from an `Err` with another Result or a promise of one; an `Ok` passes through. */
  orElse<R extends MaybeAsync<AnyResult>>(f: (error: E) => R): ResultPromise<T | OkOf<R>, ErrOf<R>> {
    return chain(this, r => r.orElse(f as never))
  }

  /**
   * Recovers from one variant of a tagged error, with a Result or a promise of one, and removes it from the error type.
   */
  catchTag<K extends TagOf<E>, R extends MaybeAsync<AnyResult>>(
    tag: K,
    f: (error: ByTag<E, K>) => R,
  ): ResultPromise<T | OkOf<R>, WithoutTag<E, K> | ErrOf<R>> {
    return chain(this, r => r.catchTag(tag, f as never))
  }

  /** Runs a side effect on the value of an `Ok` and waits for it; a throw or rejection rejects the chain. */
  inspect(f: (value: T) => unknown): ResultPromise<T, E> {
    return chain(this, async r => {
      if (r.ok) await f(r.value)
      return r
    })
  }

  /** Runs a side effect on the error of an `Err` and waits for it; a throw or rejection rejects the chain. */
  inspectErr(f: (error: E) => unknown): ResultPromise<T, E> {
    return chain(this, async r => {
      if (!r.ok) await f(r.error)
      return r
    })
  }

  /** Handles both cases; resolves to what the matching handler returns. */
  match<A, B = A>(handlers: { ok: (value: T) => A; err: (error: E) => B }): Promise<Awaited<A | B>> {
    return this.then(r => r.match(handlers)) as Promise<Awaited<A | B>>
  }

  /** Resolves to the value; rejects with `UnwrapError` on an `Err`. */
  unwrap(): Promise<T> {
    return this.then(r => r.unwrap())
  }

  /**
   * Like `unwrap`, with your own message: state why an `Err` is impossible here.
   * @since 1.8
   */
  expect(message: string): Promise<T> {
    return this.then(r => r.expect(message))
  }

  /** Resolves to the value, or to `fallback` on an `Err`. */
  unwrapOr<U>(fallback: U): Promise<T | Awaited<U>> {
    return this.then(r => r.unwrapOr(fallback)) as Promise<T | Awaited<U>>
  }

  /** Resolves to the value, or to what `f` computes from the error. */
  unwrapOrElse<U>(f: (error: E) => U): Promise<T | Awaited<U>> {
    return this.then(r => r.unwrapOrElse(f)) as Promise<T | Awaited<U>>
  }
}

/**
 * Shared step of the methods above: runs `f` on the settled Result and wraps the outcome.
 * A module function, not a method: a `private` method would still be callable at runtime.
 */
function chain<T, E, U, F>(
  source: Promise<Result<T, E>>,
  f: (r: Result<T, E>) => MaybeAsync<Result<U, F>>,
): ResultPromise<U, F> {
  return ResultPromise.from(source.then(f) as Promise<Result<U, F>>)
}
