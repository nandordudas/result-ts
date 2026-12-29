/**
 * The shared and public types. Nothing here exists at runtime. Internal: `result.ts` decides what is public.
 *
 * @module
 */
import type { Err, Ok } from './core.ts'
import type { Result } from './result.ts'

// Declared next to the namespace of the same name: a type and a value can only share an exported name
// inside one file. The import is type-only, so there is no cycle at runtime.
export type { Result }

/**
 * Any Result, whatever its payloads: the constraint for generic code.
 * @example
 * ```ts
 * const count = <R extends AnyResult>(results: readonly R[]) => results.filter(r => r.ok).length
 * ```
 * @see {@linkcode OkOf} and {@linkcode ErrOf} to read the payload types of `R`
 * @since 1.5
 */
export type AnyResult = Result<unknown, unknown>

/**
 * A Promise of a Result: the return type of async functions that can fail. Wrap it in `ResultPromise` to chain.
 * @example
 * ```ts
 * async function load(id: string): AsyncResult<User, NotFound> {
 *   const user = await db.find(id)
 *   return user ? ok(user) : err({ type: 'NotFound', id })
 * }
 * ```
 * @see {@link https://result-ts.dev/guide/async | Async chaining}
 * @since 1.0
 */
export type AsyncResult<T, E = Error> = Promise<Result<T, E>>

/**
 * Plain form of a Result, for JSON, `structuredClone` and `postMessage`: class instances lose their methods there.
 * Results make it with `toJSON`, and {@linkcode Result.fromJSON} turns it back.
 * @see {@link https://result-ts.dev/guide/serialization | Serialization}
 * @since 1.0
 */
export type ResultJSON<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }

/**
 * Success type of a Result, a Promise of one, or a function returning either.
 * @example
 * ```ts
 * type Receipt = OkOf<typeof transfer>
 * ```
 * @since 1.0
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
 * @example
 * ```ts
 * type TransferError = ErrOf<typeof transfer>
 * ```
 * @since 1.0
 */
export type ErrOf<R> = R extends (...args: any) => infer X
  ? ErrOf<X>
  : R extends PromiseLike<infer X>
    ? ErrOf<X>
    : R extends Err<unknown, infer E>
      ? E
      : never

/**
 * The tags of an error union: the values of `type`, or of another field `Key` (since 1.2). `never` for untagged errors.
 * @example
 * ```ts
 * type SignupError = { type: 'EmailTaken'; email: string } | { type: 'TooYoung'; min: number }
 * type Tag = TagOf<SignupError> // 'EmailTaken' | 'TooYoung'
 * ```
 * @since 1.0
 */
export type TagOf<E, Key extends PropertyKey = 'type'> = E extends { readonly [P in Key]: infer K extends PropertyKey }
  ? K
  : never

/**
 * The members of a tagged union whose tag is `K`. `Key` selects another field than `type` (since 1.2). A member with
 * several tags (`type: 'A' | 'B'`) is kept too, with its tag narrowed to `K`.
 * @example
 * ```ts
 * type EmailTaken = ByTag<SignupError, 'EmailTaken'> // { type: 'EmailTaken'; email: string }
 * ```
 * @see {@linkcode WithoutTag} for the other members
 * @since 1.0
 */
export type ByTag<E, K, Key extends PropertyKey = 'type'> = E extends { readonly [P in Key]: infer Tag }
  ? Tag extends K
    ? E
    : K extends Tag
      ? E & { readonly [P in Key]: K }
      : never
  : never

/**
 * One handler per tag of a union, as {@linkcode Result.matchTag} takes them: a missing or misspelled tag does not
 * compile. `R` is what every handler returns.
 * @example
 * ```ts
 * const texts: TagHandlers<SignupError, string> = {
 *   EmailTaken: e => `${e.email} is taken`,
 *   TooYoung: e => `You must be at least ${e.min}`,
 * }
 * ```
 * @since 1.5
 */
export type TagHandlers<
  E extends { readonly [P in Key]: PropertyKey },
  R = unknown,
  Key extends PropertyKey = 'type',
> = { readonly [K in E[Key]]: (error: ByTag<E, K, Key>) => R }

/** `K` if it is one known tag, `never` if it is a union or a wide type such as `string`: `{}` has all keys of a wide one. */
type SingleTag<K, All = K> = K extends PropertyKey
  ? [All] extends [K]
    ? // eslint-disable-next-line typescript/no-empty-object-type -- the type without any key is the point
      {} extends { [P in K]: unknown }
      ? never
      : K
    : never
  : never

/**
 * The other members of a tagged union: what is left once `K` has been handled. A `K` that is a union, or as wide as
 * `string`, removes none: the tag is one of them, and nobody knows which.
 * @example
 * ```ts
 * type Rest = WithoutTag<SignupError, 'EmailTaken'> // { type: 'TooYoung'; min: number }
 * ```
 * @see {@linkcode ByTag} for the members with the tag
 * @since 1.5
 */
// `Exclude`, not a conditional type of its own: TypeScript compares two of those only by identity, and the Results of
// two copies of this package would then not be assignable to each other.
export type WithoutTag<E, K, Key extends PropertyKey = 'type'> = Exclude<E, { readonly [P in Key]: SingleTag<K> }>
