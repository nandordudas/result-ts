---
experimental: true
search: false
head: [[meta, { name: robots, content: noindex }]]
---

# Wrapping with `Result.try`

A function that throws (`JSON.parse`) goes into a `Result`. Pick an input, then step through with **Next** or the arrow keys, or press **Play**. The output box shows what the real library returns for that input.

<WrapStory mode="sync" />

## What happened

1. `JSON.parse` returns a raw value or **throws**. The type (`any`) tells you neither.
2. `Result.try` runs the call for you and always returns a box: `Ok(value)` or `Err(error)`.
3. A mapper names the failure you expect and rethrows the rest, so bugs still crash.
4. The box carries tools a raw value never had: change it, continue with another step, take it out, look at it, send it.

See [Wrapping throwing code](/guide/interop) for the details.
