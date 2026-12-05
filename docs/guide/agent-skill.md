# AI agent skill

result-ts ships an **agent skill**: instructions that teach coding agents (Claude Code, Cursor, Codex, OpenCode, GitHub Copilot, …) to apply the library the way this documentation describes. It covers when to return `err` vs. throw, tagged error design, `Result.gen` and resource cleanup, boundaries, and a review checklist. On demand, it also loads an API sheet, a migration guide for throwing code, and the recipes.

## Install

::: code-group

```sh [skills CLI]
# from GitHub, for the agents you use (see `npx skills add --help`)
npx skills add nandordudas/result-ts
```

```sh [from npm]
# the skill is included in the package
pnpm add @nandordudas/result-ts
mkdir -p .claude/skills
ln -s ../../node_modules/@nandordudas/result-ts/skills/result-ts .claude/skills/result-ts
```

:::

The npm route keeps the skill in sync with the installed library version.

## What it contains

| File                      | Loaded                                | Contents                                                                                         |
| ------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `SKILL.md`                | whenever the agent works with Results | expected failure vs. defect; writing and handling Results; boundaries; review checklist; gotchas |
| `references/api.md`       | before using an unfamiliar method     | every export with its behavior                                                                   |
| `references/migration.md` | when converting `try` / `catch` code  | edge-first migration steps, before → after, common mistakes                                      |
| `references/recipes.md`   | for a matching task                   | HTTP, validation, Drizzle, files, workers, React, Vue, jQuery                                    |

## Using it

Ask your agent as usual. The skill triggers on Result-related work, for example:

- "Make `getUser` return a Result with typed errors instead of throwing."
- "Migrate the checkout service from try/catch to result-ts."
- "Review this PR's error handling."

The code samples in the skill are typechecked against the library, like the examples on this site.
