---
paths:
  - "docs/**"
---

# Docs site (VitePress → GitHub Pages)

- Code on the site comes from `docs/snippets/*.ts` via `<<< @/snippets/file.ts#region{lines}` imports. `tsc` typechecks the snippets and `docs/snippets/snippets.test.ts` runs them. After editing a snippet, re-check every `{lines}` highlight that points into it.
- **Tab icons** of code groups come from `vitepress-plugin-group-icons`, matched by the tab's label. A label that is no package manager or file name needs an entry in `customIcon` (`docs/.vitepress/config.ts`), or it has no icon.
- **Charts** (`docs/public/charts/`) are drawn by `pnpm charts` from the tables in `docs/reference/`; rerun it after changing a table (`test/charts.test.ts` guards it). Show one with `<ChartImage name="…" :height="…" alt="…" />` (the height of the SVG).
- Interactive diagrams: sources in `docs/diagrams/*.json`, delivered archify HTML in `docs/public/diagrams/`, embedded with `<ArchifyDiagram name="…" title="…" :height="…" />` (follows the site's dark mode). Source citations are pinned to a pushed commit.
- **Animated walkthrough** (`guide/walkthrough`, `guide/slides`, components in `theme/walkthrough/`). Code animations use `@shikijs/magic-move` (not the deprecated `shiki-magic-move`); their outputs come from running `src/` in the browser. Slidev decks in `docs/slides/` are built by `pnpm slides:build` into `docs/public/slides/` (generated, not committed) and embedded with `<SlidevDeck>`. A page still being tried out sets `experimental: true` in its frontmatter to show a warning banner; give it `search: false` and keep it out of the nav. Vue components used only in a template must also be referenced in `<script>` (e.g. `defineOptions({ components })`): `oxlint --fix` deletes template-only imports, `test/docs-theme.test.ts` guards it.
- Every page has a `description` in its frontmatter (one line; oxfmt puts it in single quotes): it is the link preview and the page's line in `llms.txt`.
- **`llms.txt`, `llms-full.txt` and one `.md` per page** are generated at the end of the docs build by `docs/.vitepress/llms.ts` from the sidebar: a page missing there is missing for LLMs too. New VitePress-only syntax in a page needs handling there (`test/llms.test.ts` guards it).
- **SEO** lives in `docs/.vitepress/seo.ts`: canonical URL, structured data and a preview image per page, drawn by `@nolebase/vitepress-plugin-og-image` from `docs/.vitepress/og-template.svg` and the sidebar's titles. The plugin rewrites the built HTML: after updating it, open a built page and check the console for hydration errors. The sitemap is VitePress's own; `docs/public/robots.txt` names it (`test/seo.test.ts` guards the address).
- **Accessibility**: `pnpm docs:a11y [filter]` scans the built site with axe-core in both color modes (needs Chrome, not in CI). Run it after changing colors, the theme or a component.
- **Motion and loading**: `theme/transitions.ts` animates page changes (View Transitions API), `LazyFrame.vue` loads embedded pages when the reader comes near them, and the walkthrough is an async component. Every animation is off under `prefers-reduced-motion`, and nothing stays hidden when a browser lacks the API.
- **Analytics** is `theme/analytics.ts`: `track` records an event, and Google Tag Manager loads only after the visitor allows it in `ConsentBanner.vue`. A new event goes into the `Events` type, the trigger in `gtm-container.json` (import it into Tag Manager again) and the table in `docs/privacy.md`; `test/analytics.test.ts` compares the last two.
- `pnpm docs:build` fails on dead links; `.github/workflows/docs.yml` deploys `main`.
- **The README diagram** comes from `docs/diagrams/result-flow.architecture.json` (archify). Export it to `docs/result-flow-{light,dark}.svg` and keep the citations pinned to a pushed commit.
