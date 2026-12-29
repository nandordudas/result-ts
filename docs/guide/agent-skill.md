---
description: 'Install the result-ts agent skill, so Claude Code, Cursor, Codex and other coding agents apply the library the way these docs describe.'
---

# AI agent skill

result-ts ships an **agent skill**: instructions that teach coding agents (Claude Code, Cursor, Codex, OpenCode, GitHub Copilot, …) to apply the library the way this documentation describes. It covers when to return `err` vs. throw, tagged error design, `Result.gen` and resource cleanup, boundaries, and the traps that compile. On demand, it also loads an API sheet, a migration guide for throwing code, a review guide, fixes for compile errors, and the recipes.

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

| File                            | Loaded                                | Contents                                                                                   |
| ------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------ |
| `SKILL.md`                      | whenever the agent works with Results | expected failure vs. defect; hard rules; writing and handling Results; boundaries; traps   |
| `references/api.md`             | before using an unfamiliar method     | every export with its behavior                                                             |
| `references/migration.md`       | when converting `try` / `catch` code  | edge-first migration steps, before → after, common mistakes                                |
| `references/review.md`          | when reviewing code with Results      | what compiles and still loses a failure, with fixes and a report format                    |
| `references/troubleshooting.md` | for a compile error or a surprise     | fixes by error code and symptom                                                            |
| `references/recipes.md`         | for a matching task                   | HTTP, validation, transactions, Drizzle, Kysely, files, forms, workers, React, Vue, jQuery |

## Using it

Ask your agent as usual. The skill triggers on Result-related work, for example:

- "Make `getUser` return a Result with typed errors instead of throwing."
- "Migrate the checkout service from try/catch to result-ts."
- "Review this PR's error handling."

## Without the skill: `llms.txt`

For tools that take a documentation URL instead of a skill, the site publishes its pages as plain Markdown, following the [llms.txt](https://llmstxt.org/) convention:

- [`llms.txt`](https://result-ts.dev/llms.txt): an index with a link to the Markdown version of each page.
- [`llms-full.txt`](https://result-ts.dev/llms-full.txt): every page in one file, code samples included.

```txt
Use @nandordudas/result-ts for error handling. Documentation: https://result-ts.dev/llms-full.txt
```
