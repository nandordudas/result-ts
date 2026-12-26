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

## Any iterable

<<< @/snippets/collections.ts#iterable

Works with arrays, sets, generators and iterator helpers. Iteration stops at the first `Err` - lazy iterators are not consumed further.

## Collecting every error

`Result.all` fails fast. Forms usually want **all** problems at once:

<<< @/snippets/collections.ts#collect{3}

The [form validation recipe](/recipes/forms) shows both styles side by side.
