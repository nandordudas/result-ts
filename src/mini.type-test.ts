// What the public types of /mini infer and reject. Checked by `tsc`, never executed;
// test/consumer.test.ts compiles this file against the published declarations too.

import type { AsyncResult, Err, ErrOf, Ok, OkOf, Result } from './mini.ts'
import {
  all,
  andThen,
  err,
  fromAsync,
  gen,
  genAsync,
  map,
  mapErr,
  matchTag,
  ok,
  tryCatch,
  unwrapOr,
  use,
} from './mini.ts'
import type * as full from './result.ts'
import { fromJSON } from './result.ts'

type Equal<A, B> = (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false
const expectType = <T extends true>(_: T) => {}

type DomainError = { type: 'NotFound'; id: string } | { type: 'Conflict'; version: number }

declare const num: Result<number, 'nan'>
declare const str: Result<string, 'empty'>
declare const fullNum: full.Result<number, 'nan'>
declare const domain: DomainError
declare const unknownValue: unknown
declare const load: () => Promise<number>

// ---------- create and narrow ----------

const nothing = ok()
const failure = err({ type: 'NotFound', id: 1 })
expectType<Equal<typeof nothing, Ok<void>>>(true)
expectType<Equal<typeof failure, Err<{ readonly type: 'NotFound'; readonly id: 1 }>>>(true)

// @ts-expect-error: value is not accessible before narrowing
num.value
if (num.ok) expectType<Equal<typeof num.value, number>>(true)
else expectType<Equal<typeof num.error, 'nan'>>(true)

// `as const`: TypeScript before 6.0 widens a bare string that a mapper returns.
const thrown = tryCatch(
  () => 1,
  () => 'bad' as const,
)
const rejected = fromAsync(load, () => 'offline' as const)
expectType<Equal<typeof thrown, Result<number, 'bad'>>>(true)
expectType<Equal<typeof rejected, AsyncResult<number, 'offline'>>>(true)
// @ts-expect-error: the mapper is required
tryCatch(() => 1)
// @ts-expect-error: the mapper is required
void fromAsync(load)

// ---------- transform ----------

const mapped = map(num, String)
const mappedErr = mapErr(num, () => 'other' as const)
const chained = andThen(num, n => (n > 0 ? str : err('negative')))
const fallback = unwrapOr(num, null)
const collected = all([num, str, ok(true)])
expectType<Equal<typeof mapped, Result<string, 'nan'>>>(true)
expectType<Equal<typeof mappedErr, Result<number, 'other'>>>(true)
expectType<Equal<typeof chained, Result<string, 'nan' | 'empty' | 'negative'>>>(true)
expectType<Equal<typeof fallback, number | null>>(true)
expectType<Equal<typeof collected, Result<[number, string, boolean], 'nan' | 'empty'>>>(true)

// ---------- matchTag ----------

const matched = matchTag(domain, { NotFound: e => e.id, Conflict: e => e.version })
expectType<Equal<typeof matched, string | number>>(true)
// @ts-expect-error: a missing handler
matchTag(domain, { NotFound: () => 1 })
// @ts-expect-error: a handler for a tag the error cannot have
matchTag(domain, { NotFound: () => 1, Conflict: () => 2, Gone: () => 3 })

// ---------- gen, genAsync, use ----------

const sum = gen(function* () {
  const n = yield* use(num)
  const s = yield* use(str)
  expectType<Equal<[typeof n, typeof s], [number, string]>>(true)
  return n > 0 ? ok(s) : err('negative')
})
const sumAsync = genAsync(async function* () {
  return ok(yield* use(await rejected))
})
expectType<Equal<typeof sum, Result<string, 'nan' | 'empty' | 'negative'>>>(true)
expectType<Equal<typeof sumAsync, AsyncResult<number, 'offline'>>>(true)
gen(function* () {
  // @ts-expect-error: a plain object has no iterator, it needs `use`
  yield* num
  return ok()
})

// ---------- together with the main entry ----------

const fromFull = map(fullNum, String)
const toFull = fromJSON(num)
expectType<Equal<typeof fromFull, Result<string, 'nan'>>>(true)
expectType<Equal<typeof toFull, full.Result<number, 'nan'>>>(true)
expectType<Equal<[OkOf<typeof fullNum>, ErrOf<typeof fullNum>], [number, 'nan']>>(true)
export const accepted: Result<number, 'nan'> = fullNum
// @ts-expect-error: a plain result has no methods
export const refused: full.Result<number, 'nan'> = num
// @ts-expect-error: a payload has to be narrowed first
export const wide: Result<number> = ok(unknownValue)
