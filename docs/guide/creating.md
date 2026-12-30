---
description: 'Create results with ok and err, keep literal types, and annotate the return type of functions that can fail.'
---

# Creating results

## `ok` and `err`

<<< @/snippets/creating.ts#basics

`err` keeps literal types (`'timeout'`, not `string`) without `as const`, so tagged errors stay precise.

## Tagged errors

Prefer plain objects with a literal `type` over `Error` instances:

<<< @/snippets/creating.ts#tagged{1,5}

| Property                           | Tagged object                                                               | `Error` instance                                                        |
| ---------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Exhaustive `matchTag` / `catchTag` | ✅                                                                          | ❌                                                                      |
| Cost                               | two small objects                                                           | captures a stack trace (over 100× slower, see [below](#no-stack-trace)) |
| `JSON.stringify`                   | the fields that are [plain data](./serialization#sending-errors-to-clients) | `message` and `stack` are lost: a plain `Error` gives `{}`              |
| Crosses workers / `postMessage`    | ✅ if its fields are plain data                                             | partially                                                               |

Keep `Error` for defects - the things you throw.

## Annotate exported functions

<<< @/snippets/creating.ts#annotate{2}

Inference works, but an explicit return type turns the error union into a stable, reviewable contract - a new failure mode becomes a visible signature change.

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

`Ok` and `Err` are classes, so `instanceof` works too - even across duplicate installs (see [Assertions & guards](./assertions)).

## No stack trace, on purpose {#no-stack-trace}

A tagged error records **what** went wrong, not **where**. For an expected failure that is the right trade:

- **The type already says where to look.** `{ type: 'CardDeclined', reason }` comes from one known place, and the caller handles it by its `type`, not by reading a trace. A stack trace answers "which line has the bug?", and an expected failure is not a bug.
- **It is cheap.** An `Error` walks the call stack on every construction: `err(new Error())` is over 100× slower than `err({ type })`. Expected failures can be frequent (validation on every request), so that cost would sit on a hot path.
- **It is data.** A plain object serializes, crosses workers and compares with `toStrictEqual` in tests. A stack is a multi-line string of file paths: noise in logs that group by type, and an information leak in an HTTP response.

What you give up, and how to get it back where it matters:

- **No origin location.** When the same `type` can come from several places, add the fields that tell them apart (`id`, `path`, `field`, `step`), as the recipes do. Fields are searchable in structured logs; a trace is not.
- **Wrapped exceptions keep their trace.** When `Result.try` / `fromAsync` map a thrown `Error`, keep it as `cause` (`cause => ({ type: 'Network', cause })`): the original stack is still there to log.
- **Crashes still have one.** `unwrap()`, `expect()` and `assertOk()` throw an `UnwrapError`, a real `Error` whose stack points at the code that assumed success, with the payload in `cause`. Defects keep throwing ordinary errors with full traces.

If a failure needs a stack trace to be diagnosed, it is probably a defect: let it throw.
