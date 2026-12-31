---
description: 'The tools behind the library and this site: TypeScript, Vitest, Oxc, VitePress, Slidev, archify, Claude and others.'
---

# Built with

The library has no dependencies, so none of this reaches your project. These are the tools that check it, publish it and draw this site. Thanks to everyone who makes them.

## Library

| Tool                                                                                       | Used for                                                                         |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| [TypeScript](https://www.typescriptlang.org)                                               | The language, and the type tests: version 7, and 5.8 as the oldest supported one |
| [Rslib](https://rslib.rs)                                                                  | Builds the package                                                               |
| [pnpm](https://pnpm.io)                                                                    | Installs dependencies and runs the scripts                                       |
| [publint](https://publint.dev), [Are the types wrong?](https://arethetypeswrong.github.io) | Check that the package works with every way of importing it                      |

## Tests

| Tool                                                                                                  | Used for                                        |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| [Vitest](https://vitest.dev)                                                                          | Tests, coverage and [benchmarks](./performance) |
| [fast-check](https://fast-check.dev)                                                                  | Laws that must hold for all values              |
| [Testing Library](https://testing-library.com), [happy-dom](https://github.com/capricorn86/happy-dom) | Tests of the React and browser examples         |

## Examples

The [recipes](/recipes/http) show the library together with these, and the tests run them.

| Tool                                                                                                  | Used for                                                                                   |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Zod](https://zod.dev), [Valibot](https://valibot.dev), [Standard Schema](https://standardschema.dev) | [Validation](/recipes/validation)                                                          |
| [Drizzle](https://orm.drizzle.team), [Kysely](https://kysely.dev)                                     | Transactions, with [Drizzle](/recipes/drizzle) and with [Kysely](/recipes/kysely)          |
| [PGlite](https://pglite.dev)                                                                          | A Postgres inside the test process, for both                                               |
| [React](https://react.dev), [Vue](https://vuejs.org), [jQuery](https://jquery.com)                    | The recipes for [React](/recipes/react), [Vue](/recipes/vue) and [jQuery](/recipes/jquery) |

## Code quality

| Tool                                                                                                                                                                 | Used for                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Oxlint and Oxfmt](https://oxc.rs), [tsgolint](https://github.com/oxc-project/tsgolint)                                                                              | Linting, with type-aware rules, and formatting                               |
| [Anthony Fu's ESLint config](https://github.com/antfu/eslint-config)                                                                                                 | The source of the lint rules and the code style                              |
| [Perfectionist](https://perfectionist.dev), [eslint-plugin-regexp](https://github.com/ota-meshi/eslint-plugin-regexp), [e18e](https://github.com/e18e/eslint-plugin) | More lint rules: sorted imports, safer regular expressions, modern built-ins |
| [CSpell](https://cspell.org)                                                                                                                                         | Spell checking, these pages included                                         |
| [actionlint](https://github.com/rhysd/actionlint), [zizmor](https://docs.zizmor.sh)                                                                                  | Checks of the GitHub Actions workflows, security included                    |

## This site

| Tool                                                                                                                                                                                                                           | Used for                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| [VitePress](https://vitepress.dev), [Vue](https://vuejs.org)                                                                                                                                                                   | The site and its interactive parts                                                                    |
| [Shiki](https://shiki.style), [Vitesse](https://github.com/antfu/vscode-theme-vitesse)                                                                                                                                         | Syntax highlighting, the animated code of the [walkthrough](/guide/walkthrough), and the color themes |
| [Nuxt UI](https://ui.nuxt.com), [Tailwind CSS](https://tailwindcss.com)                                                                                                                                                        | The buttons and badges of the walkthrough, and the banner of experimental pages                       |
| [archify](https://github.com/tt-a1i/archify)                                                                                                                                                                                   | The interactive diagrams                                                                              |
| [Slidev](https://sli.dev)                                                                                                                                                                                                      | The [slides](/guide/slides)                                                                           |
| [Remotion](https://www.remotion.dev)                                                                                                                                                                                           | The videos                                                                                            |
| [Figtree](https://fontsource.org/fonts/figtree), [Maple Mono](https://github.com/subframe7536/maple-font)                                                                                                                      | The fonts for text and code, self-hosted with [Fontsource](https://fontsource.org)                    |
| [Atkinson Hyperlegible Next](https://fontsource.org/fonts/atkinson-hyperlegible-next), [Literata](https://fontsource.org/fonts/literata), [Ioskeley Mono](https://github.com/ahatem), [Obel Mono](https://typographic.systems) | The other fonts that you can choose in the menu of the version                                        |
| [vitepress-plugin-group-icons](https://vp.yuy1n.io)                                                                                                                                                                            | The icons in the tabs of code examples                                                                |
| [vitepress-plugin-og-image](https://nolebase-integrations.ayaka.io/pages/en/integrations/vitepress-plugin-og-image/)                                                                                                           | The preview image of each page                                                                        |
| [axe-core](https://github.com/dequelabs/axe-core)                                                                                                                                                                              | Accessibility scans, color contrast included                                                          |

## Writing and releasing

| Tool                                                                                                                 | Used for                                                            |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Claude](https://claude.com/product/claude-code)                                                                     | An AI assistant that helps with the code, the tests and these pages |
| [bumpp](https://github.com/made-in-common/bumpp), [changelogithub](https://github.com/made-in-common/changelogithub) | Raise the version and write the release notes                       |
| [taze](https://github.com/made-in-common/taze), [Dependabot](https://docs.github.com/en/code-security/dependabot)    | Keep the dependencies and the GitHub Actions up to date             |
| [GitHub Actions and Pages](https://docs.github.com/en/actions)                                                       | Run the checks, publish the package and host this site              |

The exact versions are in [`pnpm-workspace.yaml`](https://github.com/nandordudas/result-ts/blob/main/pnpm-workspace.yaml); those of actionlint and zizmor are in [`mise.toml`](https://github.com/nandordudas/result-ts/blob/main/mise.toml).
