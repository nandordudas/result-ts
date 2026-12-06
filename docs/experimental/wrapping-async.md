---
experimental: true
search: false
head: [[meta, { name: robots, content: noindex }]]
---

# Wrapping with `Result.fromAsync`

The same story for code that awaits. `loadJson` stands in for `fetch(url).then(r => r.json())` and waits a moment, so you can watch the promise settle. Try **offline**: a network failure becomes a named `Err` instead of a rejection.

<WrapStory mode="async" />

## What happened

1. An awaited call can **reject**, and `await` turns that into a throw.
2. `Result.fromAsync` waits for the promise and **never rejects**: you always get a `Result` back.
3. `Result.try` does not wait. Given an async function it returns `Ok(promise)`, so use `fromAsync` for anything async.
4. After the `await`, it is an ordinary `Result` with the same tools. To chain before awaiting, wrap it in [`ResultPromise.from`](/guide/async).
