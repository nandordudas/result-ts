# Migrating throwing code to Result

Migrate **edge-first and one call path at a time**. Each step leaves the code compiling. Callers that are not migrated yet still get an exception, but of another class (step 6).

## Steps

1. **Pick one call path** (one endpoint, job or screen). List every failure it can produce today, including the ones hidden in callees (`throw`, rejected promises, `null` returns that mean "not found").
2. **Classify each failure** as an expected failure (becomes a tagged `err`) or a defect (keeps throwing). If a caller could reasonably react differently to it, it is expected.
3. **Define the error union** next to the function: `type CheckoutError = { type: 'OutOfStock'; sku: string } | { type: 'PaymentDeclined'; reason: string }`.
4. **Wrap the third-party edges** that throw: `Result.fromAsync(() => client.call(x), cause => ({ type: 'Upstream', cause }))`, or lift a function once with `Result.wrapAsync`. Map driver codes (HTTP status, errno, SQLSTATE) to variants in the mapper.
5. **Convert the function body**: `throw new XError()` on expected paths becomes `return err({ type: 'X', … })`; nested `try` / `await` chains become `Result.genAsync` with `yield* await`. Annotate the return type.
6. **Keep old callers working** while you migrate upward: at the boundary to unmigrated code, `return r.unwrap()` still throws, but an `UnwrapError` with the payload as `cause`, not the old class. Find every caller that checks the class or the message (`e instanceof NotFoundError`) and update it in the same step, or it silently takes another branch.
7. **Move the handling up**: replace `try` / `catch` at the caller with `match` + `matchTag`. Delete the `unwrap()` shim once the caller is migrated.
8. **Repeat** for the next call path.

Done when: the call path has no `throw` on expected failures, no `catch` that inspects error messages or classes, its error union is visible in the signature, and the typecheck passes.

## Before → after

```ts
// before
async function checkout(cartId: string): Promise<Order> {
  const cart = await carts.find(cartId) // throws NotFoundError
  if (!cart.items.length) throw new Error('empty cart')
  try {
    return await payments.charge(cart) // throws on decline
  } catch (e) {
    if (e instanceof DeclineError) throw new CheckoutError(e.message)
    throw e
  }
}
```

```ts
// after
type CheckoutError =
  | { type: 'CartNotFound'; cartId: string }
  | { type: 'EmptyCart' }
  | { type: 'PaymentDeclined'; reason: string }

function checkout(cartId: string): AsyncResult<Order, CheckoutError> {
  return Result.genAsync(async function* () {
    const cart = yield* await Result.fromAsync(
      () => carts.find(cartId),
      (e): CheckoutError => {
        if (e instanceof NotFoundError) return { type: 'CartNotFound', cartId }
        throw e // a lost connection is not a missing cart
      },
    )
    if (!cart.items.length) return err({ type: 'EmptyCart' })
    return Result.fromAsync(
      () => payments.charge(cart),
      (e): CheckoutError => {
        if (e instanceof DeclineError) return { type: 'PaymentDeclined', reason: e.message }
        throw e // not expected: a defect keeps propagating
      },
    )
  })
}
```

Both mappers rethrow what they do not recognize, so defects (programming errors, unexpected driver failures) still surface as exceptions instead of being silently typed as expected failures.

## Common mistakes

- **Catching everything into one `Err`** (`cause => ({ type: 'Failed', cause })`). Map known causes to precise variants; let unknown ones throw.
- **Using `Error` instances as `Err` payloads.** They lose fields over JSON and cost a stack trace.
- **Converting defects.** `TypeError`, `RangeError` from your own bugs should still crash tests.
- **`if (!r.ok) return r` in a function with a different success type.** Use `return err(r.error)`.
- **`result.map(async …)` on a plain `Result`.** The sync methods do not wait: you get an `Ok` holding a promise. Use `ResultPromise.from(result).map(async …)`.
- **Migrating callees and callers at once.** Use the `unwrap()` shim to keep each step small.
