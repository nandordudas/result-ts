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
 * Any Result, whatever its payloads: the constraint for generic code, e.g. `<R extends AnyResult>`.
 * @since 1.5
 */
export type AnyResult = Result<unknown, unknown>

/**
 * A Promise of a Result: the return type of async functions that can fail. Wrap in `ResultPromise` to chain.
 * @since 1.0
 */
export type AsyncResult<T, E = Error> = Promise<Result<T, E>>

/**
 * Plain-object form for JSON / structuredClone / postMessage boundaries (class instances lose their methods there).
 * @since 1.0
 */
export type ResultJSON<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }

/**
 * Success type of a Result, a Promise of one, or a function returning either.
 * @example type Receipt = OkOf<typeof transfer>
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
 * @example type TransferError = ErrOf<typeof transfer>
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
 * Discriminant values of a tagged error union (`{ type: K }`); `never` for untagged errors.
 * `Key` selects another field (since 1.2).
 * @since 1.0
 */
export type TagOf<E, Key extends PropertyKey = 'type'> = E extends { readonly [P in Key]: infer K extends PropertyKey }
  ? K
  : never

/**
 * The member(s) of a tagged union with discriminant `K`. `Key` selects another field (since 1.2).
 * A member with several tags (`type: 'A' | 'B'`) is kept too, with its tag narrowed to `K`.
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
 * One handler per tag of a union, as `matchTag` takes them: a missing or misspelled tag does not compile.
 * `R` is what every handler returns.
 * @example const texts: TagHandlers<SignupError, string> = { EmailTaken: e => `${e.email} is taken`, TooYoung: () => '16+' }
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
 * The other members: what is left of the union once `K` has been handled.
 * A `K` that is a union, or as wide as `string`, removes none: the tag is one of them, and nobody knows which.
 * @since 1.5
 */
// `Exclude`, not a conditional type of its own: TypeScript compares two of those only by identity, and the Results of
// two copies of this package would then not be assignable to each other.
export type WithoutTag<E, K, Key extends PropertyKey = 'type'> = Exclude<E, { readonly [P in Key]: SingleTag<K> }>
