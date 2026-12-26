// Compile-time checks only (run by `tsc`, never executed).
import type { AsyncResult, ByTag, Err, ErrOf, Ok, OkOf, TagOf } from './result.ts'
import {
  assertErr,
  assertOk,
  err,
  Err as ErrClass,
  isTagged,
  ok,
  Ok as OkClass,
  Result,
  ResultPromise,
  taggedBy,
} from './result.ts'

type Equal<A, B> = (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false
const expectType = <T extends true>(_: T) => {}

declare const num: Result<number, 'nan'>
declare const str: Result<string, 'empty'>

// `Result` is both a type and a value
expectType<Equal<typeof num, Ok<number, 'nan'> | Err<number, 'nan'>>>(true)
expectType<Equal<ReturnType<typeof Result.ok<number>>, Result<number, never>>>(true)

// narrowing
if (num.ok) expectType<Equal<typeof num.value, number>>(true)
else expectType<Equal<typeof num.error, 'nan'>>(true)
if (num.isErr()) expectType<Equal<typeof num.error, 'nan'>>(true)

// error types accumulate through andThen, are replaced by mapErr/orElse
const chained = num.andThen((n): Result<string, 'empty'> => (n > 0 ? ok(String(n)) : err('empty')))
expectType<Equal<typeof chained, Result<string, 'nan' | 'empty'>>>(true)
expectType<Equal<ReturnType<typeof num.mapErr<Error>>, Result<number>>>(true)
expectType<Equal<ReturnType<typeof num.orElse<string, never>>, Result<number | string, never>>>(true)

// ok() without a value is Result<void>
const unit = ok()
expectType<Equal<typeof unit, Result<void, never>>>(true)

// all: tuple input keeps per-position types; errors are unioned
const tuple = Result.all([num, str])
expectType<Equal<typeof tuple, Result<[number, string], 'nan' | 'empty'>>>(true)

// gen infers the union of every yielded and returned error
const g = Result.gen(function* () {
  const n = yield* num
  const s = yield* str
  return n > 0 ? ok(`${s}${n}`) : err('negative')
})
expectType<Equal<typeof g, Result<string, 'nan' | 'empty' | 'negative'>>>(true)

// err keeps literal types (no `as const` needed)
const notFound = err({ type: 'NotFound', id: 1 })
expectType<Equal<typeof notFound, Result<never, { readonly type: 'NotFound'; readonly id: 1 }>>>(true)

// genAsync returns a promise of the same shape
declare const fetchNum: () => AsyncResult<number, 'timeout'>
const ga = Result.genAsync(async function* () {
  const n = yield* await fetchNum()
  return ok(n)
})
expectType<Equal<typeof ga, AsyncResult<number, 'timeout'>>>(true)

// unwrap on a known Err is `never`
declare const e: Err<number, string>
expectType<Equal<ReturnType<typeof e.unwrap>, never>>(true)

// @ts-expect-error: value is not accessible before narrowing
num.value

// ---------- higher-order type utilities ----------

type DomainError = { type: 'NotFound'; id: string } | { type: 'Conflict'; version: number }
declare const dr: Result<number, DomainError>

// OkOf / ErrOf see through functions and promises
declare function service(id: string): AsyncResult<{ id: string }, DomainError>
expectType<Equal<OkOf<typeof service>, { id: string }>>(true)
expectType<Equal<ErrOf<typeof service>, DomainError>>(true)
expectType<Equal<ErrOf<ReturnType<typeof service>>, DomainError>>(true)

// TagOf / ByTag
expectType<Equal<TagOf<DomainError>, 'NotFound' | 'Conflict'>>(true)
expectType<Equal<ByTag<DomainError, 'Conflict'>, { type: 'Conflict'; version: number }>>(true)
expectType<Equal<TagOf<Error>, never>>(true)

// catchTag removes the handled tag from the error union
const recovered = dr.catchTag('NotFound', () => ok(0))
expectType<Equal<typeof recovered, Result<number, { type: 'Conflict'; version: number }>>>(true)
// @ts-expect-error: unknown tag
dr.catchTag('Nope', () => ok(0))

// matchTag is exhaustive and returns the union of handler results
declare const de: DomainError
const described = Result.matchTag(de, { NotFound: e => e.id, Conflict: e => e.version })
expectType<Equal<typeof described, string | number>>(true)
// @ts-expect-error: missing Conflict handler
Result.matchTag(de, { NotFound: e => e.id })

// wrap keeps parameters
const div = Result.wrap((a: number, b: number) => a / b)
expectType<Equal<typeof div, (a: number, b: number) => Result<number>>>(true)
const load = Result.wrapAsync(async (id: string) => ({ id }))
expectType<Equal<typeof load, (id: string) => AsyncResult<{ id: string }>>>(true)

// all over a record keeps keys
const rec = Result.all({ n: num, s: str })
expectType<Equal<typeof rec, Result<{ n: number; s: string }, 'nan' | 'empty'>>>(true)

// ---------- assertions & guards ----------

declare const a1: Result<number, string>
assertOk(a1)
expectType<Equal<typeof a1.value, number>>(true)

declare const a2: Result<number, string>
assertErr(a2)
expectType<Equal<typeof a2.error, string>>(true)

// instanceof keeps the type arguments
declare const a3: Result<number, string>
if (a3 instanceof OkClass) expectType<Equal<typeof a3, Ok<number, string>>>(true)
if (a3 instanceof ErrClass) expectType<Equal<typeof a3, Err<number, string>>>(true)

// isTagged narrows a tagged union
if (isTagged(de, 'Conflict')) expectType<Equal<typeof de, { type: 'Conflict'; version: number }>>(true)
// @ts-expect-error: unknown tag
isTagged(de, 'Nope')

// one member may carry several tags: the handler gets that member, with the tag narrowed
type HttpError = { type: 'Network' | 'Timeout'; url: string } | { type: 'Status'; status: number }
declare const he: HttpError
const httpText = Result.matchTag(he, { Network: e => e.url, Timeout: e => e.type, Status: e => e.status })
expectType<Equal<typeof httpText, string | number>>(true)
declare const hr: Result<number, HttpError>
hr.catchTag('Network', e => ok(e.url.length))
if (Result.isTagged(he, 'Timeout')) expectType<Equal<typeof he.type, 'Timeout'>>(true)
expectType<Equal<ByTag<HttpError, 'Status'>, { type: 'Status'; status: number }>>(true)

// @ts-expect-error: a Result is iterable, but `all` takes a collection: all([r]), not all(r)
Result.all(num)

// ---------- taggedBy: another discriminant key ----------

type KindError = { kind: 'Timeout'; ms: number } | { kind: 'Offline' }
declare const ke: KindError
const byKind = taggedBy('kind')
expectType<Equal<TagOf<KindError, 'kind'>, 'Timeout' | 'Offline'>>(true)
if (byKind.isTagged(ke, 'Timeout')) expectType<Equal<typeof ke, { kind: 'Timeout'; ms: number }>>(true)
const kindText = byKind.matchTag(ke, { Timeout: e => e.ms, Offline: () => 'offline' })
expectType<Equal<typeof kindText, number | string>>(true)
// @ts-expect-error: missing Offline handler
byKind.matchTag(ke, { Timeout: e => e.ms })
declare const kr: Result<string, KindError>
const kindRecovered = byKind.catchTag(kr, 'Offline', () => ok(0))
expectType<Equal<typeof kindRecovered, Result<string | number, { kind: 'Timeout'; ms: number }>>>(true)
// @ts-expect-error: unknown tag
byKind.catchTag(kr, 'Nope', () => ok(0))

// ---------- ResultPromise ----------

declare const rp: ResultPromise<number, DomainError>
// assignable where an AsyncResult is expected
const asAsync: AsyncResult<number, DomainError> = rp
void asAsync
expectType<Equal<Awaited<typeof rp>, Result<number, DomainError>>>(true)
expectType<Equal<typeof ResultPromise.from<typeof num>, (source: typeof num) => ResultPromise<number, 'nan'>>>(true)
const rpMapped = rp.map(async n => String(n))
expectType<Equal<typeof rpMapped, ResultPromise<string, DomainError>>>(true)
const rpChained = rp.andThen(async n => (n > 0 ? ok(n) : err({ type: 'Negative' })))
expectType<Equal<typeof rpChained, ResultPromise<number, DomainError | { readonly type: 'Negative' }>>>(true)
// a step may return a Result or a promise of one: both sides are unioned
const rpMixed = rp.andThen(n => (n > 0 ? ok(String(n)) : Promise.resolve(err('neg'))))
expectType<Equal<typeof rpMixed, ResultPromise<string, DomainError | 'neg'>>>(true)
const rpRecovered = rp.catchTag('NotFound', () => ok('none'))
expectType<Equal<typeof rpRecovered, ResultPromise<number | string, { type: 'Conflict'; version: number }>>>(true)
// an async fallback is awaited, so its Promise does not show up in the value type
const rpFallback = rp.unwrapOrElse(async () => 'none')
expectType<Equal<typeof rpFallback, Promise<number | string>>>(true)
const rpFallbackValue = rp.unwrapOr(Promise.resolve('none'))
expectType<Equal<typeof rpFallbackValue, Promise<number | string>>>(true)
const rpMatched = rp.match({ ok: n => n, err: e => e.type })
expectType<Equal<typeof rpMatched, Promise<number | 'NotFound' | 'Conflict'>>>(true)
// @ts-expect-error: unknown tag
void rp.catchTag('Nope', () => ok(0))

// ---------- error mappers keep literal types (`const E` / `const F`) ----------

type A = { readonly type: 'A' }
type B = { readonly type: 'B' }
const mapped = num.mapErr(() => ({ type: 'A' }))
expectType<Equal<typeof mapped, Result<number, A>>>(true)
const branched = num.mapErr(e => (e === 'nan' ? { type: 'A' } : { type: 'B' }))
expectType<Equal<TagOf<ErrOf<typeof branched>>, 'A' | 'B'>>(true)
declare const onlyErr: Err<number, 'nan'>
const errMapped = onlyErr.mapErr(() => ({ type: 'A' }))
expectType<Equal<typeof errMapped, Result<number, A>>>(true)
const rpMappedErr = rp.mapErr(async () => ({ type: 'A' }))
expectType<Equal<typeof rpMappedErr, ResultPromise<number, A>>>(true)
const tried = Result.try(
  () => 1,
  () => ({ type: 'A' }),
)
expectType<Equal<typeof tried, Result<number, A>>>(true)
const awaited = Result.fromAsync(
  async () => 1,
  () => ({ type: 'A' }),
)
expectType<Equal<typeof awaited, AsyncResult<number, A>>>(true)
const wrapped = Result.wrap(
  (n: number) => n,
  () => ({ type: 'A' }),
)
expectType<Equal<typeof wrapped, (n: number) => Result<number, A>>>(true)
const wrappedAsync = Result.wrapAsync(
  async (n: number) => n,
  () => ({ type: 'A' }),
)
expectType<Equal<typeof wrappedAsync, (n: number) => AsyncResult<number, A>>>(true)

// a declared mutable error type still accepts an inline mapper
type Mutable = { type: 'A'; ids: string[] }
const toMutable: Result<number, Mutable> = num.mapErr(e => ({ type: 'A', ids: [e] }))
expectType<Equal<typeof toMutable, Result<number, Mutable>>>(true)

// ---------- variance: covariant in T and E, inferred without `out` ----------

type Assignable<From, To> = [From] extends [To] ? true : false
expectType<Assignable<Ok<A, A>, Ok<A | B, A | B>>>(true)
expectType<Assignable<Err<A, A>, Err<A | B, A | B>>>(true)
expectType<Assignable<ResultPromise<A, A>, ResultPromise<A | B, A | B>>>(true)
expectType<Equal<Assignable<Ok<A | B, A>, Ok<A, A>>, false>>(true)
expectType<Equal<Assignable<Err<A, A | B>, Err<A, A>>, false>>(true)
expectType<Equal<Assignable<ResultPromise<A | B, A>, ResultPromise<A, A>>, false>>(true)
expectType<Equal<Assignable<ResultPromise<A, A | B>, ResultPromise<A, A>>, false>>(true)

// ---------- setMessages ----------

Result.setMessages({ unwrap: 'Unexpected failure', matchTag: tag => `Unhandled case ${tag.toUpperCase()}` })
// @ts-expect-error: unknown message key
Result.setMessages({ unknownKey: 'text' })
// a text may be a function, evaluated when the error is thrown; a plain string is fine for matchTag too
Result.setMessages({ unwrap: () => 'Unexpected failure', matchTag: 'Unhandled case' })
// @ts-expect-error: only the matchTag text receives something
Result.setMessages({ unwrap: (tag: string) => tag })

// a module works as a map: ours, and through a dynamic import
declare const loadMessages: () => Promise<typeof import('./messages.ts')>
void loadMessages().then(Result.setMessages)
