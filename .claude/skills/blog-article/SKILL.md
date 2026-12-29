---
name: blog-article
description: Writes, schedules, updates and checks articles of the result-ts blog (docs/blog). Use when adding or changing an article, planning the next ones, or moving a publication date.
metadata:
  internal: true # `npx skills add` offers only the skill for users
---

# Blog articles

**An article is the story behind a recipe**: the problem, why it is solved this way, what it costs. The recipe stays the short how-to. Both show the same tested code, so they cannot drift apart.

## Hard rules

- **The user reads it before anyone else does.** It goes out under their name: hand over the dev link, and commit or push only when they ask.
- **Every claim is checked** against the code, its tests, the git history or current documentation. A sentence such as "an early version got this wrong" needs the commit that proves it.
- **A push to `main` publishes** every article whose `date` has come.

## 1. Pick the recipe and the day

Take a recipe that no article names in its `recipe` field yet: a recipe links to one article only. Good ones have a mistake in them that readers have made themselves.

The day is 14 days after the newest `date` in `docs/blog/`, unless the user names another.

Done when you can say in one sentence what goes wrong without the recipe.

## 2. Write

Order that has worked; `docs/blog/atomic-writes.md` is a model:

1. A few lines of ordinary code, and how they fail. No introduction before it.
2. The idea that fixes it, then the recipe's code in pieces, each with the reason for its odd-looking lines.
3. **What it does not do**: the limits, and when something simpler or a library is the better choice.
4. A link to the recipe, which has the complete file.

Plain words and short sentences, for readers whose first language may not be English. About 600 to 900 words.

```md
---
description: 'One or two sentences: card, feed, link preview and llms.txt all show it.'
author: Nandor Dudas
date: '2027-03-09'
cover: /blog/<name>.svg
recipe: <file name in docs/recipes, without .md>
---

# The title, also in the feed
```

`updated: 'YYYY-MM-DD'` comes in only after a change of the content that a returning reader should know about.

**Code** comes from `examples/` or `docs/snippets/` by region: `<<< @/../examples/transfer.ts#transfer{4,6}`. Add the `// #region name` lines the article needs; the site hides them. Highlighted lines count from the first line after the marker. Only the wrong code of the opening is written into the article itself. Mark a wrong line there with `// ✗`: the red background of `// [!code error]` leaves keywords without enough contrast.

**Links** may go to articles that are already out on this article's day. Others are dead links until theirs, and the build fails.

Done when every excerpt appears with the intended lines highlighted in the dev server.

## 3. Cover and media

Every article has a cover, and usually a video or a diagram where the text explains a process. Follow the `docs-media` skill.

## 4. Check

```sh
pnpm lint:fix && pnpm typecheck && pnpm spell   # `pnpm spell:add` accepts the new words: look at them first
pnpm test
AS_OF=<its date> NODE_OPTIONS="--import $PWD/.claude/skills/blog-article/as-of.mjs" pnpm docs:build
pnpm docs:a11y blog                             # scans the build above
```

A normal build leaves scheduled articles out, so without `AS_OF` nothing has scanned them. All builds share `docs/.vitepress/dist`: run one at a time, and a plain `pnpm docs:build` last.

Done when all pass and you have looked at the article in the dev server, at the width of a phone too.

## 5. Hand over

Start `pnpm docs:dev` and give the user the link to the article first, then its date and whatever you could not verify. The daily run of `docs.yml` publishes a scheduled article on its day (UTC) once it is on `main`.
