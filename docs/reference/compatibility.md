---
description: 'Supported runtimes, browsers and TypeScript versions, the package format, and what semantic versioning covers.'
---

# Compatibility

## Runtimes

| Runtime    | Support                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| Node.js    | ≥ 22 (ESM `import`); `require()` on ≥ 22.12. CI installs the published package on Node 22, 24 and 26 |
| Browsers   | any ES2022 browser (Chrome 94, Firefox 93, Safari 16.4)                                              |
| Deno / Bun | ESM import works (not covered by CI)                                                                 |

Errors are recognized with `instanceof Error` and, where the runtime has it, `Error.isError` (ES2026), which also knows errors from other realms.

## TypeScript

- TypeScript ≥ 5.8 with `strict` (CI compiles the published types with 5.8 and 7.0). Before 6.0, a bare string returned by an error mapper [needs `as const`](./types#inference-tips).
- `"moduleResolution": "nodenext"` or `"bundler"`; checked with `@arethetypeswrong/cli`.
- Your own `using` / `await using` code needs `"lib": ["esnext"]` (or `esnext.disposable`) and Node ≥ 24 or a down-leveling build. `DisposableStack` and `AsyncDisposableStack` then still [need a polyfill](/guide/resources).

## Package

- ESM only, one file, `sideEffects: false`, no dependencies. The [error texts](/guide/messages) are an entry of their own, `@nandordudas/result-ts/messages`, which the main file never loads. So is [mini](/guide/mini), `@nandordudas/result-ts/mini`, since 1.11: its results are plain objects, without the brand below.
- Published from GitHub Actions with npm trusted publishing and provenance: `npm audit signatures` verifies it.
- Copies of the package work together: `instanceof Ok` / `Err` and `Result.is` recognize each other's results, and `setMessages` reaches all copies that are 1.5 or newer. They meet under `Symbol.for('result-ts.Result@1')`, which changes only with a breaking major. `instanceof UnwrapError` does not work across copies: check [`error.name === 'UnwrapError'`](/guide/assertions#unwraperror).

## Versioning

result-ts follows [semantic versioning](https://semver.org) from 1.0.0:

| Change                                                                                     | Release |
| ------------------------------------------------------------------------------------------ | ------- |
| narrower types, removed / renamed exports or error keys, higher minimum runtime, new brand | major   |
| new exports, methods, overloads, error keys; wider types; other error texts                | minor   |
| fixes, docs, a type error for code that never worked                                       | patch   |

A fix for a wrong type may make it narrower in a minor or a patch. The [release history](./releases) lists what each version added and what to check when you upgrade.
