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

`Error.isError` (ES2026) is used when present to recognize errors from other realms, otherwise `instanceof Error`.

## TypeScript

- TypeScript ≥ 5.8 with `strict` (CI compiles the published types with 5.8 and 7.0).
- `"moduleResolution": "nodenext"` or `"bundler"`; checked with `@arethetypeswrong/cli`.
- Your own `using` / `await using` code needs `"lib": ["esnext"]` (or `esnext.disposable`) and Node ≥ 24 or a down-leveling build.

## Package

- ESM only, one file, `sideEffects: false`, no dependencies. The default error texts are also available on their own from `@nandordudas/result-ts/messages`.
- Published from GitHub Actions with npm trusted publishing and provenance: `npm audit signatures` verifies it.
- `instanceof` and `Result.is` recognize results from other copies of the package (brand `Symbol.for('result-ts.Result@1')`, bumped only with a breaking major).

## Versioning

result-ts follows [semantic versioning](https://semver.org) from 1.0.0:

| Change                                                                       | Release |
| ---------------------------------------------------------------------------- | ------- |
| narrower types, removed / renamed exports, higher minimum runtime, new brand | major   |
| new exports, methods, overloads; wider types                                 | minor   |
| fixes, docs, a type error for code that never worked                         | patch   |

The [release history](./releases) lists what each version added and what to check when you upgrade.
