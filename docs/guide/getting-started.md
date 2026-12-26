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

Model the failure as a **tagged error** - a plain object with a literal `type` - and return `ok` or `err`:

<<< @/snippets/getting-started.ts#parse{8}

The return type is the contract: callers see `ParseError` without reading the body.

## Using it

<<< @/snippets/getting-started.ts#use

`result.ok` narrows like any discriminated union. `match` handles both cases as one expression.

## Without a bundler

`dist/result.min.js` is the `unpkg` / `jsdelivr` entry:

```html
<script type="module">
  import { ok } from 'https://cdn.jsdelivr.net/npm/@nandordudas/result-ts/+esm'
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

- [Everyday examples](./everyday) - query params, lookups, settings, env vars, dates, fetch.
- [Creating results](./creating) - `ok`, `err`, typing tips.
- [Generators](./generators) - the most important feature for real code.
- [Recipes](/recipes/http) - complete, tested examples.
