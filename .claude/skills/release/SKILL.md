---
name: release
description: Releases a new version of @nandordudas/result-ts to npm, JSR and GitHub. Use only when the user asks for a release, a version bump or a publish.
metadata:
  internal: true # `npx skills add` offers only the skill for users
---

# Release

**A release cannot be taken back**, so everything that can go wrong should go wrong before the tag. Steps 1–4 are reversible. Step 5 is not.

## Hard rules

- **Only when the user has asked for this release.** A finished feature is not a request.
- **CI publishes, never this machine.**
- **A pushed tag stays where it is.** A mistake is fixed by the next patch.
- **Uncommitted work is the user's.** Ask what to do with it; do not commit, stash or drop it on your own.

## 1. Clean start

```sh
git fetch && git status -sb # on main, no changes, not behind
git describe --tags --abbrev=0 # the last release: <last> below
git log --format='%h %G? %s' <last>..HEAD # conventional subjects, all signed: G
```

## 2. Choose the version

The largest change in that list decides:

| The list has                                                    | Version                                                             |
| --------------------------------------------------------------- | ------------------------------------------------------------------- |
| a breaking change                                               | major: ask first; `Symbol.for('result-ts.Result@1')` changes too    |
| `feat:`, or a new `@since` in `git diff <last> -- src`         | minor                                                               |
| fixes, documentation, tooling                                   | patch                                                               |

A commit can be labeled wrong: a `fix:` that adds an overload is a minor. If `src/` has changed, let the `api-reviewer` agent read the range `<last>..HEAD`; it checks this too. Fix every finding before you go on.

## 3. Describe it

In `docs/reference/releases.md`: a section `## x.y` for a minor version, a paragraph that starts with `x.y.z` for a patch. Write what a user notices, and what to check when upgrading. Commit.

## 4. Green on main

1. `pnpm check && pnpm spell && pnpm docs:build`, and `pnpm docs:a11y` if the site has changed.
2. Push `main`, and wait until every run of that commit is green:

   ```sh
   gh run list --commit "$(git rev-parse HEAD)" # needs the full SHA: `HEAD` finds nothing
   gh run watch <id> --exit-status
   ```

Done when the commit you are about to tag is the one CI has passed.

## 5. Release

`pnpm release --release <patch|minor|major> --yes` raises the version and runs `scripts/release-check.ts`.

- **It passes:** bumpp commits, tags and pushes. The tag starts the publishing workflows.
- **It fails:** nothing is committed. Restore `package.json` and `jsr.json`, fix the cause and go back to step 4.

## 6. Watch it land

Find **Release** and **JSR** with the commands of step 4, on the new commit. Release takes about ten minutes: its install tests wait for npm to show the version.

| What failed                     | Do                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| anything                        | read `gh run view <id> --log-failed` first                                            |
| a network error or a timeout    | `gh run rerun <id> --failed`: it repeats only the failed jobs                         |
| our code, before npm published  | the tag is used up all the same: fix it and release the next patch                    |
| our code, after npm published   | tell the user at once what is broken for whom, then release the next patch            |

Done when both runs are green and `npm view @nandordudas/result-ts version` shows the new version. A green Release run covers the npm package, its install tests and the GitHub release notes.

## Report

```md
Released 1.11.0 (minor): `newThing`, one fix.
npm ✓ · JSR ✓ · install tests ✓ · release notes ✓
On the way: JSR timed out once, green on the second run.
```
