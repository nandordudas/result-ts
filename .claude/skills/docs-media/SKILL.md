---
name: docs-media
description: Chooses, makes and embeds visuals for the result-ts docs site - videos (Remotion), diagrams (archify), charts, covers and images. Use when a docs page or blog article needs a picture, or when judging whether it does.
metadata:
  internal: true # `npx skills add` offers only the skill for users
---

# Media for the docs

**A visual earns its place** by showing what the text and the code next to it cannot. Pages that people come to for copying or looking up (getting started, the API reference) go without.

## 1. Choose

| What the reader has to see                               | Use                                      |
| -------------------------------------------------------- | ---------------------------------------- |
| timing or change: a race, a rollback, who waits for whom | a video                                  |
| structure: parts, paths and exits to explore             | an archify diagram                       |
| numbers of a table in `docs/reference/`                  | a chart (`pnpm charts`, `<ChartImage>`)  |
| code turning into other code, step by step               | the walkthrough (`theme/walkthrough/`)   |
| what an article is about, at a glance                    | a cover                                  |
| nothing that changes or branches                         | no visual: a snippet with marked lines   |

One visual of a process per page is enough, two only in an article. Look in `docs/public/videos/` and `docs/diagrams/` first: a recipe can show the video of its article, if its code works the same way. The React hook aborts the old request, the Vue composable ignores its answer, so each has a video of its own.

Done when you can say what the reader understands sooner because of it.

## 2. Make

**Everything drawn has to be true.** Read the example's code before you draw it, above all its failure path. The file example deletes its temporary file after a full disk, but not after a killed process, so the video shows the full disk.

### Video

`docs/videos/` is a project of its own with its own lockfile, so that neither the library nor CI installs Remotion. Keep it that way. Remotion is free for individuals and companies of up to 3 people.

1. Add a scene to `src/scenes.tsx`, from the parts in `src/kit.tsx`, and list it in `scenes` with its length.
2. In `docs/videos`: `pnpm install`, then `pnpm render <name>`. It writes `<name>.mp4` and `<name>.webp` to `docs/public/videos/`; commit both. It needs Chrome. Without a name it renders all of them, as after a change in `kit.tsx`.
3. From the root: `pnpm exec tsc -p docs/videos`. The root's lint and typecheck skip this folder.
4. Look at the frames, not only at the code:

```sh
ffmpeg -v error -y -i docs/public/videos/<name>.mp4 -vf "fps=1,scale=600:-1,tile=3x4" -frames:v 1 "$TMPDIR/sheet.png"
```

What makes one work:

- 8 to 11 seconds, one idea, two rounds at most: first how it goes wrong, then how it goes right.
- `Caption` says what is happening, in one short line that stays for about two seconds. There is no sound.
- The last frame is also the still picture before it plays, so it has to make sense alone.
- Rounds share one component with a parameter, so that only the point of the video differs between them.
- Colors have a meaning: `ok` green, `err` red, `info` blue, `wait` amber for "not settled yet".

Embed: `<DocsVideo name="<name>" title="What happens in it, for those who do not see it." />`

### Diagram

Use the `archify` skill. Source in `docs/diagrams/<name>.<type>.json`, delivered HTML in `docs/public/diagrams/<name>.html`, citations pinned to a pushed commit.

Embed: `<ArchifyDiagram name="<name>" title="…" :height="640" />`. Choose the height so that the whole drawing shows without scrolling inside the frame.

### Cover

An SVG of 1200 × 480 in `docs/public/blog/`, in the style of the ones there: background `#1b1b1f`, a glow, a few labeled boxes in the colors above. An SVG used as an image cannot load the site's fonts, so it names system fonts. It has to be readable at 340 px, the width of a card.

### Other images

`![What it shows](/blog/<name>.webp){width=1200 height=480}`. The size keeps the text from jumping while it loads, and the site makes it lazy. SVG for drawings, WebP for photos and screenshots.

## 3. Check

- `pnpm test`: `test/docs-videos.test.ts` finds a video without files and files without a page, `test/blog.test.ts` a missing cover.
- `pnpm docs:build && pnpm docs:a11y <page>`. For a scheduled article, build as the `blog-article` skill says.
- In the dev server: a video starts when it is on the screen and stops when it is not; a diagram follows the color mode.

Done when you have seen it on the page, in light and dark mode.
