# Collections

`Result.all` turns many results into one. The first `Err` wins; otherwise you get every value, **in the shape of the input**.

## Tuples keep per-position types

<<< @/snippets/collections.ts#tuple

## Records keep keys

<<< @/snippets/collections.ts#record{2-5}

Ideal for validating several fields into a typed object in one step.

## Any iterable

<<< @/snippets/collections.ts#iterable

Works with arrays, sets, generators and iterator helpers. Iteration stops at the first `Err` — lazy iterators are not consumed further.

## Collecting every error

`Result.all` fails fast. Forms usually want **all** problems at once:

<<< @/snippets/collections.ts#collect{3}

The [form validation recipe](/recipes/forms) shows both styles side by side.
