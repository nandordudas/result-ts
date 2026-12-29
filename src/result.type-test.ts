// What the public types infer and reject, in the order of docs/reference/api.md. Checked by `tsc`, never executed;
// test/consumer.test.ts compiles this file against the published declarations too.

import * as english from './messages.ts'
import type {
  AnyResult,
  AsyncResult,
  ByTag,
  ErrOf,
  Messages,
  OkOf,
  ResultJSON,
  TaggedBy,
  TagHandlers,
  TagOf,
  WithoutTag,
} from './result.ts'
import {
  all,
  assertErr,
  assertOk,
  err,
  Err,
  fromAsync,
  fromJSON,
  gen,
  genAsync,
  isResult,
  isResultJSON,
  isTagged,
  matchTag,
  ok,
  Ok,
  Result,
  ResultPromise,
  rollbackOnErr,
  setMessages,
  taggedBy,
  tryCatch,
  UnwrapError,
  wrap,
  wrapAsync,
} from './result.ts'

type Equal<A, B> = (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false
type Assignable<From, To> = [From] extends [To] ? true : false
const expectType = <T extends true>(_: T) => {}

type DomainError = { type: 'NotFound'; id: string } | { type: 'Conflict'; version: number }
type NotFound = Extract<DomainError, { type: 'NotFound' }>
type Conflict = Extract<DomainError, { type: 'Conflict' }>
// one member with two tags, one with a single tag
type HttpError = { type: 'Network' | 'Timeout'; url: string } | { type: 'Status'; status: number }
type UrlError = Extract<HttpError, { url: string }>
type KindError = { kind: 'Timeout'; ms: number } | { kind: 'Offline' }
type A = { readonly type: 'A' }
type B = { readonly type: 'B' }

declare const num: Result<number, 'nan'>
declare const str: Result<string, 'empty'>
declare const failed: Result<number, DomainError>
declare const onlyOk: Ok<number, 'nan'>
declare const onlyErr: Err<number, 'nan'>
declare const domain: DomainError
declare const http: HttpError
declare const kindError: KindError
declare const unknownValue: unknown
declare const thenable: PromiseLike<number>
// `await` flattens nested promises, so the types must too
declare const nested: () => Promise<Promise<number>>
declare const zero: () => 0

// ---------- Result, AsyncResult, AnyResult ----------

expectType<Equal<typeof num, Ok<number, 'nan'> | Err<number, 'nan'>>>(true)
expectType<Equal<Result<number>, Result<number, Error>>>(true)
expectType<Equal<AsyncResult<number>, Promise<Result<number, Error>>>>(true)
expectType<Equal<AsyncResult<number, 'nan'>, Promise<Result<number, 'nan'>>>>(true)
expectType<Equal<ResultPromise<number>, ResultPromise<number, Error>>>(true)
expectType<Equal<Ok<number>, Ok<number, never>>>(true)
expectType<Equal<AnyResult, Result<unknown, unknown>>>(true)
expectType<Assignable<typeof num, AnyResult>>(true)
expectType<Equal<Assignable<{ ok: true; value: number }, AnyResult>, false>>(true)

// covariant in the value and the error
expectType<Assignable<Ok<A, A>, Ok<A | B, A | B>>>(true)
expectType<Assignable<Err<A, A>, Err<A | B, A | B>>>(true)
expectType<Assignable<ResultPromise<A, A>, ResultPromise<A | B, A | B>>>(true)
expectType<Equal<Assignable<Ok<A | B, A>, Ok<A, A>>, false>>(true)
expectType<Equal<Assignable<Err<A, A | B>, Err<A, A>>, false>>(true)
expectType<Equal<Assignable<ResultPromise<A | B, A>, ResultPromise<A, A>>, false>>(true)
expectType<Equal<Assignable<ResultPromise<A, A | B>, ResultPromise<A, A>>, false>>(true)

// ---------- the Result namespace: every member is the standalone export ----------

expectType<Equal<typeof Result.ok, typeof ok>>(true)
expectType<Equal<typeof Result.err, typeof err>>(true)
expectType<Equal<typeof Result.is, typeof isResult>>(true)
expectType<Equal<typeof Result.isJSON, typeof isResultJSON>>(true)
expectType<Equal<typeof Result.fromJSON, typeof fromJSON>>(true)
expectType<Equal<typeof Result.isTagged, typeof isTagged>>(true)
expectType<Equal<typeof Result.try, typeof tryCatch>>(true)
expectType<Equal<typeof Result.fromAsync, typeof fromAsync>>(true)
expectType<Equal<typeof Result.wrap, typeof wrap>>(true)
expectType<Equal<typeof Result.wrapAsync, typeof wrapAsync>>(true)
expectType<Equal<typeof Result.all, typeof all>>(true)
expectType<Equal<typeof Result.matchTag, typeof matchTag>>(true)
expectType<Equal<typeof Result.gen, typeof gen>>(true)
expectType<Equal<typeof Result.genAsync, typeof genAsync>>(true)
expectType<Equal<typeof Result.setMessages, typeof setMessages>>(true)
// @ts-expect-error: the namespace is read-only
Result.ok = ok

// ---------- ok, err, the classes ----------

const unit = ok()
expectType<Equal<typeof unit, Result<void, never>>>(true)
const unitOrNan = ok<'nan'>()
expectType<Equal<typeof unitOrNan, Result<void, 'nan'>>>(true)
const one = ok(1)
expectType<Equal<typeof one, Result<number, never>>>(true)
const typedOk = ok<number, 'nan'>(1)
expectType<Equal<typeof typedOk, Result<number, 'nan'>>>(true)
// err keeps literal types without `as const`
const notFound = err({ type: 'NotFound', id: 1 })
expectType<Equal<typeof notFound, Result<never, { readonly type: 'NotFound'; readonly id: 1 }>>>(true)
const typedErr = err<'nan', number>('nan')
expectType<Equal<typeof typedErr, Result<number, 'nan'>>>(true)

const constructedOk = new Ok(1)
expectType<Equal<typeof constructedOk, Ok<number, never>>>(true)
const constructedErr = new Err('nan')
expectType<Equal<typeof constructedErr, Err<unknown, string>>>(true)

// ---------- narrowing: ok, isOk, isErr, instanceof ----------

if (num.ok) expectType<Equal<typeof num, Ok<number, 'nan'>>>(true)
else expectType<Equal<typeof num, Err<number, 'nan'>>>(true)
if (num.isOk()) expectType<Equal<typeof num, Ok<number, 'nan'>>>(true)
else expectType<Equal<typeof num, Err<number, 'nan'>>>(true)
if (num.isErr()) expectType<Equal<typeof num, Err<number, 'nan'>>>(true)
else expectType<Equal<typeof num, Ok<number, 'nan'>>>(true)
if (num instanceof Ok) expectType<Equal<typeof num, Ok<number, 'nan'>>>(true)
if (num instanceof Err) expectType<Equal<typeof num, Err<number, 'nan'>>>(true)
if (unknownValue instanceof Ok) expectType<Equal<typeof unknownValue, Ok<unknown, unknown>>>(true)
if (unknownValue instanceof Err) expectType<Equal<typeof unknownValue, Err<unknown, unknown>>>(true)

expectType<Equal<typeof onlyOk.value, number>>(true)
expectType<Equal<typeof onlyErr.error, 'nan'>>(true)
// @ts-expect-error: value is not accessible before narrowing
num.value
// @ts-expect-error: error is not accessible before narrowing
num.error
// @ts-expect-error: the discriminant of an Ok is read-only
onlyOk.ok = true
// @ts-expect-error: the value is read-only
onlyOk.value = 2
// @ts-expect-error: the discriminant of an Err is read-only
onlyErr.ok = false
// @ts-expect-error: the error is read-only
onlyErr.error = 'nan'

// ---------- methods: Ok and Err share every signature ----------

// identical signatures are what makes a method callable on the un-narrowed union
type Shared<K extends keyof Ok<number, DomainError> & keyof Err<number, DomainError>> = Equal<
  Ok<number, DomainError>[K],
  Err<number, DomainError>[K]
>
expectType<Shared<'isOk'>>(true)
expectType<Shared<'isErr'>>(true)
expectType<Shared<'map'>>(true)
expectType<Shared<'mapErr'>>(true)
expectType<Shared<'andThen'>>(true)
expectType<Shared<'orElse'>>(true)
expectType<Shared<'catchTag'>>(true)
expectType<Shared<'match'>>(true)
expectType<Shared<'unwrapOr'>>(true)
expectType<Shared<'unwrapOrElse'>>(true)
expectType<Shared<'toJSON'>>(true)
// iterating is what `yield*` does in `gen`: it yields the error and returns the value
type OkIterator = ReturnType<(typeof onlyOk)[typeof Symbol.iterator]>
expectType<Equal<OkIterator, Generator<Err<never, 'nan'>, number>>>(true)
type ErrIterator = ReturnType<(typeof onlyErr)[typeof Symbol.iterator]>
expectType<Equal<ErrIterator, Generator<Err<never, 'nan'>, never>>>(true)

// ---------- map, mapErr, andThen, orElse ----------

const sameValue = num.map(n => n)
expectType<Equal<typeof sameValue, Result<number, 'nan'>>>(true)
const text = num.map(String)
expectType<Equal<typeof text, Result<string, 'nan'>>>(true)
// unlike an error, a mapped value or a fallback is widened as usual, so it stays mutable
const listed = num.map(() => ['a'])
expectType<Equal<typeof listed, Result<string[], 'nan'>>>(true)
const orList = num.unwrapOr(['none'])
expectType<Equal<typeof orList, number | string[]>>(true)

const sameError = num.mapErr(e => e)
expectType<Equal<typeof sameError, Result<number, 'nan'>>>(true)
// error mappers keep literal types
const mapped = num.mapErr(() => ({ type: 'A' }))
expectType<Equal<typeof mapped, Result<number, A>>>(true)
// checked on Err too: `Shared` does not see a lost `const`, and the union call above takes the signature of Ok
const errMapped = onlyErr.mapErr(() => ({ type: 'A' }))
expectType<Equal<typeof errMapped, Result<number, A>>>(true)
const branched = num.mapErr(e => (e === 'nan' ? { type: 'A' } : { type: 'B' }))
expectType<Equal<TagOf<ErrOf<typeof branched>>, 'A' | 'B'>>(true)
// a declared mutable error type still accepts an inline mapper
type Mutable = { type: 'A'; ids: string[] }
const toMutable = (): Result<number, Mutable> => num.mapErr(e => ({ type: 'A', ids: [e] }))
void toMutable()

const chained = num.andThen(n => (n > 0 ? str : err('negative')))
expectType<Equal<typeof chained, Result<string, 'nan' | 'empty' | 'negative'>>>(true)
// @ts-expect-error: the step must return a Result
num.andThen(n => n)

const recovered = num.orElse(e => (e === 'nan' ? str : err('other')))
expectType<Equal<typeof recovered, Result<number | string, 'empty' | 'other'>>>(true)
// @ts-expect-error: the fallback must return a Result
num.orElse(() => 0)

// ---------- catchTag ----------

const caughtOne = failed.catchTag('NotFound', e => ok(e.id))
expectType<Equal<typeof caughtOne, Result<number | string, Conflict>>>(true)
const caughtInto = failed.catchTag('Conflict', () => str)
expectType<Equal<typeof caughtInto, Result<number | string, NotFound | 'empty'>>>(true)
// a tag that is one of several: one error is handled, nobody knows which, so both stay
declare const eitherTag: 'NotFound' | 'Conflict'
const caughtEither = failed.catchTag(eitherTag, () => str)
expectType<Equal<typeof caughtEither, Result<number | string, DomainError | 'empty'>>>(true)
// a union of Results, such as the inferred return type of a function with several `return err(…)`
declare const eitherFailed: Result<number, never> | Result<never, NotFound> | Result<never, Conflict>
const caughtOfUnion = eitherFailed.catchTag('NotFound', e => ok(e.id))
expectType<Equal<OkOf<typeof caughtOfUnion>, number | string>>(true)
expectType<Equal<ErrOf<typeof caughtOfUnion>, Conflict>>(true)
const caughtExplicitly = failed.catchTag<'NotFound', boolean>('NotFound', () => ok(true))
expectType<Equal<typeof caughtExplicitly, Result<number | boolean, Conflict>>>(true)
// @ts-expect-error: unknown tag
failed.catchTag('Nope', () => ok(0))
// @ts-expect-error: an untagged error has no tag to catch
num.catchTag('nan', () => ok(0))
// @ts-expect-error: the handler must return a Result
failed.catchTag('NotFound', e => e.id)

// ---------- inspect, inspectErr, match ----------

num.inspect(n => expectType<Equal<typeof n, number>>(true))
num.inspectErr(e => expectType<Equal<typeof e, 'nan'>>(true))
const inspected = num.inspect(() => {}).inspectErr(() => {})
expectType<Equal<typeof inspected, Result<number, 'nan'>>>(true)
const inspectedOk = onlyOk.inspect(() => {}).inspectErr(() => {})
expectType<Equal<typeof inspectedOk, Ok<number, 'nan'>>>(true)
const inspectedErr = onlyErr.inspect(() => {}).inspectErr(() => {})
expectType<Equal<typeof inspectedErr, Err<number, 'nan'>>>(true)

const matched = num.match({ ok: n => n, err: e => e })
const matchedOne = num.match<string>({ ok: String, err: e => e })
expectType<Equal<typeof matchedOne, string>>(true)
expectType<Equal<typeof matched, number | 'nan'>>(true)
// @ts-expect-error: both cases must be handled
num.match({ ok: n => n })

// ---------- unwrap, expect, unwrapErr, unwrapOr, unwrapOrElse ----------

expectType<Equal<ReturnType<typeof num.unwrap>, number>>(true)
expectType<Equal<ReturnType<typeof onlyOk.unwrap>, number>>(true)
expectType<Equal<ReturnType<typeof onlyErr.unwrap>, never>>(true)
expectType<Equal<ReturnType<typeof num.expect>, number>>(true)
expectType<Equal<ReturnType<typeof onlyOk.expect>, number>>(true)
expectType<Equal<ReturnType<typeof onlyErr.expect>, never>>(true)
expectType<Equal<ReturnType<typeof num.unwrapErr>, 'nan'>>(true)
expectType<Equal<ReturnType<typeof onlyOk.unwrapErr>, never>>(true)
expectType<Equal<ReturnType<typeof onlyErr.unwrapErr>, 'nan'>>(true)
// @ts-expect-error: expect needs a message
num.expect()

const orNone = num.unwrapOr(null)
expectType<Equal<typeof orNone, number | null>>(true)
const orError = num.unwrapOrElse(e => e)
expectType<Equal<typeof orError, number | 'nan'>>(true)

// ---------- toJSON, ResultJSON, isResultJSON, fromJSON ----------

expectType<
  Equal<
    ResultJSON<number, 'nan'>,
    { readonly ok: true; readonly value: number } | { readonly ok: false; readonly error: 'nan' }
  >
>(true)
const json = num.toJSON()
expectType<Equal<typeof json, ResultJSON<number, 'nan'>>>(true)
const revivedUnion = fromJSON((num as typeof num | typeof str).toJSON())
expectType<Equal<OkOf<typeof revivedUnion>, number | string>>(true)
expectType<Equal<ErrOf<typeof revivedUnion>, 'nan' | 'empty'>>(true)
const revived = fromJSON(json)
expectType<Equal<typeof revived, Result<number, 'nan'>>>(true)
// @ts-expect-error: unchecked input must pass isResultJSON first
fromJSON(unknownValue)
// @ts-expect-error: a plain success needs its value
fromJSON({ ok: true })
if (isResultJSON(unknownValue)) expectType<Equal<typeof unknownValue, ResultJSON<unknown, unknown>>>(true)

// ---------- is, assertOk, assertErr, UnwrapError ----------

if (isResult(unknownValue)) expectType<Equal<typeof unknownValue, AnyResult>>(true)

// the message is optional
declare const unlabelled: Result<number, 'nan'>
assertOk(unlabelled)
declare const toBeOk: Result<number, 'nan'>
assertOk(toBeOk, 'checked above')
expectType<Equal<typeof toBeOk, Ok<number, 'nan'>>>(true)
declare const toBeErr: Result<number, 'nan'>
assertErr(toBeErr)
expectType<Equal<typeof toBeErr, Err<number, 'nan'>>>(true)
// a union of Results narrows to its Oks or Errs
declare const eitherOk: typeof num | typeof str
assertOk(eitherOk)
expectType<Equal<typeof eitherOk.value, number | string>>(true)
declare const eitherErr: typeof num | typeof str
assertErr(eitherErr)
expectType<Equal<typeof eitherErr.error, 'nan' | 'empty'>>(true)
declare const explicit: Result<number, 'nan'>
assertOk<number, 'nan'>(explicit)
declare const notOk: ResultJSON<number, 'nan'>
// @ts-expect-error: a plain object is not a Result
assertOk(notOk)
declare const notErr: ResultJSON<number, 'nan'>
// @ts-expect-error: a plain object is not a Result
assertErr(notErr)

expectType<Assignable<UnwrapError, Error>>(true)

// ---------- try, wrap ----------

const tried = tryCatch(() => 1)
expectType<Equal<typeof tried, Result<number>>>(true)
const triedMapped = tryCatch(
  () => 1,
  () => ({ type: 'A' }),
)
expectType<Equal<typeof triedMapped, Result<number, A>>>(true)
tryCatch(
  () => 1,
  // @ts-expect-error: a thrown value is unknown, not an Error
  (e: Error) => e,
)
const readsMessage = (e: Error) => e.message
// @ts-expect-error: a thrown value is unknown, not an Error
void fromAsync(nested, readsMessage)
// @ts-expect-error: a thrown value is unknown, not an Error
wrapAsync(nested, readsMessage)

const div = wrap((a: number, b: number) => a / b)
expectType<Equal<typeof div, (a: number, b: number) => Result<number>>>(true)
const divMapped = wrap(
  (n: number) => n,
  () => ({ type: 'A' }),
)
expectType<Equal<typeof divMapped, (n: number) => Result<number, A>>>(true)
// a generic function stays generic
const identity = wrap(<T>(value: T) => value)
const identical = identity('a' as const)
expectType<Equal<typeof identical, Result<'a'>>>(true)
// @ts-expect-error: the parameters are those of the wrapped function
div(1)
// a readonly rest parameter is kept too
declare const count: (...args: readonly string[]) => number
const counted = wrap(count)
expectType<Equal<typeof counted, (...args: readonly string[]) => Result<number>>>(true)
const countedMapped = wrap(count, zero)
expectType<Equal<typeof countedMapped, (...args: readonly string[]) => Result<number, 0>>>(true)

// ---------- fromAsync, wrapAsync ----------

const fromPromise = fromAsync(async () => 1)
expectType<Equal<typeof fromPromise, AsyncResult<number>>>(true)
const fromValue = fromAsync(() => 1)
expectType<Equal<typeof fromValue, AsyncResult<number>>>(true)
const fromThenable = fromAsync(() => thenable)
expectType<Equal<typeof fromThenable, AsyncResult<number>>>(true)
const fromNested = fromAsync(nested)
expectType<Equal<typeof fromNested, AsyncResult<number>>>(true)
const fromTyped = fromAsync<number>(() => thenable)
expectType<Equal<typeof fromTyped, AsyncResult<number>>>(true)
const fromMapped = fromAsync(nested, () => ({ type: 'A' }))
expectType<Equal<typeof fromMapped, AsyncResult<number, A>>>(true)
const fromTypedMapped = fromAsync<number, 'nan'>(
  () => thenable,
  () => 'nan',
)
expectType<Equal<typeof fromTypedMapped, AsyncResult<number, 'nan'>>>(true)
// @ts-expect-error: takes a function, not a promise
void fromAsync(thenable)
// @ts-expect-error: not the promised type
void fromAsync<string>(() => thenable)
// @ts-expect-error: not the promised type
void fromAsync<string, 0>(() => thenable, zero)

const load = wrapAsync(async (id: string) => id)
expectType<Equal<typeof load, (id: string) => AsyncResult<string>>>(true)
const loadValue = wrapAsync((id: string) => id)
expectType<Equal<typeof loadValue, (id: string) => AsyncResult<string>>>(true)
const loadValueMapped = wrapAsync(
  (id: string) => id,
  () => ({ type: 'A' }),
)
expectType<Equal<typeof loadValueMapped, (id: string) => AsyncResult<string, A>>>(true)
const loadNested = wrapAsync(nested)
expectType<Equal<typeof loadNested, () => AsyncResult<number>>>(true)
const loadTyped = wrapAsync<[], number>(() => thenable)
expectType<Equal<typeof loadTyped, () => AsyncResult<number>>>(true)
const loadMapped = wrapAsync(nested, () => ({ type: 'A' }))
expectType<Equal<typeof loadMapped, () => AsyncResult<number, A>>>(true)
const loadTypedMapped = wrapAsync<[], number, 'nan'>(
  () => thenable,
  () => 'nan',
)
expectType<Equal<typeof loadTypedMapped, () => AsyncResult<number, 'nan'>>>(true)
// @ts-expect-error: the parameters are those of the wrapped function
void load(1)
const countedAsync = wrapAsync(count)
expectType<Equal<typeof countedAsync, (...args: readonly string[]) => AsyncResult<number>>>(true)
const countedAsyncMapped = wrapAsync(count, zero)
expectType<Equal<typeof countedAsyncMapped, (...args: readonly string[]) => AsyncResult<number, 0>>>(true)
// @ts-expect-error: not the promised type
wrapAsync<[], string>(() => thenable)
// @ts-expect-error: not the promised type
wrapAsync<[], string, 0>(() => thenable, zero)

// ---------- all ----------

// a tuple keeps its positions and unions the errors
const tuple = all([num, str])
expectType<Equal<typeof tuple, Result<[number, string], 'nan' | 'empty'>>>(true)
const readonlyTuple = all([num, str] as const)
expectType<Equal<typeof readonlyTuple, Result<[number, string], 'nan' | 'empty'>>>(true)
declare const storedTuple: readonly [typeof num, typeof str]
const stored = all(storedTuple)
expectType<Equal<typeof stored, Result<[number, string], 'nan' | 'empty'>>>(true)
// inline ok / err stay precise: neither side turns into `unknown`
const inline = all([ok(1), err('a')])
expectType<Equal<typeof inline, Result<[number, never], 'a'>>>(true)
const inlineOk = (): Result<[number, string], 'z'> => all([ok(1), ok('s')])
void inlineOk()
declare const nums: readonly Result<number, 'nan'>[]
const array = all(nums)
expectType<Equal<typeof array, Result<number[], 'nan'>>>(true)
declare const set: Set<Result<number, 'nan'>>
const iterable = all(set)
expectType<Equal<typeof iterable, Result<number[], 'nan'>>>(true)
const record = all({ n: num, s: str })
expectType<Equal<typeof record, Result<{ n: number; s: string }, 'nan' | 'empty'>>>(true)
declare const readonlyInput: { readonly n: Result<number, 'nan'> }
const mutableRecord = all(readonlyInput)
expectType<Equal<typeof mutableRecord, Result<{ n: number }, 'nan'>>>(true)
// @ts-expect-error: values are not Results
all([1])
// @ts-expect-error: a Result is iterable, but `all` takes a collection: all([r]), not all(r)
all(num)
// @ts-expect-error: promises of Results must be awaited first
all([Promise.resolve(num)])
// @ts-expect-error: every property of a record must be a Result
all({ n: num, s: 1 })
// symbol keys are ignored: the value has none, and neither has its type
declare const symbolKey: unique symbol
const withSymbol = all({ n: num, [symbolKey]: str })
expectType<Equal<OkOf<typeof withSymbol>, { n: number }>>(true)
// an index signature works too, also that of an interface
interface Scores {
  readonly [name: string]: Result<number, 'nan'>
}
declare const scores: Scores
const collected = all(scores)
expectType<Equal<typeof collected, Result<{ [name: string]: number }, 'nan'>>>(true)
// and one with fixed keys, some of them optional
interface Form {
  readonly name: Result<string, 'empty'>
  readonly age?: Result<number, 'nan'>
}
declare const form: Form
const submitted = all(form)
expectType<Equal<typeof submitted, Result<{ name: string; age?: number }, 'empty' | 'nan'>>>(true)
// @ts-expect-error: a function is not a record
all(() => num)
// a generic helper over records, whose keys are not known yet
export const allOf = <R extends Record<string, Result<unknown, string>>>(results: R) => all(results)
expectType<Equal<ReturnType<typeof allOf<{ a: typeof num }>>, Result<{ a: number }, 'nan'>>>(true)

// a union of Results in any iterable
declare const branches: ReadonlySet<typeof num | typeof str>
const fromBranches = all(branches)
expectType<Equal<typeof fromBranches, Result<(number | string)[], 'nan' | 'empty'>>>(true)

// ---------- gen, genAsync ----------

// every yielded and returned error is inferred
const generated = gen(function* () {
  const n = yield* num
  const s = yield* str
  return n > 0 ? ok(`${s}${n}`) : err('negative')
})
expectType<Equal<typeof generated, Result<string, 'nan' | 'empty' | 'negative'>>>(true)
// @ts-expect-error: the body must return a Result
gen(function* () {
  return yield* num
})
// @ts-expect-error: a forgotten `*`
gen(function* () {
  yield onlyErr
  return ok()
})

declare const fetchNum: () => AsyncResult<number, 'timeout'>
// `this` of the body is the first argument: private fields, static members, no annotation
class Service {
  static readonly region = 'eu'
  readonly #factor = 2

  parse(): Result<number, 'nan'> {
    return num
  }

  double() {
    return gen(this, function* () {
      return ok((yield* this.parse()) * this.#factor)
    })
  }

  doubleAsync() {
    return genAsync(this, async function* () {
      return ok((yield* await fetchNum()) * (yield* this.parse()) * this.#factor)
    })
  }

  static where() {
    return gen(this, function* () {
      return ok(yield* ok(this.region))
    })
  }

  misspelled() {
    return gen(this, function* () {
      // @ts-expect-error: no such member
      return ok(yield* ok(this.missing))
    })
  }

  readonly safeScale = wrap(function (this: Service, by: number) {
    return this.#factor * by
  })
  readonly safeScaleAsync = wrapAsync(function (this: Service, by: number) {
    return this.#factor * by
  })
}
const service = new Service()
const doubled = service.double()
expectType<Equal<typeof doubled, Result<number, 'nan'>>>(true)
const doubledAsync = service.doubleAsync()
expectType<Equal<typeof doubledAsync, AsyncResult<number, 'timeout' | 'nan'>>>(true)
const where = Service.where()
expectType<Equal<typeof where, Result<string, never>>>(true)

// a wrapped function that declares its `this` still needs it
const scaled = service.safeScale(2)
expectType<Equal<typeof scaled, Result<number>>>(true)
const { safeScale, safeScaleAsync } = service
// @ts-expect-error: called without its `this`
safeScale(2)
// @ts-expect-error: called without its `this`
void safeScaleAsync(2)
// also with a mapper
const needsThis = wrap(function (this: Service) {
  return this.parse()
}, zero)
const needsThisAsync = wrapAsync(function (this: Service) {
  return this.parse()
}, zero)
// @ts-expect-error: called without its `this`
needsThis()
// @ts-expect-error: called without its `this`
void needsThisAsync()
// the errors that a body with a `this` returns are inferred like the yielded ones
const fromSelf = gen(service, function* () {
  return (yield* num) > 0 ? num : err('negative')
})
expectType<Equal<typeof fromSelf, Result<number, 'nan' | 'negative'>>>(true)
const fromSelfAsync = genAsync(service, async function* () {
  return (yield* await fetchNum()) > 0 ? num : err('negative')
})
expectType<Equal<typeof fromSelfAsync, AsyncResult<number, 'timeout' | 'nan' | 'negative'>>>(true)
// a wrapper of any function sees the form with the body alone
declare const traced: <Args extends unknown[], R>(f: (...args: Args) => R) => (...args: Args) => R
traced(gen)(function* () {
  return ok(yield* num)
})
void traced(genAsync)(async function* () {
  return ok(yield* await fetchNum())
})
expectType<Equal<Parameters<typeof gen>['length'], 1>>(true)
expectType<Equal<Parameters<typeof genAsync>['length'], 1>>(true)
// one that does not declare it can be called anywhere, as before
const free = wrap((n: number) => n)
expectType<Equal<typeof free, (n: number) => Result<number>>>(true)
const generatedAsync = genAsync(async function* () {
  const n = yield* await fetchNum()
  const s = yield* str
  return n > 0 ? ok(`${s}${n}`) : err('negative')
})
expectType<Equal<typeof generatedAsync, AsyncResult<string, 'timeout' | 'empty' | 'negative'>>>(true)
// @ts-expect-error: the body must return a Result
void genAsync(async function* () {
  return yield* num
})
// @ts-expect-error: a forgotten `*`
void genAsync(async function* () {
  yield onlyErr
  return ok()
})
void genAsync(async function* () {
  // @ts-expect-error: an AsyncResult must be awaited before `yield*`
  yield* fetchNum()
  return ok()
})

// ---------- rollbackOnErr ----------

interface Tx {
  insert: () => Promise<void>
}
declare const transaction: <R>(callback: (tx: Tx) => Promise<R>) => Promise<R>
// a wrapper, written once per project: the payload types and the transaction reach the caller
const inTransaction = <T, E>(body: (tx: Tx) => AsyncResult<T, E>): AsyncResult<T, E> =>
  rollbackOnErr(callback => transaction(callback), body)
const rolledBack = inTransaction(async tx => {
  expectType<Equal<typeof tx, Tx>>(true)
  return fetchNum()
})
expectType<Equal<typeof rolledBack, AsyncResult<number, 'timeout'>>>(true)
// inline, the parameter of the body names the transaction type
const annotated = rollbackOnErr(transaction, async (tx: Tx) => {
  await tx.insert()
  return Math.random() > 0.5 ? ok(1) : err('no')
})
expectType<Equal<typeof annotated, AsyncResult<number, 'no'>>>(true)
void rollbackOnErr(
  // @ts-expect-error: the promise of the transaction must be returned
  callback => {
    void transaction(callback)
  },
  (_tx: Tx) => ok(1),
)
// @ts-expect-error: the body must return a Result
void rollbackOnErr(transaction, async (_tx: Tx) => 1)
void rollbackOnErr(
  // @ts-expect-error: not the transaction this driver passes
  callback => transaction(callback),
  async (_tx: { rollback: () => void }) => ok(1),
)

// ---------- ResultPromise ----------

declare const rp: ResultPromise<number, DomainError>
expectType<Assignable<typeof rp, AsyncResult<number, DomainError>>>(true)
expectType<Equal<Awaited<typeof rp>, Result<number, DomainError>>>(true)
// `then` and friends hand out plain promises
expectType<Equal<ReturnType<typeof rp.finally>, Promise<Result<number, DomainError>>>>(true)
expectType<Equal<(typeof ResultPromise)[typeof Symbol.species], PromiseConstructor>>(true)

const fromResult = ResultPromise.from(num)
expectType<Equal<typeof fromResult, ResultPromise<number, 'nan'>>>(true)
const fromAsyncResult = ResultPromise.from(fetchNum())
expectType<Equal<typeof fromAsyncResult, ResultPromise<number, 'timeout'>>>(true)
declare const thenableResult: PromiseLike<Result<number, 'nan'>>
const fromLike = ResultPromise.from(thenableResult)
expectType<Equal<typeof fromLike, ResultPromise<number, 'nan'>>>(true)
// @ts-expect-error: not a Result
void ResultPromise.from(1)

const rpSame = rp.map(n => n)
expectType<Equal<typeof rpSame, ResultPromise<number, DomainError>>>(true)
const rpText = rp.map(async n => String(n))
expectType<Equal<typeof rpText, ResultPromise<string, DomainError>>>(true)
const rpThenable = rp.map(() => thenable)
expectType<Equal<typeof rpThenable, ResultPromise<number, DomainError>>>(true)
const rpNested = rp.map(nested)
expectType<Equal<typeof rpNested, ResultPromise<number, DomainError>>>(true)

const rpSameError = rp.mapErr(e => e)
expectType<Equal<typeof rpSameError, ResultPromise<number, DomainError>>>(true)
const rpMappedErr = rp.mapErr(async () => ({ type: 'A' }))
expectType<Equal<typeof rpMappedErr, ResultPromise<number, A>>>(true)
const rpSyncErr = rp.mapErr(() => ({ type: 'A' }))
expectType<Equal<typeof rpSyncErr, ResultPromise<number, A>>>(true)
const rpThenableErr = rp.mapErr(() => thenable)
expectType<Equal<typeof rpThenableErr, ResultPromise<number, number>>>(true)
const rpNestedErr = rp.mapErr(nested)
expectType<Equal<typeof rpNestedErr, ResultPromise<number, number>>>(true)

const rpChained = rp.andThen(async n => (n > 0 ? ok(String(n)) : err('neg')))
expectType<Equal<typeof rpChained, ResultPromise<string, DomainError | 'neg'>>>(true)
// a step may return a Result on one branch and a promise of one on the other
const rpMixed = rp.andThen(n => (n > 0 ? str : fetchNum()))
expectType<Equal<typeof rpMixed, ResultPromise<string | number, DomainError | 'empty' | 'timeout'>>>(true)
// @ts-expect-error: the step must return a Result
void rp.andThen(n => n)

const rpRecovered = rp.orElse(async e => (e.type === 'NotFound' ? str : err('gone')))
expectType<Equal<typeof rpRecovered, ResultPromise<number | string, 'empty' | 'gone'>>>(true)
void rp.orElse(e => ok(expectType<Equal<typeof e, DomainError>>(true)))
// @ts-expect-error: the fallback must return a Result
void rp.orElse(() => 0)

const rpCaught = rp.catchTag('NotFound', async e => ok(e.id))
expectType<Equal<typeof rpCaught, ResultPromise<number | string, Conflict>>>(true)
const rpCaughtInto = rp.catchTag('Conflict', () => str)
expectType<Equal<typeof rpCaughtInto, ResultPromise<number | string, NotFound | 'empty'>>>(true)
// @ts-expect-error: unknown tag
void rp.catchTag('Nope', () => ok(0))
// @ts-expect-error: the handler must return a Result
void rp.catchTag('NotFound', e => e.id)

const rpInspected = rp.inspect(n => expectType<Equal<typeof n, number>>(true))
expectType<Equal<typeof rpInspected, ResultPromise<number, DomainError>>>(true)
const rpInspectedErr = rp.inspectErr(e => expectType<Equal<typeof e, DomainError>>(true))
expectType<Equal<typeof rpInspectedErr, ResultPromise<number, DomainError>>>(true)

const rpMatched = rp.match({ ok: n => n, err: e => e.type })
expectType<Equal<typeof rpMatched, Promise<number | 'NotFound' | 'Conflict'>>>(true)
const rpMatchedNested = rp.match({ ok: nested, err: () => thenable })
expectType<Equal<typeof rpMatchedNested, Promise<number>>>(true)
const rpMatchedOne = rp.match<string>({ ok: String, err: e => e.type })
expectType<Equal<typeof rpMatchedOne, Promise<string>>>(true)
// @ts-expect-error: one type argument is the result of both handlers
void rp.match<string>({ ok: String, err: () => 0 })

const rpUnwrapped = rp.unwrap()
expectType<Equal<typeof rpUnwrapped, Promise<number>>>(true)
const rpExpected = rp.expect('checked above')
expectType<Equal<typeof rpExpected, Promise<number>>>(true)
// a fallback that is a promise is awaited, so it does not show up in the value type
const rpOr = rp.unwrapOr(Promise.resolve('none'))
expectType<Equal<typeof rpOr, Promise<number | string>>>(true)
const rpOrElse = rp.unwrapOrElse(async e => e.type)
expectType<Equal<typeof rpOrElse, Promise<number | 'NotFound' | 'Conflict'>>>(true)

// ---------- tags: TagOf, ByTag, WithoutTag, TagHandlers ----------

expectType<Equal<TagOf<DomainError>, 'NotFound' | 'Conflict'>>(true)
expectType<Equal<TagOf<KindError, 'kind'>, 'Timeout' | 'Offline'>>(true)
expectType<Equal<TagOf<Error>, never>>(true)
expectType<Equal<ByTag<DomainError, 'Conflict'>, Conflict>>(true)
expectType<Equal<ByTag<KindError, 'Offline', 'kind'>, { kind: 'Offline' }>>(true)
expectType<Equal<ByTag<HttpError, 'Status'>, { type: 'Status'; status: number }>>(true)
// a member with several tags is kept, with its tag narrowed
expectType<Equal<ByTag<HttpError, 'Timeout'>, UrlError & { readonly type: 'Timeout' }>>(true)
expectType<Equal<WithoutTag<DomainError, 'NotFound'>, Conflict>>(true)
expectType<Equal<WithoutTag<KindError, 'Offline', 'kind'>, { kind: 'Timeout'; ms: number }>>(true)
expectType<Equal<WithoutTag<HttpError, 'Status'>, UrlError>>(true)
// it stays when only one of its tags is handled, and so does an error without a tag
expectType<Equal<WithoutTag<HttpError, 'Timeout'>, HttpError>>(true)
expectType<Equal<WithoutTag<DomainError | Error, 'NotFound'>, Conflict | Error>>(true)
// a union of tags removes nothing, not even a member with exactly those tags: it handles only one of them
expectType<Equal<WithoutTag<UrlError, UrlError['type']>, UrlError>>(true)
expectType<Equal<WithoutTag<DomainError, DomainError['type']>, DomainError>>(true)
// nor does a tag typed as any string, any number or a pattern: the error may have another one
expectType<Equal<WithoutTag<{ type: string }, string>, { type: string }>>(true)
expectType<Equal<WithoutTag<{ type: number }, number>, { type: number }>>(true)
expectType<Equal<WithoutTag<{ type: `E${number}` }, `E${number}`>, { type: `E${number}` }>>(true)
// a number or a unique symbol is a single tag like any other
declare const symbolTag: unique symbol
expectType<Equal<WithoutTag<{ type: 404 } | Conflict, 404>, Conflict>>(true)
expectType<Equal<WithoutTag<{ type: typeof symbolTag } | Conflict, typeof symbolTag>, Conflict>>(true)
// a tag typed as any string is narrowed too
declare const loose: { type: string; data: unknown }
if (isTagged(loose, 'Ping')) expectType<Equal<typeof loose.type, 'Ping'>>(true)

type Handlers = TagHandlers<DomainError, string>
const handlers: Handlers = { NotFound: e => e.id, Conflict: e => String(e.version) }
const handled = matchTag(domain, handlers)
expectType<Equal<typeof handled, string>>(true)
expectType<Equal<ReturnType<TagHandlers<DomainError>['NotFound']>, unknown>>(true)
// @ts-expect-error: a handler is missing
const missingHandler: Handlers = { NotFound: e => e.id }
// @ts-expect-error: a misspelled tag
const misspelled: Handlers = { ...handlers, conflict: () => '' }
// @ts-expect-error: a handler returns the wrong type
const wrongResult: Handlers = { ...handlers, NotFound: () => 1 }
// @ts-expect-error: a handler takes the wrong member
const wrongMember: Handlers = { ...handlers, NotFound: (e: Conflict) => e.type }
// @ts-expect-error: an untagged error has no handlers
type Untagged = TagHandlers<Error>
// @ts-expect-error: handlers are read-only
handlers.NotFound = () => ''

// ---------- isTagged, matchTag ----------

if (isTagged(domain, 'Conflict')) expectType<Equal<typeof domain, Conflict>>(true)
else expectType<Equal<typeof domain, NotFound>>(true)
// which tag of a union it is, nobody knows: the error may still have any of them
declare const someTag: DomainError['type']
if (isTagged(domain, someTag)) expectType<Equal<typeof domain.type, DomainError['type']>>(true)
else expectType<Equal<typeof domain, DomainError>>(true)
if (isTagged(http, 'Timeout')) expectType<Equal<typeof http.type, 'Timeout'>>(true)
// @ts-expect-error: unknown tag
isTagged(domain, 'Nope')

// each handler gets its member; the results are unioned
const described = matchTag(domain, { NotFound: e => e.id, Conflict: e => e.version })
expectType<Equal<typeof described, string | number>>(true)
const httpText = matchTag(http, { Network: e => e.url, Timeout: e => e.type, Status: e => e.status })
expectType<Equal<typeof httpText, string | number>>(true)
// @ts-expect-error: missing Conflict handler
matchTag(domain, { NotFound: e => e.id })
// @ts-expect-error: a handler for a tag the error cannot have
matchTag(domain, { NotFound: e => e.id, Conflict: e => e.version, Gone: () => 0 })
// a table declared before the call may have more handlers than this error needs
declare const onlyNotFound: NotFound
const fromTable = matchTag(onlyNotFound, handlers)
expectType<Equal<typeof fromTable, string>>(true)
const mixedHandlers = { NotFound: (e: NotFound) => e.id, Conflict: () => 409 }
const fromMixed = matchTag(domain, mixedHandlers)
expectType<Equal<typeof fromMixed, string | number>>(true)
// the result then includes what the extra handlers return: wider than needed, never wrong
const sharedHandlers = { ...mixedHandlers, Gone: () => true }
const fromSharedTable = matchTag(domain, sharedHandlers)
expectType<Equal<typeof fromSharedTable, string | number | boolean>>(true)
const partial = { NotFound: () => 404 }
// @ts-expect-error: missing Conflict handler, also in a table
matchTag(domain, partial)
// and a generic function can pass its table on
const describe = <E extends { readonly type: string }>(e: E, texts: TagHandlers<E, string>) => matchTag(e, texts)
const describedDomain = describe(domain, handlers)
expectType<Equal<typeof describedDomain, string>>(true)
// @ts-expect-error: an untagged error cannot be matched
matchTag(new Error('boom'), {})

// ---------- taggedBy, TaggedBy ----------

const byKind = taggedBy('kind')
expectType<Equal<typeof byKind, TaggedBy<'kind'>>>(true)
if (byKind.isTagged(kindError, 'Timeout')) expectType<Equal<typeof kindError, { kind: 'Timeout'; ms: number }>>(true)
else expectType<Equal<typeof kindError, { kind: 'Offline' }>>(true)
// @ts-expect-error: unknown tag
byKind.isTagged(kindError, 'Nope')
// @ts-expect-error: the value of another field is not a tag
byKind.isTagged(kindError, 5)

declare const kindHandlers: TagHandlers<KindError, number, 'kind'>
const kindNumber = byKind.matchTag(kindError, kindHandlers)
expectType<Equal<typeof kindNumber, number>>(true)
// each handler gets its member
const kindMember = byKind.matchTag(kindError, { Timeout: e => e, Offline: e => e })
expectType<Equal<typeof kindMember, KindError>>(true)
// @ts-expect-error: missing Offline handler
byKind.matchTag(kindError, { Timeout: e => e.ms })
// @ts-expect-error: a handler for a tag the error cannot have
byKind.matchTag(kindError, { Timeout: e => e.ms, Offline: () => 0, Gone: () => 0 })
const countKind = <E extends { readonly kind: string }>(e: E, counts: TagHandlers<E, number, 'kind'>) =>
  byKind.matchTag(e, counts)
const kindCount = countKind(kindError, kindHandlers)
expectType<Equal<typeof kindCount, number>>(true)
declare const timeout: Extract<KindError, { kind: 'Timeout' }>
const kindFromTable = byKind.matchTag(timeout, kindHandlers)
expectType<Equal<typeof kindFromTable, number>>(true)
// @ts-expect-error: tagged by `type`, not by `kind`
byKind.matchTag(domain, {})

declare const someKind: KindError['kind']
if (!byKind.isTagged(kindError, someKind)) expectType<Equal<typeof kindError, KindError>>(true)
declare const kindFailed: Result<string, KindError>
const kindCaughtOfUnion = byKind.catchTag(kindFailed as typeof kindFailed | typeof num, 'Offline', () => ok(true))
expectType<Equal<OkOf<typeof kindCaughtOfUnion>, string | number | boolean>>(true)
expectType<Equal<ErrOf<typeof kindCaughtOfUnion>, { kind: 'Timeout'; ms: number } | 'nan'>>(true)
const kindCaught = byKind.catchTag(kindFailed, 'Offline', () => ok(0))
expectType<Equal<typeof kindCaught, Result<string | number, { kind: 'Timeout'; ms: number }>>>(true)
const kindCaughtInto = byKind.catchTag(kindFailed, 'Timeout', e => ok(e))
expectType<Equal<typeof kindCaughtInto, Result<string | { kind: 'Timeout'; ms: number }, { kind: 'Offline' }>>>(true)
const kindCaughtFailing = byKind.catchTag(kindFailed, 'Timeout', e => err(e.ms))
expectType<Equal<typeof kindCaughtFailing, Result<string, { kind: 'Offline' } | number>>>(true)
declare function crash(): never
const kindRethrown = byKind.catchTag(kindFailed, 'Offline', (): never => crash())
// a handler that only throws adds no error
expectType<Equal<ErrOf<typeof kindRethrown>, { kind: 'Timeout'; ms: number }>>(true)
// @ts-expect-error: unknown tag
byKind.catchTag(kindFailed, 'Nope', () => ok(0))
// @ts-expect-error: the value of another field is not a tag
byKind.catchTag(kindFailed, 5, () => ok(0))

// @ts-expect-error: the helpers are read-only
byKind.isTagged = taggedBy('kind').isTagged
// @ts-expect-error: the helpers are read-only
byKind.matchTag = taggedBy('kind').matchTag
// @ts-expect-error: the helpers are read-only
byKind.catchTag = taggedBy('kind').catchTag
// @ts-expect-error: a field name, not an object
taggedBy({})

// ---------- OkOf, ErrOf ----------

// a Result, a promise or thenable of one, or a function with any parameters returning either
expectType<Equal<OkOf<typeof num>, number>>(true)
expectType<Equal<ErrOf<typeof num>, 'nan'>>(true)
expectType<Equal<OkOf<AsyncResult<number, 'nan'>>, number>>(true)
expectType<Equal<ErrOf<AsyncResult<number, 'nan'>>, 'nan'>>(true)
expectType<Equal<OkOf<typeof thenableResult>, number>>(true)
expectType<Equal<ErrOf<typeof thenableResult>, 'nan'>>(true)
expectType<Equal<OkOf<(id: string, force: boolean) => typeof num>, number>>(true)
expectType<Equal<ErrOf<(...ids: string[]) => AsyncResult<number, 'nan'>>, 'nan'>>(true)
expectType<Equal<OkOf<Ok<number> | Ok<string>>, number | string>>(true)
expectType<Equal<ErrOf<typeof num | typeof str>, 'nan' | 'empty'>>(true)
// anything else has neither
expectType<Equal<OkOf<{ value: number }>, never>>(true)
expectType<Equal<ErrOf<{ error: 'nan' }>, never>>(true)
expectType<Equal<OkOf<Err<number, 'nan'>>, never>>(true)
expectType<Equal<ErrOf<Ok<number, 'nan'>>, never>>(true)

// ---------- setMessages, Messages ----------

// a text is a string or a function; only the one for matchTag receives something
expectType<
  Equal<
    Messages,
    {
      readonly unwrap: string | (() => string)
      readonly unwrapErr: string | (() => string)
      readonly assertOk: string | (() => string)
      readonly assertErr: string | (() => string)
      readonly matchTag: string | ((tag: string) => string)
      readonly fromJSON: string | (() => string)
      readonly gen: string | (() => string)
      readonly rollbackOnErr: string | (() => string)
      readonly nonError: string | (() => string)
    }
  >
>(true)
expectType<Equal<english.Messages, Messages>>(true)
expectType<Equal<ReturnType<typeof setMessages>, void>>(true)
setMessages({})
setMessages({ unwrap: () => 'Unexpected failure', matchTag: tag => `Unhandled case ${tag.toUpperCase()}` })
// @ts-expect-error: unknown message key
setMessages({ unknownKey: 'text' })
// @ts-expect-error: only the matchTag text receives something
setMessages({ unwrap: (tag: string) => tag })
// a module works as a map: ours, also through a dynamic import
setMessages(english)
declare const loadMessages: () => Promise<typeof import('./messages.ts')>
void loadMessages().then(setMessages)

// ---------- /messages: the English texts, defineMessages ----------

expectType<Equal<(typeof english)[Exclude<keyof Messages, 'matchTag'>], string>>(true)
expectType<Equal<typeof english.matchTag, (tag: string) => string>>(true)

const defined = english.defineMessages(english)
expectType<Equal<typeof defined, Messages>>(true)
english.defineMessages({ ...english, unwrap: 'Unexpected failure', gen: () => 'No yield in finally' })
english.defineMessages({ ...english, matchTag: tag => tag.toUpperCase() })
// as read from JSON, or translated at run time: plain `string`, not a literal
declare const translated: Record<keyof Messages, string>
english.defineMessages(translated)

declare const incomplete: Omit<Record<keyof Messages, string>, 'gen'>
// @ts-expect-error: a text is missing
english.defineMessages(incomplete)
english.defineMessages({
  ...incomplete,
  // @ts-expect-error: a misspelled key
  gne: 'No yield in finally',
})
english.defineMessages({
  ...english,
  // @ts-expect-error: a misspelled key, although the spread has the right one
  unWrap: 'Unexpected failure',
})
english.defineMessages({
  ...english,
  // @ts-expect-error: an empty text is still to be written
  unwrap: '',
})
