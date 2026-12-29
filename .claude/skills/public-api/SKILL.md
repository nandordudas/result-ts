---
name: public-api
description: Design and order of work for changing what @nandordudas/result-ts exports. Use when adding, changing, deprecating or removing an export, a method, an overload, a public type or an error key in src/, or when judging a feature request.
metadata:
  internal: true # `npx skills add` offers only the skill for users
---

# Changing the public API

**An export is forever.** It stays until the next major version, costs bytes in every bundle, and has to agree in code, types, tests, docs and the shipped skill. So most of the work is before the code: does it earn its place?

## Hard rules

- **A breaking change is the user's decision.** Stop and ask; the usual way is to deprecate.
- **The published version is taken.** `package.json` names what is already on npm: new API says `@since` the **next minor**.
- **`Ok` and `Err` change together**, with identical signatures. The other rules are in `AGENTS.md`, "Library invariants".

## 1. Earn the surface

Write the call a user would make, and the same thing with today's API. Then decide:

| Finding                                                    | Do                                                       |
| ---------------------------------------------------------- | -------------------------------------------------------- |
| today's API does it in a line or two                       | a snippet or a recipe in `docs/`, no export              |
| only one framework or driver needs it                      | an example in `examples/` and a recipe                   |
| an existing function could accept it                       | wider types or an overload, not a new name               |
| users get it wrong by hand, or the types cannot be written | a new export                                             |

Done when you can show both calls and say in one sentence why the new one is worth an export. If the user has already decided on it, note your doubt in that sentence and go on.

## 2. Classify

| Change                                                        | Version                      | Commit  |
| ------------------------------------------------------------- | ---------------------------- | ------- |
| new export, method, overload, error key; wider types          | next minor                   | `feat:` |
| wrong behavior, a type error for code that never worked       | patch                        | `fix:`  |
| replaced by something better                                  | next minor, as `@deprecated` | `feat:` |
| removed, renamed, narrower types, higher minimum runtime      | major: **stop and ask**      | `feat!:` |

`docs/reference/compatibility.md`, "Versioning", decides when this table does not.

## 3. Red, then green

1. Write the failing tests first, through the public API: runtime next to the source, types in `src/result.type-test.ts`, and a law in `src/result.property.test.ts` for a combinator. **See them fail for the right reason.** Coverage counts lines and never notices a type that nobody tests.
2. Write the code. A new helper is a standalone export and a `Result` member; a type that a signature names is exported too.
3. Write the doc comment, one per overload: a sentence, `@example` if a reader needs one, `@since`. A new method needs its own `@since`, or it claims to be as old as its class. For changed behavior keep `@since`, and write "Since x.y …" in the docs.
4. Deprecating: `` @deprecated since x.y: use `newName`. `` The old name keeps working, and our own examples, snippets and skill move to the new one.

Done when `pnpm test` is green.

## 4. Make every place agree

Search `docs/`, `README.md`, `examples/` and `skills/` for the name **and** for the behavior that changed. A page that describes the old behavior without the name is the one that gets missed.

| Place                                           | What it needs                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------------- |
| `docs/reference/api.md`                         | "**Since x.y**" or "**Deprecated since x.y.**" in the row that names it          |
| the guide page of the topic                     | the advice, not only the signature                                               |
| `docs/reference/releases.md`                    | the version's section; "At a glance" for new API                                 |
| `skills/result-ts/references/api.md`            | the row, with "since x.y"                                                        |
| `skills/result-ts/`, the other files            | only if the advice changes; then `metadata.version` in `SKILL.md` is today's date |
| `src/texts.ts`, `src/messages.ts`, `docs/guide/messages.md` | for an error key                                                     |

Done when each row is updated or does not apply.

## 5. Prove it

1. `pnpm lint:fix`, `pnpm check`, `pnpm spell`. If the size budget fails, look for smaller code first. To raise it, add the version, the reason and the bytes to the comment in `scripts/size.ts`.
2. Let the `api-reviewer` agent read the diff. Give it the range, not your opinion of it. Fix what it finds and start again at 1.

Done when `pnpm check` passes on the final code and the reviewer says `No open findings`.

## Report

The two calls from step 1, the version and why, the size before and after, and anything you left out.
