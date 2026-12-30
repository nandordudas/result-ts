# Contributing

Issues and pull requests are welcome. For a larger change, open an issue first so we can agree on the API.

[`AGENTS.md`](./AGENTS.md) holds the project rules (library invariants, toolchain gotchas), and [`.claude/rules/`](./.claude/rules) those of the docs site and the workflows; they apply to people as much as to coding agents.

## Development

Development needs Node 24 or later: the tests use `DisposableStack`, which Node 22 does not have. The package itself supports Node 22.

```sh
pnpm install
pnpm check   # lint (oxfmt --check + oxlint) → typecheck → build (+ size budget) → lint:pkg (publint, attw) → test (100% coverage gate)
pnpm bench          # vitest benchmarks (bench/)
pnpm test:install   # install the published package with npm and pnpm, check ESM, require(), types, provenance
pnpm deps           # list outdated dependencies, majors included (taze)
pnpm spell          # list words the spell checker does not know
pnpm spell:add      # add all of them to cspell.json; fix typos first, and review the diff
pnpm deps:update    # choose updates interactively, write the catalogs in pnpm-workspace.yaml, install
```

| Tool                           | Role                                                                                                                                                                                                                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 7 (`tsc`)           | typecheck, including the compile-time tests in `src/result.type-test.ts`; `typescript-5.8`, the oldest supported version, compiles them against the built package too                                                                                                                    |
| vitest + `@vitest/coverage-v8` | runtime tests in `src/`, `examples/`, and `test/dist.test.ts` (imports the built package through its `exports` map); benchmarks                                                                                                                                                          |
| Rslib                          | `dist/result.js` (ESM, dead code removed), `dist/result.min.js`, declarations via `tsgo`                                                                                                                                                                                                 |
| oxlint                         | the rules of `@antfu/eslint-config`, migrated with `@oxlint/migrate --type-aware`, plus its ESLint plugins as oxlint JS plugins; type-aware rules via `tsgolint`; `max-len` 120 in `src/` from `@stylistic/eslint-plugin` (no `brace-style: stroustrup`: oxfmt always writes `} else {`) |
| oxfmt                          | formatting in antfu style (single quotes, no semicolons), import sorting                                                                                                                                                                                                                 |

ESLint itself is not used: typescript-eslint needs the TypeScript JS API, which TypeScript 7 no longer ships. VS Code settings and recommended extensions are in `.vscode/`.

## Releases

Every third-party action is pinned to a commit SHA (Dependabot keeps them current); workflows pass actionlint and zizmor.

- `unit-test.yml`: lint, spell check, typecheck, build and package checks; actionlint and zizmor, in the versions of `mise.toml`; tests on Ubuntu and Windows with Node 24 and 26, for every push and pull request to `main`.
- `verify.yml`: called by the two publishing workflows below. It checks the tag against `package.json` and `jsr.json`, runs `pnpm check`, packs the tarball in a separate job and installs it on Node 22.
- `release.yml`: runs when a `v*` tag is pushed. After `verify.yml`, a separate job that installs no dependencies publishes the verified tarball to npm through [trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC, with provenance, no npm token stored in GitHub), then writes the GitHub release notes from conventional commits with [changelogithub](https://github.com/made-in-common/changelogithub).
- `jsr.yml`: runs on the same `v*` tag and, after `verify.yml`, publishes the TypeScript source to JSR with the tool locked in `.github/jsr`, once the repository variable `JSR_PUBLISH` is `true`.
- `install-test.yml`: after each release (or on demand), installs the published version with npm and pnpm on Ubuntu and Windows with Node 22, 24 and 26.

Repository rulesets: `main` cannot be force-pushed or deleted; only admins can create, move or delete `v*` tags, so only they can trigger a publish.

```sh
pnpm release   # bumpp: choose the version, check it, commit, tag v<version> and push → release.yml publishes
```

## Pull requests

- `pnpm install` enables the git hooks in `.githooks/`: lint, spelling and the commit message before a commit, `pnpm check` before a push.
- A new export, overload or method has `@since` with the next minor version, and the API reference repeats it.
- `pnpm check` passes, with 100% coverage of the library files in `src/` (runtime tests and compile-time tests in `src/result.type-test.ts`).
- Conventional commit messages (`feat:`, `fix:`, `docs:` …): release notes are generated from them.
- API changes update the docs (`docs/`), the agent skill (`skills/result-ts`) and, where it applies, an example in `examples/`.
