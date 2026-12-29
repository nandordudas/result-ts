---
description: 'Turn many results into one with Result.all: tuples, iterables and records keep their shape, and the first Err wins.'
---

# Collections

`Result.all` turns many results into one. The first `Err` wins; otherwise you get every value, **in the shape of the input**.

## Tuples keep per-position types

<<< @/snippets/collections.ts#tuple

An array literal is inferred as a tuple (`all` has a `const` type parameter), so each position keeps its own type. An empty input gives `Ok([])` (or `Ok({})` for a record).

## Records keep keys

<<< @/snippets/collections.ts#record{2-5}

Ideal for validating several fields into a typed object in one step. Keys become own properties of a plain object, so a `__proto__` key from untrusted input stays a key and cannot replace the prototype. Symbol keys are ignored.

An optional key may be missing or `undefined`, and stays that way in the result. The record can also have an interface as its type (**since 1.10**).

## Any iterable

<<< @/snippets/collections.ts#iterable

Works with arrays, sets, generators and iterator helpers. Iteration stops at the first `Err` - lazy iterators are not consumed further.

## Running steps in parallel {#parallel}

Independent async steps need not wait for each other. Start them together with `Promise.all`, then turn the results into one:

<<< @/snippets/collections.ts#parallel{1,2}

Keep the two steps apart. Written inline, TypeScript infers an array instead of a tuple, and each position loses its own type:

```ts
Result.all(await Promise.all([getUser(), getTeam()])) // Result<(User | Team)[], NotFound>
```

`Promise.all` waits for **every** step, even when one has already resolved to an `Err`: an `Err` is a value, not a rejection. When a later step should not start after a failure, run them one by one in [`Result.genAsync`](./generators#async-result-genasync).

<DocsVideo name="parallel" title="The second of three steps fails. Promise.all still waits for the third, genAsync never starts it." />

## Collecting every error

`Result.all` fails fast. Forms usually want **all** problems at once:

<<< @/snippets/collections.ts#collect{3}

The [form validation recipe](/recipes/forms) shows both styles side by side.
