---
paths:
  - ".github/**"
---

# Workflows

- The pushed `v*` tag triggers `.github/workflows/release.yml`: `verify.yml` checks the tag, runs `pnpm check` and then packs the tarball in a job of its own that runs no test or lint dependency, and a job that installs none of our dependencies publishes that tarball to npm via trusted publishing. Keep it so: no job may have `id-token: write` and run `pnpm install`, and what a job with a write token does install comes from a lockfile (`.github/jsr` for `jsr.yml`), never from `npx` or `pnpm dlx`.
- `jsr.yml` publishes the same tag's TypeScript source to JSR after the same `verify.yml`, once the repository variable `JSR_PUBLISH` is `true`.
- `release.yml`'s file name is bound to npm's trusted publisher: renaming it breaks publishing.
- Pin every third-party action to a full commit SHA with a version comment (Dependabot updates both). After editing workflows, run `actionlint` and `zizmor .github/workflows` (`mise install` gets both; CI runs them too).
- No workflow caches the pnpm store. It made installs slower (32 instead of 21 seconds on Windows, 10 instead of 7 on Linux), and every new lockfile added over 500 MB. Measure before bringing it back.
- `unit-test.yml` installs pnpm, Node and the dependencies with `pnpm/setup`, which is about 20 seconds faster on Windows than `pnpm/action-setup` with `actions/setup-node`. The release workflows still use those two: on Linux it saves next to nothing, and only a release can test them.
