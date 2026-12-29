---
description: 'Install result-ts, return your first Result and handle both cases.'
---

# Getting started

## Install

::: code-group

```sh [pnpm]
pnpm add @nandordudas/result-ts
```

```sh [npm]
npm install @nandordudas/result-ts
```

```sh [yarn]
yarn add @nandordudas/result-ts
```

```sh [bun]
bun add @nandordudas/result-ts
```

:::

Requirements: Node.js ≥ 22 or any ES2022 browser; TypeScript ≥ 5.8 with `strict`. The package is ESM-only; `require()` works on Node ≥ 22.12. See [Compatibility](/reference/compatibility).

## Your first Result

A `Result` is either `ok(value)` or `err(error)`. Make the error a **tagged error**, a plain object whose `type` names what went wrong:

<<< @/snippets/getting-started.ts#parse{7,8}

The return type is the contract: callers see `ParseError` without reading the body.

## Handle both cases

<<< @/snippets/getting-started.ts#use

`result.ok` narrows like any discriminated union. `match` handles both cases as one expression.

## Wrap code that throws

`new URL` throws on bad input. `Result.try` runs it and turns the exception into your own error:

<<< @/snippets/getting-started.ts#wrap{4,5,6,7}

If the platform has a variant that does not throw, such as `URL.parse`, prefer it: there is nothing to catch.

For promises, use [`Result.fromAsync`](./interop#result-fromasync-promises).

## Combine steps

`Result.gen` lets you write steps that can fail from top to bottom. `yield*` gives you the value of an `Ok`; at the first `Err` the function stops and returns it:

<<< @/snippets/getting-started.ts#combine{5,6}

The caller sees both errors in the type. `Result.matchTag` takes one handler for each, and a missing one does not compile:

<<< @/snippets/getting-started.ts#tags{6,7,8,9}

That is the whole idea: **return** failures, **combine** steps with `yield*`, **handle** every error once at the end.

## Without a bundler

Import it from a CDN:

```html
<script type="module">
  import { ok } from 'https://cdn.jsdelivr.net/npm/@nandordudas/result-ts@1/+esm'
  console.log(
    ok(42)
      .map(n => n + 1)
      .unwrap(),
  ) // 43
</script>
```

::: tip Using a coding agent?
Install the [result-ts agent skill](./agent-skill) so Claude Code, Cursor, Codex and others apply the library the same way: `npx skills add nandordudas/result-ts`.
:::

## Where next

| You want to…                                | Read                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------- |
| see small, everyday cases                   | [Everyday examples](./everyday)                                                       |
| decide whether a `Result` is worth it       | [Why Result?](./why)                                                                  |
| write async code                            | [`Result.genAsync`](./generators#async-result-genasync) and [Async chaining](./async) |
| convert existing `try` / `catch` code       | [Migrating from try / catch](./migration)                                             |
| copy a complete example (HTTP, forms, Vue…) | [Recipes](/recipes/http)                                                              |
| look up a method                            | [API](/reference/api)                                                                 |
| understand a compiler error                 | [Troubleshooting](./troubleshooting)                                                  |
