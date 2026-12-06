import { defineConfig } from 'vitepress'

const repo = 'https://github.com/nandordudas/result-ts'

export default defineConfig({
  title: 'result-ts',
  description: 'Typed Result<T, E> for TypeScript: generator do-notation, using / await using cleanup, tagged errors.',
  base: '/result-ts/', // GitHub Pages project site: https://nandordudas.github.io/result-ts/
  lang: 'en-US',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/result-ts/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#10b981' }],
    ['meta', { property: 'og:title', content: 'result-ts' }],
    ['meta', { property: 'og:description', content: 'Typed Result<T, E> for TypeScript' }],
  ],
  markdown: {
    theme: { light: 'github-light', dark: 'github-dark' },
    lineNumbers: true,
  },
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
      { text: 'Recipes', link: '/recipes/http', activeMatch: '/recipes/' },
      { text: 'API', link: '/reference/api', activeMatch: '/reference/' },
      { text: 'npm', link: 'https://www.npmjs.com/package/@nandordudas/result-ts' },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Introduction',
          items: [
            { text: 'Why Result?', link: '/guide/why' },
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'AI agent skill', link: '/guide/agent-skill' },
          ],
        },
        {
          text: 'Essentials',
          items: [
            { text: 'Creating results', link: '/guide/creating' },
            { text: 'Transforming', link: '/guide/transforming' },
            { text: 'Handling results', link: '/guide/handling' },
            { text: 'Tagged errors', link: '/guide/tagged-errors' },
          ],
        },
        {
          text: 'Composition',
          items: [
            { text: 'Generators (do-notation)', link: '/guide/generators' },
            { text: 'Async chaining', link: '/guide/async' },
            { text: 'Resource cleanup', link: '/guide/resources' },
            { text: 'Collections', link: '/guide/collections' },
          ],
        },
        {
          text: 'Boundaries',
          items: [
            { text: 'Wrapping throwing code', link: '/guide/interop' },
            { text: 'Serialization', link: '/guide/serialization' },
            { text: 'Assertions & guards', link: '/guide/assertions' },
          ],
        },
      ],
      '/recipes/': [
        {
          text: 'Backend',
          items: [
            { text: 'HTTP client', link: '/recipes/http' },
            { text: 'Validation: Zod & Valibot', link: '/recipes/validation' },
            { text: 'Form validation & controllers', link: '/recipes/forms' },
            { text: 'File management', link: '/recipes/files' },
            { text: 'Transactions with await using', link: '/recipes/transaction' },
            { text: 'Drizzle transactions', link: '/recipes/drizzle' },
            { text: 'Worker threads (Node)', link: '/recipes/workers' },
          ],
        },
        {
          text: 'Frontend',
          items: [
            { text: 'Web Workers', link: '/recipes/browser-worker' },
            { text: 'jQuery', link: '/recipes/jquery' },
            { text: 'Vue', link: '/recipes/vue' },
            { text: 'React', link: '/recipes/react' },
          ],
        },
      ],
      '/reference/': [
        {
          text: 'Reference',
          items: [
            { text: 'API', link: '/reference/api' },
            { text: 'Cost vs. benefit', link: '/reference/cost-benefit' },
            { text: 'Type utilities', link: '/reference/types' },
            { text: 'Performance', link: '/reference/performance' },
            { text: 'Compatibility', link: '/reference/compatibility' },
          ],
        },
      ],
    },
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    footer: { message: 'Released under the MIT License.', copyright: 'Copyright © 2026 Nandor Dudas' },
  },
})
