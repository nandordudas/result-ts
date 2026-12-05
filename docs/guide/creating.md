# Creating results

## `ok` and `err`

<<< @/snippets/creating.ts#basics

`err` keeps literal types (`'timeout'`, not `string`) without `as const`, so tagged errors stay precise.

## Tagged errors

Prefer plain objects with a literal `type` over `Error` instances:

<<< @/snippets/creating.ts#tagged{1,5}

|                                    | Tagged object     | `Error` instance                                                                |
| ---------------------------------- | ----------------- | ------------------------------------------------------------------------------- |
| Exhaustive `matchTag` / `catchTag` | ✅                | ❌                                                                              |
| Cost                               | two small objects | captures a stack trace (~30× slower, see [Performance](/reference/performance)) |
| `JSON.stringify`                   | full payload      | `{}` — message and fields are lost                                              |
| Crosses workers / `postMessage`    | ✅                | partially                                                                       |

Keep `Error` for defects — the things you throw.

## Annotate exported functions

<<< @/snippets/creating.ts#annotate{2}

Inference works, but an explicit return type turns the error union into a stable, reviewable contract — a new failure mode becomes a visible signature change.

## `Result` is a type _and_ a value

```ts
import { Result } from '@nandordudas/result-ts'

function f(): Result<number, string> {
  /* … */
} // the type
Result.gen(function* () {
  /* … */
}) // the namespace of helpers
```

`Ok` and `Err` are classes, so `instanceof` works too — even across duplicate installs (see [Assertions & guards](./assertions)).
