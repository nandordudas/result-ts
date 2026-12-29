import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitepress'
import { groupIconMdPlugin, groupIconVitePlugin } from 'vitepress-plugin-group-icons'
import ui from '@nuxt/ui/vite'

import pkg from '../../package.json' with { type: 'json' }
import { writeLlmsFiles } from './llms.ts'
import { hungarianRedirect, pageHead, writePreviewImages } from './seo.ts'
import { dark, light } from './theme/code-themes.ts'

const repo = 'https://github.com/nandordudas/result-ts'

const npm = 'https://www.npmjs.com/package/@nandordudas/result-ts'

const jsr = 'https://jsr.io/@nandordudas/result-ts'

// The custom domain is set in the repository's Pages settings; nandordudas.github.io/result-ts redirects to it.
const site = 'https://result-ts.dev'

// bumpp raises the version in the release commit, and that commit redeploys the site: no git tags needed here.
const release = `v${pkg.version}`

/** The commit this site is built from: `main` may be ahead of the release. */
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()

export default defineConfig({
  title: 'result-ts',
  description: 'Typed Result<T, E> for TypeScript: generator do-notation, using / await using cleanup, tagged errors.',
  lang: 'en-US',
  cleanUrls: true,
  // Slidev deck sources, built separately by `pnpm slides:build` into public/slides/.
  srcExclude: ['slides/**'],
  vite: {
    // The walkthrough runs the library in the browser; resolve it to the source, like the snippets do.
    resolve: { alias: { '@nandordudas/result-ts': fileURLToPath(new URL('../../src/result.ts', import.meta.url)) } },
    // Icons in the tabs of code groups, matched by label. The plugin knows package managers and file extensions.
    plugins: [
      groupIconVitePlugin({
        customIcon: {
          with: 'vscode-icons:file-type-typescript', // "with throw", "with Result"
          skills: 'vscode-icons:file-type-shell',
          zod: 'logos:zod',
          valibot: 'vscode-icons:file-type-typescript', // has no icon of its own
        },
      }),
    ],
  },
    ssr: { noExternal: ['@nuxt/ui'] },
  lastUpdated: true,
  // The Hungarian docs were removed; older READMEs on npm still link to them. GitHub Pages has no
      // Components are imported by name, and only the listed ones get their styles (test/docs-theme.test.ts).
      // VitePress has its own router and color mode.
      ui({
        router: false,
        colorMode: false,
        autoImport: false,
        components: false,
        dts: false,
        theme: { prefix: 'tw' },
        experimental: { componentDetection: ['Alert', 'Badge', 'Button'] },
      }),
        customIcon: {
          with: 'vscode-icons:file-type-typescript', // "with throw", "with Result"
          skills: 'vscode-icons:file-type-shell',
          zod: 'logos:zod',
  // server-side redirects, so its 404 page sends /hu/... to the English page.
  // Every other page names its canonical URL and gets its own link preview.
  transformHead(context) {
    return context.page === '404.md' ? [['script', {}, hungarianRedirect]] : pageHead(context, site)
  },
  sitemap: { hostname: `${site}/` },
  async buildEnd(siteConfig) {
    const { outDir, srcDir } = siteConfig
    const { title, description } = siteConfig.site
    writeLlmsFiles(outDir, { title, description, url: site, srcDir, sidebar: navigation().sidebar })
    await writePreviewImages(siteConfig, site)
  },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#10b981' }],
    ['meta', { property: 'og:site_name', content: 'result-ts' }],
  ],
  markdown: {
    theme: { light, dark },
    lineNumbers: true,
    config: md => void md.use(groupIconMdPlugin),
  },
  themeConfig: {
    ...navigation(),
    logo: '/logo.svg',
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    footer: {
      message: `Released under the MIT License. <a href="${repo}/releases/tag/${release}">${release}</a> · built from <a href="${repo}/commit/${commit}"><code>${commit.slice(0, 7)}</code></a>`,
      copyright: 'Copyright © 2026 Nandor Dudas',
    },
  },
})

/** Top navigation and sidebar; the sidebar also drives `llms.txt`. */
function navigation() {
  return {
    nav: [
      { text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
      { text: 'Recipes', link: '/recipes/http', activeMatch: '/recipes/' },
      { text: 'API', link: '/reference/api', activeMatch: '/reference/' },
      {
        text: release,
        items: [
          { text: 'Release history', link: '/reference/releases' },
          { text: `Notes for ${release}`, link: `${repo}/releases/tag/${release}` },
          { text: 'npm', link: npm },
          { text: 'JSR', link: jsr },
          { text: 'Changes since this release', link: `${repo}/compare/${release}...main` },
          { text: 'Privacy', link: '/privacy' },
        ],
      },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Introduction',
          items: [
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Everyday examples', link: '/guide/everyday' },
            { text: 'Why Result?', link: '/guide/why' },
            { text: 'Visual walkthrough', link: '/guide/walkthrough' },
            { text: 'Slides', link: '/guide/slides' },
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
            { text: 'Error messages', link: '/guide/messages' },
            { text: 'Migrating from try / catch', link: '/guide/migration' },
            { text: 'Troubleshooting', link: '/guide/troubleshooting' },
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
        {
          text: 'Experimental',
          items: [{ text: 'Decorators', link: '/recipes/decorators' }],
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
            { text: 'Comparison', link: '/reference/comparison' },
            { text: 'Compatibility', link: '/reference/compatibility' },
            { text: 'Release history', link: '/reference/releases' },
            { text: 'Built with', link: '/reference/built-with' },
          ],
        },
      ],
    },
  }
}
