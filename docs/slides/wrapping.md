---
title: Wrapping throwing code in a Result
info: Walkthrough deck for @nandordudas/result-ts
theme: default
routerMode: hash
colorSchema: dark
# Slidev would load its fonts from Google and its icon from a CDN, which the privacy page rules out.
fonts:
  provider: none
favicon: /logo.svg
transition: slide-left
mdc: true
---

# Wrapping throwing code

<span class="opacity-70">`Result.try` and `Result.fromAsync`, step by step</span>

<div class="abs-br m-6 text-sm opacity-50">@nandordudas/result-ts</div>

---

# A function that can throw

````md magic-move {lines: false}
```ts
const config = JSON.parse(text)
// config: any
```

```ts
const config = JSON.parse('{oops')
// 💥 throws SyntaxError: the next line never runs
```

```ts
let config
try {
  config = JSON.parse(text)
} catch (error) {
  config = { port: 3000 }
}
// remember this at every call; `error` is unknown
```
````

<v-click>

The type (`any`) does not say it can fail. Nothing reminds you to catch.

</v-click>

---

# Wrap it once

````md magic-move {lines: false}
```ts
const config = JSON.parse(text)
```

```ts
const config = Result.try(() => JSON.parse(text) as Config)
// config: Result<Config, Error>
```

```ts
const config = Result.try(
  () => JSON.parse(text) as Config,
  (thrown): ConfigError => {
    if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
    throw thrown // a bug, not an expected failure
  },
)
// config: Result<Config, ConfigError>
```
````

<div class="grid grid-cols-2 gap-4 mt-6">
  <div v-click class="box ok"><b>Ok</b> <code>{ port: 8080 }</code><br><small>it returned</small></div>
  <div v-click class="box err"><b>Err</b> <code>{ type: 'InvalidJson' }</code><br><small>it threw a SyntaxError</small></div>
</div>

<style>
.box { padding: 0.8rem 1rem; border-radius: 10px; border: 2px solid; }
.ok { border-color: #10b981; background: #10b98122; }
.err { border-color: #f43f5e; background: #f43f5e22; }
</style>

---

# What the box gives you

<div class="grid grid-cols-2 gap-x-10 gap-y-3 mt-4">
  <div v-click><b>Change it</b><br><code>.map()</code> <code>.mapErr()</code><br><small class="opacity-70">transform the value or the error, only on its side</small></div>
  <div v-click><b>Continue</b><br><code>.andThen()</code> <code>.orElse()</code><br><small class="opacity-70">another step that can fail, or a plan B</small></div>
  <div v-click><b>Take it out</b><br><code>.unwrapOr()</code> <code>.match()</code><br><small class="opacity-70">with a fallback, or handling both outcomes</small></div>
  <div v-click><b>Look at it</b><br><code>.ok</code> <code>.inspectErr()</code><br><small class="opacity-70">ask which one it is, peek for logging</small></div>
  <div v-click><b>Send it</b><br><code>.toJSON()</code><br><small class="opacity-70">plain data for HTTP, workers, storage</small></div>
  <div v-click class="opacity-70"><b>A raw value had</b><br>none of these: use it and hope</div>
</div>

---

# The tools, one by one

````md magic-move {lines: false}
```ts
const port = config.map(c => c.port)
// Ok(8080)  ·  Err({ type: 'InvalidJson' })
```

```ts
const port = config.andThen(c => (c.port > 0 ? ok(c.port) : err({ type: 'BadPort' })))
// the first failure wins, later steps are skipped
```

```ts
const port = config.map(c => c.port).unwrapOr(3000)
// 8080  ·  3000
```

```ts
const message = config.match({
  ok: c => `listening on ${c.port}`,
  err: e => `using defaults (${e.type})`,
})
// 'listening on 8080'  ·  'using defaults (InvalidJson)'
```
````

---

# Async: `Result.fromAsync`

````md magic-move {lines: false}
```ts
const config = await loadJson('/config.json')
// rejects when offline or when the body is broken
```

```ts
const config = await Result.fromAsync(() => loadJson('/config.json') as Promise<Config>)
// config: Result<Config, Error>, never rejects
```

```ts
const config = await Result.fromAsync(
  () => loadJson('/config.json') as Promise<Config>,
  (thrown): ConfigError => {
    if (thrown instanceof TypeError) return { type: 'Network' }
    if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
    throw thrown // a bug, not an expected failure
  },
)
// config: Result<Config, ConfigError>
```
````

<v-click>

`Result.try` does not wait: given an async function it returns `Ok(promise)`. Use `fromAsync` for anything async.

</v-click>

---

```yaml
layout: center
class: text-center
```

# Wrap once, at the edge

Then the rest of the code works with values that say whether they can fail.

<div class="mt-6 text-sm opacity-60">result-ts.dev</div>
