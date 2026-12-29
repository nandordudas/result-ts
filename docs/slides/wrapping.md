---
title: Wrapping throwing code in a Result
info: Walkthrough deck for @nandordudas/result-ts
theme: default
routerMode: hash
colorSchema: dark
# Slidev would load its fonts from Google and its icon from a CDN, which the privacy page rules out.
fonts:
  provider: none
  sans: Figtree Variable
  mono: Maple Mono
favicon: /logo.svg
transition: slide-left
mdc: true
---

# Wrapping <span class="brand">throwing code</span>

Turn exceptions into values the compiler can see

<div class="abs-bl mx-14 my-12 text-sm opacity-70">@nandordudas/result-ts · result-ts.dev</div>

<!--
One idea in ten minutes: wrap a call that throws once, where it enters your code, and everything after it works with a value that says whether it failed.
-->

---

# The type hides the failure

````md magic-move
<<< ./wrapping.ts#raw
<<< ./wrapping.ts#broken
<<< ./wrapping.ts#fallback
````

<div class="notes">
<p v-click="1">

Nothing in the signature says that it can throw.

</p>
<p v-click="2">

Nothing reminds you to catch, and `catch` does not know what it caught.

</p>

</div>

<!--
JSON.parse is the example everybody knows. The same goes for fetch, new URL, fs and most SDKs.

[click] Broken input: the next line never runs. The type of config is any, so the compiler has no complaint.

[click] The usual fix. It works, but you have to remember it at every call.
-->

---

# Wrap it once

````md magic-move
<<< ./wrapping.ts#raw
<<< ./wrapping.ts#wrapped
<<< ./wrapping.ts#named
````

<div class="outcomes">
  <div v-click="2" class="box ok"><b>Ok</b> <code>{ port: 8080 }</code></div>
  <div v-click="2" class="box err"><b>Err</b> <code>{ type: 'InvalidJson' }</code></div>
</div>

<!--
[click] Result.try runs the function. A returned value becomes an Ok, a throw becomes an Err. The type now says both.

[click] The second argument names the failure you expect. Rethrow the rest: a bug should still crash loudly.

"as Config" is a claim, not a check: JSON.parse accepts any valid JSON. To check the shape, use a schema: result-ts.dev/recipes/validation.
-->

---

# What you can do with it

<div class="tools">
  <div v-click><b>Change it</b><code>.map()</code> <code>.mapErr()</code><p>the value or the error, each on its own side</p></div>
  <div v-click><b>Continue</b><code>.andThen()</code> <code>.orElse()</code><p>another step that can fail, or a plan B</p></div>
  <div v-click><b>Take it out</b><code>.unwrapOr()</code> <code>.match()</code><p>with a fallback, or by handling both outcomes</p></div>
  <div v-click><b>Look at it</b><code>.ok</code> <code>.inspectErr()</code><p>ask which one it is, or log a failure</p></div>
  <div v-click><b>Send it</b><code>.toJSON()</code><p>as plain data, over HTTP or to a worker</p></div>
</div>

<!--
None of these need a try / catch, and none of them do anything to the side they are not about: map leaves an Err alone, orElse leaves an Ok alone.
-->

---

# Both outcomes, every time

````md magic-move
<<< ./wrapping.ts#map
<<< ./wrapping.ts#unwrapOr
<<< ./wrapping.ts#match
````

<!--
The two comments are the result for good input and for broken input.

map changes the value and passes the error through.

[click] unwrapOr ends the chain with a plain number.

[click] match makes you write both branches.
-->

---

# Several steps that can fail

````md magic-move
<<< ./wrapping.ts#chained
<<< ./wrapping.ts#generated
````

<div class="notes">
<p v-click="1">

`yield*` takes the value out of an `Ok`, or returns the first `Err`.

</p>
<p v-click="1">

The type collects every error on the way.

</p>

</div>

<!--
parse is the wrapped call from before, checkPort returns ok or err itself.

With andThen, every step that needs an earlier value nests one level deeper.

[click] The same in Result.gen reads like ordinary code. If you know Rust, yield* is the question mark operator.
-->

---

# The same for promises

````md magic-move
<<< ./wrapping.ts#rawAsync
<<< ./wrapping.ts#wrappedAsync
<<< ./wrapping.ts#namedAsync
````

<!--
loadJson stands for fetch and response.json(). It can fail in two ways.

[click] Result.fromAsync waits for the promise. Without a second argument the promise it returns never rejects.

[click] Two expected failures, two names. What you rethrow here rejects the promise.

fetch reports a lost connection as a TypeError, and so does a bug such as reading a property of undefined. Keep the wrapped function small, so that only the request can throw one.
-->

---

# `Result.try` does not wait

````md magic-move
<<< ./wrapping.ts#pitfall
<<< ./wrapping.ts#remedy
````

<div class="notes">
<p v-click="1">

Anything that returns a promise goes into `fromAsync`.

</p>

</div>

<!--
The one mistake to avoid. The function returned a promise without throwing, so Result.try calls it a success.
-->

---

```yaml
layout: center
class: closing
```

# Wrap once, <span class="brand">at the edge</span>

1. Wrap the call where it enters your code.
2. Name the failures you expect, rethrow the rest.
3. From there on, the types tell you what can fail.

`npm install @nandordudas/result-ts`

<span class="opacity-70">result-ts.dev</span>

<!--
Where to go next: result-ts.dev/guide/interop for the wrappers, result-ts.dev/guide/generators for Result.gen.
-->
