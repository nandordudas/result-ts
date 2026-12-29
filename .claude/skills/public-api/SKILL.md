---
name: public-api
description: Checklist for changing what @nandordudas/result-ts exports. Use when adding, changing, deprecating or removing an export, a method, an overload, a public type or an error key in src/.
metadata:
  internal: true # `npx skills add` offers only the skill for users
---

# Changing the public API

The rules of the library are in `AGENTS.md`; this is the order of work and the places that must agree.

1. **Code.** Follow "Library invariants". A new helper is a standalone export and a `Result` member; a type that a signature names is exported too.
2. **Doc comment.** One sentence, `@example` if a reader would need one, then `@since`:
   - A new export, overload or key: the **next minor** version, e.g. `@since 1.10` while `package.json` says 1.9.x. The version in `package.json` is already published.
   - A new method: its own `@since`. Without one it is as old as its class.
   - Every overload has its own comment, so each one needs the tag.
   - Changed behavior: keep `@since`, and write "Since x.y …" in the docs.
3. **Deprecating.** Removing or renaming needs a major version, so deprecate first and keep it working: `` @deprecated since 1.10: use `newName`. `` In `docs/reference/api.md` write "**Deprecated since 1.10.**" in its row. Move our own examples, snippets and skill to the replacement.
4. **Tests.** Runtime test next to the source, a law in `src/result.property.test.ts` for a combinator, types in `src/result.type-test.ts`.
5. **Docs.** All of these, in the same commit or the one after:
   - `docs/reference/api.md`, with "**Since x.y**" in the row or paragraph that names it
   - the guide page about the topic
   - `docs/reference/releases.md`: the version's section, and "At a glance" for new API
   - `skills/result-ts/references/api.md`, and `SKILL.md` if the advice changes. Raise `compatibility` there when the skill relies on the new version.
   - an error key: `docs/guide/messages.md`
6. **Check.** `pnpm check`. `test/since.test.ts` compares the tags with the API reference, `test/docs-api.test.ts` the names. Then let the `api-reviewer` agent read the diff.

Done when `pnpm check` passes and the reviewer has no open finding.
