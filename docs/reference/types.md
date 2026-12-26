---
description: 'Read success, error and tag types from your functions with OkOf, ErrOf, TagOf, ByTag and WithoutTag, and type handler tables with TagHandlers.'
---

# Type utilities

## `OkOf` / `ErrOf`

Read the success or error type from a `Result`, a `Promise` of one, or a **function** returning either - so types come from implementations instead of being written twice:

```ts
async function transfer(/* … */) {
  return Result.genAsync(async function* () {
    /* … */
  })
}

type Receipt = OkOf<typeof transfer> // the success value
type TransferError = ErrOf<typeof transfer> // the union of every possible Err
```

## `TagOf` / `ByTag` / `WithoutTag` {#tagof-bytag}

```ts
type PaymentError = { type: 'CardDeclined'; reason: string } | { type: 'ProviderDown'; retryAfter: number }

type Tags = TagOf<PaymentError> // 'CardDeclined' | 'ProviderDown'
type Down = ByTag<PaymentError, 'ProviderDown'> // { type: 'ProviderDown'; retryAfter: number }
type Rest = WithoutTag<PaymentError, 'ProviderDown'> // { type: 'CardDeclined'; reason: string }
```

`WithoutTag` (**since 1.5**) is what `catchTag` leaves in the error type. Use it to annotate a function that recovers from one error.

All three take an optional last argument naming the discriminant field, for unions tagged by something other than `type`:

```ts
type FetchError = { _tag: 'Timeout'; ms: number } | { _tag: 'Offline' }

type FetchTags = TagOf<FetchError, '_tag'> // 'Timeout' | 'Offline'
```

See [`taggedBy`](/guide/tagged-errors#taggedby) for the matching runtime helpers.

## `TagHandlers`

**Since 1.5.** One handler per tag, as `matchTag` takes them. Use it for handlers declared apart from the `matchTag` call: a missing or misspelled tag is then an error at the declaration:

```ts
const status: TagHandlers<PaymentError, number> = {
  CardDeclined: () => 402,
  ProviderDown: () => 503,
}

const toStatus = (e: PaymentError) => Result.matchTag(e, status) // number
```

The second type argument is what every handler returns, `unknown` unless you say so. The third names the discriminant field, `'type'` by default. [Texts for your users](/guide/messages#users) shows it with one table per language.

## `AnyResult`

**Since 1.5.** `Result<unknown, unknown>`, for generic code that keeps the exact type of what it is given:

```ts
function logged<R extends AnyResult>(r: R): R {
  if (!r.ok) console.error(r.error)
  return r
}
```

## Inference tips

- `err` uses a `const` type parameter: `err({ type: 'NotFound' })` keeps `'NotFound'`, no `as const` needed. So do the error mappers of `mapErr`, `Result.try`, `fromAsync`, `wrap` and `wrapAsync`. An inferred array inside such an error is `readonly`; annotate the mapper's return type to get a mutable one.
- TypeScript 5.8 and 5.9 keep the literals in an object that a mapper returns, but widen a bare one: `() => 'timeout'` gives `string`. Write `() => 'timeout' as const` there.
- Inside `Result.gen`, the error type is the union of every `yield*`-ed and returned error - no annotation needed.
- Annotate **exported** functions anyway; the union becomes a reviewable contract.
- Methods are callable on an un-narrowed `Ok | Err` because both classes declare identical signatures.
