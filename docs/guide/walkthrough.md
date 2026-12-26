---
description: 'Step through how a throwing call becomes a Result, with code that runs in your browser.'
---

# Visual walkthrough

How a throwing call becomes a `Result`, and what the `Result` gives you that the raw value did not. Pick an input, then step through with **Next** or the arrow keys, or press **Play**. The output box shows what the library returns for that input: it runs in your browser.

## `Result.try`: synchronous code

`JSON.parse` returns a value or throws. `Result.try` turns both outcomes into a value you can work with.

<WrapStory mode="sync" />

1. `JSON.parse` returns a raw value or **throws**. Its type (`any`) tells you neither.
2. `Result.try` runs the call and always returns a box: `Ok(value)` or `Err(error)`.
3. A mapper names the failure you expect and rethrows the rest, so bugs still crash.
4. The box carries tools a raw value never had: change it, continue with another step, take it out, look at it, send it.

## `Result.fromAsync`: code that awaits

`loadJson` stands in for `fetch(url).then(r => r.json())` and waits a moment, so you can watch the promise settle. Try **offline**: a network failure becomes a named `Err` instead of a rejection.

<WrapStory mode="async" />

1. An awaited call can **reject**, and `await` turns that into a throw.
2. `Result.fromAsync` waits for the promise and **never rejects**: you always get a `Result` back.
3. `Result.try` does not wait. Given an async function it returns `Ok(promise)`, so use `fromAsync` for anything async.
4. After the `await` it is an ordinary `Result` with the same tools. To chain before awaiting, wrap it in [`ResultPromise.from`](./async).

## Next

- [Wrapping throwing code](./interop): every option of `Result.try`, `fromAsync`, `wrap` and `wrapAsync`.
- [Transforming](./transforming) and [Handling results](./handling): the tools in detail.
- [Slides](./slides): the same story as a deck, for talks.
