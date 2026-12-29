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

## Code quality

| Tool                                                                                | Used for                                                  |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------- |
| [Oxlint and Oxfmt](https://oxc.rs)                                                  | Linting and formatting                                    |
| [Anthony Fu's ESLint config](https://github.com/antfu/eslint-config)                | The source of the lint rules and the code style           |
| [CSpell](https://cspell.org)                                                        | Spell checking, these pages included                      |
| [actionlint](https://github.com/rhysd/actionlint), [zizmor](https://docs.zizmor.sh) | Checks of the GitHub Actions workflows, security included |

## This site

| Tool                                                                                                                 | Used for                                                                                              |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [VitePress](https://vitepress.dev), [Vue](https://vuejs.org)                                                         | The site and its interactive parts                                                                    |
| [Shiki](https://shiki.style), [Vitesse](https://github.com/antfu/vscode-theme-vitesse)                               | Syntax highlighting, the animated code of the [walkthrough](/guide/walkthrough), and the color themes |
| [Nuxt UI](https://ui.nuxt.com), [Tailwind CSS](https://tailwindcss.com)                                              | The buttons and badges of the walkthrough                                                             |
| [archify](https://github.com/tt-a1i/archify)                                                                         | The interactive diagrams                                                                              |
| [Slidev](https://sli.dev)                                                                                            | The [slides](/guide/slides)                                                                           |
| [Remotion](https://www.remotion.dev)                                                                                 | The videos                                                                                            |
| [Figtree](https://fontsource.org/fonts/figtree), [Maple Mono](https://github.com/subframe7536/maple-font)            | The fonts for text and code, self-hosted with [Fontsource](https://fontsource.org)                    |
| [vitepress-plugin-group-icons](https://vp.yuy1n.io)                                                                  | The icons in the tabs of code examples                                                                |
| [vitepress-plugin-og-image](https://nolebase-integrations.ayaka.io/pages/en/integrations/vitepress-plugin-og-image/) | The preview image of each page                                                                        |
| [axe-core](https://github.com/dequelabs/axe-core)                                                                    | Accessibility scans, color contrast included                                                          |

## Writing and releasing

| Tool                                                                                                                 | Used for                                                            |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Claude](https://claude.com/product/claude-code)                                                                     | An AI assistant that helps with the code, the tests and these pages |
| [bumpp](https://github.com/made-in-common/bumpp), [changelogithub](https://github.com/made-in-common/changelogithub) | Raise the version and write the release notes                       |
| [GitHub Actions and Pages](https://docs.github.com/en/actions)                                                       | Run the checks, publish the package and host this site              |

The exact versions are in [`pnpm-workspace.yaml`](https://github.com/nandordudas/result-ts/blob/main/pnpm-workspace.yaml).
