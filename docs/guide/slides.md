---
description: 'The visual walkthrough as a Slidev deck, for talks and full-screen viewing.'
---

# Slides

The [visual walkthrough](./walkthrough) as a [Slidev](https://sli.dev) deck, for talks and full-screen viewing: nine slides, about ten minutes. Click into it and use the arrow keys, or open it full screen.

<SlidevDeck name="wrapping" title="Wrapping throwing code in a Result" />

## What it covers

1. Why `JSON.parse` surprises you: its type does not say that it can throw.
2. `Result.try`, first plain and then with a name for the failure you expect.
3. What you can do with a `Result`, with the outcome for good and for broken input.
4. Several steps that can fail: `andThen` next to [`Result.gen`](./generators).
5. `Result.fromAsync` for promises, and why `Result.try` is wrong there.

## Giving the talk

Every slide has speaker notes. Open the <a href="/slides/wrapping/index.html#/presenter/1" target="_blank" rel="noopener">presenter view</a> for yourself and the full-screen deck in a second window of the same browser for the audience: the slides follow the presenter view.
