import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitepress'

import { writeLlmsFiles } from './llms.ts'

const repo = 'https://github.com/nandordudas/result-ts'

const npm = 'https://www.npmjs.com/package/@nandordudas/result-ts'

const hungarianRedirect =
  "if (location.pathname.startsWith('/result-ts/hu/')) location.replace(location.pathname.replace('/hu/', '/') + location.hash)"

export default defineConfig({
  title: 'result-ts',
  description: 'Typed Result<T, E> for TypeScript: generator do-notation, using / await using cleanup, tagged errors.',
  base: '/result-ts/', // GitHub Pages project site: https://nandordudas.github.io/result-ts/
  lang: 'en-US',
  cleanUrls: true,
  // Slidev deck sources, built separately by `pnpm slides:build` into public/slides/.
  srcExclude: ['slides/**'],
  vite: {
    // The walkthrough runs the library in the browser; resolve it to the source, like the snippets do.
    resolve: { alias: { '@nandordudas/result-ts': fileURLToPath(new URL('../../src/result.ts', import.meta.url)) } },
  },
  lastUpdated: true,
  // The Hungarian docs were removed; older READMEs on npm still link to them. GitHub Pages has no
  // server-side redirects, so its 404 page sends /hu/... to the English page.
  transformHead: ({ page }) => (page === '404.md' ? [['script', {}, hungarianRedirect]] : []),
  buildEnd({ outDir, srcDir, site }) {
    const { title, description } = site
    const url = 'https://nandordudas.github.io/result-ts'
    writeLlmsFiles(outDir, { title, description, url, srcDir, sidebar: navigation().sidebar })
  },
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
    ...navigation(),
    logo: '/logo.svg',
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    footer: { message: 'Released under the MIT License.', copyright: 'Copyright © 2026 Nandor Dudas' },
  },
})

/** Top navigation and sidebar; the sidebar also drives `llms.txt`. */
function navigation() {
  return {
    nav: [
      { text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
      { text: 'Recipes', link: '/recipes/http', activeMatch: '/recipes/' },
      { text: 'API', link: '/reference/api', activeMatch: '/reference/' },
      { text: 'npm', link: npm },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Introduction',
          items: [
            { text: 'Why Result?', link: '/guide/why' },
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Visual walkthrough', link: '/guide/walkthrough' },
            { text: 'Slides', link: '/guide/slides' },
            { text: 'Everyday examples', link: '/guide/everyday' },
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
            { text: 'Migrating from try / catch', link: '/guide/migration' },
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
            { text: 'Config file loading', link: '/recipes/config' },
            { text: 'Transactions with await using', link: '/recipes/transaction' },
            { text: 'Drizzle transactions', link: '/recipes/drizzle' },
            { text: 'Kysely transactions', link: '/recipes/kysely' },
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
  }
}
