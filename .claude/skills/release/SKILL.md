---
name: release
description: Releases a new version of @nandordudas/result-ts to npm, JSR and GitHub. Use only when the user asks for a release, a version bump or a publish.
metadata:
  internal: true # `npx skills add` offers only the skill for users
---

# Release

A release cannot be taken back. Start only when the user has asked for this one.

1. **Clean start.** On `main`, `git status` is clean, and everything is committed in signed, conventional commits.
2. **Choose the version** from `git log --oneline $(git describe --tags --abbrev=0)..HEAD`, by the table in `docs/reference/compatibility.md`:
   - patch: fixes, documentation, tooling
   - minor: anything new for users of the library (`feat:`, a new `@since`)
   - major: a breaking change. Ask first; it also changes `Symbol.for('result-ts.Result@1')`.
3. **Describe it** in `docs/reference/releases.md`: a section `## x.y` for a minor version, a paragraph that starts with `x.y.z` for a patch. Commit.
4. **Check and push.** `pnpm check`, `pnpm spell` and `pnpm docs:build`; `pnpm docs:a11y` too if the site has changed. Push `main` and wait until CI is green for that commit.
5. **Release.** `pnpm release --release <patch|minor> --yes`. After raising the version it runs `scripts/release-check.ts`; if that fails, nothing is committed: restore `package.json` and `jsr.json`, fix the cause and start again. Otherwise it commits, tags and pushes, and the tag starts the publishing workflows.
6. **Watch.** `gh run list --commit HEAD`, then wait for **Release** and **JSR**. The install tests can take up to ten minutes: npm needs time to show a new version. A failed job that has not published can be run again.
7. **Confirm** with `npm view @nandordudas/result-ts version` and the latest GitHub release, and tell the user what went out.

Never publish from this machine, and never move or delete a pushed tag.
