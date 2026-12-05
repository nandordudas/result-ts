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
          text: 'Recipes',
          items: [
            { text: 'HTTP client', link: '/recipes/http' },
            { text: 'Database transaction', link: '/recipes/transaction' },
            { text: 'Form validation & controllers', link: '/recipes/forms' },
            { text: 'Worker threads', link: '/recipes/workers' },
          ],
        },
      ],
      '/reference/': [
        {
          text: 'Reference',
          items: [
            { text: 'API', link: '/reference/api' },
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
