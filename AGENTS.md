# AGENTS.md

`@nandordudas/result-ts`: a typed `Result<T, E>` library. The library is in `src/`: `types.ts`, `core.ts` (`Ok` / `Err`, what both sides share), `sync.ts`, `async.ts`, `result.ts`, which lists the public API, the `/messages` entry: `messages.ts` with the English `texts.ts`, and the `/mini` entry: `mini.ts`, plain-object results with functions instead of methods. Everything else is tests, examples, tooling or docs. Scripts live in `package.json`; the public API is listed in `docs/reference/api.md`, the design rules in `docs/guide/`.

## Done means

`pnpm check` passes: lint (`oxfmt --check` + `oxlint`), typecheck, build with size budget, tests with **100% coverage** of the library files in `src/`. Run `pnpm lint:fix` before checking. `.githooks/` runs lint and spell check before a commit, checks its message, and runs `pnpm check` before a push; `pnpm install` enables them. Every change to the library needs tests that keep coverage at 100%:

- Runtime: the test file next to the source file (`src/core.test.ts`, `sync`, `async`, `messages`, `mini`). `src/result.test.ts` is about the package as a whole: its exports, a second copy of it, older runtimes.
- Laws: `src/result.property.test.ts` (fast-check). A new combinator gets one.
- Compile time: `src/result.type-test.ts`, checked by `tsc`. `test/consumer.test.ts` compiles it again from another project against `dist/`, on TypeScript 5.8 and 7.

Tests use the public API only (`./result.ts`, `./messages.ts`, `./mini.ts`), so they survive a refactoring. They run in random order and never wait for real time. One rule, one test: a rule that holds for many methods is a table, a law that holds for all values is a property.

## Library invariants

- **`result.ts` is the only public entry** besides `/messages` and `/mini`, and names every export: `core.ts` also exports internals, so never `export *` from it. Imports go one way, `core` ← `sync` / `async` ← `result`; lint rules keep `core.ts` and `sync.ts` from importing async code and forbid cycles. A helper that returns a promise goes in `async.ts`. The build still puts everything in one `dist/result.js`.
- **A type that a public signature mentions by name is exported from `result.ts`**, or projects that emit declarations fail with TS2883 or TS4023 (`test/consumer.test.ts`). Types live in `types.ts`, except the classes, an interface next to the function that returns it (`TaggedBy`), and `Result`: a type and a value can share an exported name only within one file, so it is declared in `result.ts` beside the namespace.
- **Expected failure → `Err`, defect → `throw`.** `gen`, `genAsync` and the combinators never catch exceptions. Keep it that way.
- **`Ok` and `Err` implement `ResultApi` with identical method signatures.** That is what lets methods be called on the `Ok | Err` union without narrowing. Change both classes together and never give one a narrower return type.
- **Erasable syntax only** (`erasableSyntaxOnly`): no parameter properties, enums or namespaces. Node runs the sources directly with type stripping, and imports keep the real `.ts` extension.
- **Browser-safe output**: no Node built-ins or globals in the library files. `tsconfig.build.json` sets `types: []` so a Node-only API fails the build, and `test/dist.test.ts` scans the bundle.
- **`Symbol.for('result-ts.Result@1')` joins the copies of the package**: it is the brand that makes `instanceof` work across duplicate installs, and the key on `globalThis` under which they share the error texts. Bump the `@1` only together with a breaking major version.
- **`mini.ts` imports only types from the library**, so that `dist/mini.js` stays one small file. Its results are plain objects without the brand, its errors show an inline key (`setMessages` does not reach them), and its functions accept full results. The brand, `ResultApi` and `textFor` rules here are about the main entry. A fix to `gen`, `genAsync` or `matchTag` usually belongs in both.
- **Every `Result` namespace member is also a standalone export** (bundlers cannot drop unused members of an object). A new helper gets both.
- **Every export has `@since x.y`**, on each overload, and so does a member that is younger than its class. The API reference repeats every version after 1.0 (`test/since.test.ts`). For the whole order of work, deprecating included, follow the `public-api` skill.
- **Errors show a key, texts are opt-in.** Throw with `textFor('key')` and the unexpected payload in `cause`, never with a text inline. The English texts are in `src/texts.ts`, one named export per key, and only the `/messages` entry may import them: `test/dist.test.ts` checks that `dist/result.js` has none. A new error needs its text there, its key in `messages.ts` (the types insist) and a row in `docs/guide/messages.md` (`test/docs-messages.test.ts` insists). `dist/messages.js` is a separate build. The one inline text is in `defineMessages`: it reports that texts are missing, so it cannot rely on one.
- **Size budget** in `scripts/size.ts` (gzip). Raising it needs a stated reason.

## Toolchain gotchas

- **TypeScript 7 has no JS compiler API.** typescript-eslint and `@antfu/eslint-config` cannot run here. Linting is oxlint with antfu's rules ported via `@oxlint/migrate` (`.oxlintrc.json`); type-aware rules run on tsgolint. oxlint ignores a glob with `?(…)` without a word, so write `{ts,tsx}` (`test/lint.test.ts` guards it). Off on purpose: `promise-function-async` (`async` adds ticks and hides a synchronous throw), `method-signature-style` (properties would change the variance of the public types), `consistent-type-definitions`, `explicit-function-return-type` (`isolatedDeclarations` checks the library in the build) and `strict-boolean-expressions`.
- **Style is antfu's**: single quotes, no semicolons, top-level `import type`. oxfmt enforces it; do not hand-format.
  Exception: `docs/snippets/**` and `examples/**` (except their tests) are excluded from oxfmt so every `Result` / `ResultPromise` method chain can start each call on a new line (`ok(21)⏎  .map(f)`); oxfmt would join short chains. Hand-format those files in the same style; oxlint still checks them.
- **Complexity is at most 5** per function (`complexity`), in every linted file. Split a function rather than disabling the rule.
- **`typescript-5.8`** is a second TypeScript, for `test/consumer.test.ts`, and for `test/since.test.ts`, which needs a compiler API. It is the oldest version the docs promise; raise it together with them.
- **Tests use vitest's `expect`**, not `assert`: vitest's `assert` is Chai's, where `assert.equal` is loose. `toThrow(new UnwrapError(…, { cause }))` compares class, message and cause, but not a cause that the expected error lacks.
- **Rslib uses `decorators: { version: 'legacy' }` on purpose.** The default decorator transform hoists computed class keys (`[Symbol.iterator]`) into top-level helper calls that bundlers cannot drop; `test/dist.test.ts` guards against it.
- `dist/`, `coverage/` and `.archify/` are generated; never edit or commit them.
- **Import the library by name.** Snippets, `examples/` and `bench/` import `@nandordudas/result-ts` by name, never `../src/result.ts` (resolved to `src/` by `tsconfig` paths and, at run time, a resolver in `vitest.config.ts`; `bench/`, `test/` and plain Node, such as `examples/worker.thread.ts`, load the built `dist/`, so build first).
- **`examples/browser` is its own TypeScript project** (`examples/browser/tsconfig.json`, excluded from the root one): `@types/jquery` declares globals such as `$` and `Symbol` for every file in its project. Do not import jQuery anywhere else. `docs/.vitepress` is one too, because Vite bundles it: under `nodenext` editors reject `import.meta` in `.vue` files. `pnpm typecheck` checks all three, but `tsc` skips the `.vue` files.

## Agent skill (`skills/result-ts`)

- Ships in the npm package (`files`) and is linked into `.claude/skills/` for this repo. Keep `SKILL.md` and `references/` in sync with API changes, and typecheck any changed code sample against the library before committing.

## For maintainers' agents (`.claude/`)

For this repository only; none of it ships. Read the file before the work it covers (Claude Code loads the rules by itself when it opens a matching file):

- `.claude/rules/docs-site.md`: before changing anything in `docs/`.
- `.claude/rules/workflows.md`: before changing anything in `.github/`.
- `.claude/skills/public-api/SKILL.md`: before changing what the package exports. `.claude/agents/api-reviewer.md` then reads the change for what the tests cannot see.
- `.claude/skills/release/SKILL.md`: before a release.
- `.claude/skills/blog-article/SKILL.md`: before writing or changing an article of the blog.
- `.claude/skills/docs-media/SKILL.md`: before adding a video, a diagram, a cover or an image to the docs.

Keep a rule in one place: what a test can check goes into a test, what always applies goes here, what applies to some paths goes into a rule, and a sequence of steps goes into a skill.

## Commits and releases

- Conventional commits (`feat:`, `fix:`, `docs:`, `build:`, `test:`, `style:`): `changelogithub` builds the release notes from them.
- A change users can notice gets a line in `docs/reference/releases.md`, and new API a **Since x.y** in `docs/reference/api.md`. The site takes its version from `package.json`.
- Release by following the `release` skill: `pnpm release` (bumpp) raises the version, and `scripts/release-check.ts` stops it if a `@since` is newer than the version or the release history does not describe it. It pushes a `v*` tag, and CI publishes to npm and JSR. Never publish from a local machine. bumpp keeps the version in `jsr.json` in step.
- JSR needs explicit types on every export, and its score counts doc comments on every exported declaration, each overload included; check with `pnpm dlx jsr publish --dry-run --allow-dirty`.
