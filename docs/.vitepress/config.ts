import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitepress'

const repo = 'https://github.com/nandordudas/result-ts'

const npm = 'https://www.npmjs.com/package/@nandordudas/result-ts'

export default defineConfig({
  title: 'result-ts',
  description: 'Typed Result<T, E> for TypeScript: generator do-notation, using / await using cleanup, tagged errors.',
  base: '/result-ts/', // GitHub Pages project site: https://nandordudas.github.io/result-ts/
  lang: 'en-US',
  cleanUrls: true,
  // Slidev deck sources, built separately by `pnpm slides:build` into public/slides/.
  srcExclude: ['slides/**'],
  vite: {
    // Experimental pages run the library in the browser; resolve it to the source, like the snippets do.
    resolve: { alias: { '@nandordudas/result-ts': fileURLToPath(new URL('../../src/result.ts', import.meta.url)) } },
  },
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
  locales: {
    root: { label: 'English', lang: 'en-US', themeConfig: english() },
    hu: {
      label: 'Magyar',
      lang: 'hu-HU',
      link: '/hu/',
      description:
        'Típusos Result<T, E> TypeScripthez: generátoros do-jelölés, using / await using takarítás, címkézett hibák.',
      themeConfig: hungarian(),
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
    search: {
      provider: 'local',
      options: {
        locales: {
          hu: {
            translations: {
              button: { buttonText: 'Keresés', buttonAriaLabel: 'Keresés' },
              modal: {
                displayDetails: 'Részletek',
                resetButtonTitle: 'Keresés törlése',
                backButtonTitle: 'Keresés bezárása',
                noResultsText: 'Nincs találat erre:',
                footer: { selectText: 'kiválasztás', navigateText: 'mozgás', closeText: 'bezárás' },
              },
            },
          },
        },
      },
    },
    outline: { level: [2, 3] },
    footer: { message: 'Released under the MIT License.', copyright: 'Copyright © 2026 Nandor Dudas' },
  },
})

function english() {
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
      '/experimental/': [
        {
          text: 'Experimental',
          items: [
            { text: 'Overview', link: '/experimental/' },
            { text: 'Wrapping: Result.try', link: '/experimental/wrapping' },
            { text: 'Wrapping: Result.fromAsync', link: '/experimental/wrapping-async' },
            { text: 'Slides', link: '/experimental/slides' },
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

function hungarian() {
  return {
    nav: [
      { text: 'Útmutató', link: '/hu/guide/getting-started', activeMatch: '/hu/guide/' },
      { text: 'Receptek', link: '/hu/recipes/http', activeMatch: '/hu/recipes/' },
      { text: 'API', link: '/hu/reference/api', activeMatch: '/hu/reference/' },
      { text: 'npm', link: npm },
    ],
    sidebar: {
      '/hu/guide/': [
        {
          text: 'Bevezetés',
          items: [
            { text: 'Miért Result?', link: '/hu/guide/why' },
            { text: 'Első lépések', link: '/hu/guide/getting-started' },
            { text: 'Hétköznapi példák', link: '/hu/guide/everyday' },
            { text: 'AI-ügynök skill', link: '/hu/guide/agent-skill' },
          ],
        },
        {
          text: 'Alapok',
          items: [
            { text: 'Resultok létrehozása', link: '/hu/guide/creating' },
            { text: 'Átalakítás', link: '/hu/guide/transforming' },
            { text: 'Resultok kezelése', link: '/hu/guide/handling' },
            { text: 'Címkézett hibák', link: '/hu/guide/tagged-errors' },
          ],
        },
        {
          text: 'Összerakás',
          items: [
            { text: 'Generátorok (do-jelölés)', link: '/hu/guide/generators' },
            { text: 'Aszinkron láncolás', link: '/hu/guide/async' },
            { text: 'Erőforrások felszabadítása', link: '/hu/guide/resources' },
            { text: 'Gyűjtemények', link: '/hu/guide/collections' },
          ],
        },
        {
          text: 'Határok',
          items: [
            { text: 'Dobó kód becsomagolása', link: '/hu/guide/interop' },
            { text: 'Szerializálás', link: '/hu/guide/serialization' },
            { text: 'Asszerciók és őrök', link: '/hu/guide/assertions' },
            { text: 'Átállás try / catch-ről', link: '/hu/guide/migration' },
          ],
        },
      ],
      '/hu/recipes/': [
        {
          text: 'Backend',
          items: [
            { text: 'HTTP-kliens', link: '/hu/recipes/http' },
            { text: 'Validálás: Zod és Valibot', link: '/hu/recipes/validation' },
            { text: 'Űrlapvalidálás és kontrollerek', link: '/hu/recipes/forms' },
            { text: 'Fájlkezelés', link: '/hu/recipes/files' },
            { text: 'Konfigurációs fájl betöltése', link: '/hu/recipes/config' },
            { text: 'Tranzakciók await using-gal', link: '/hu/recipes/transaction' },
            { text: 'Drizzle-tranzakciók', link: '/hu/recipes/drizzle' },
            { text: 'Worker threadek (Node)', link: '/hu/recipes/workers' },
          ],
        },
        {
          text: 'Frontend',
          items: [
            { text: 'Web Workerek', link: '/hu/recipes/browser-worker' },
            { text: 'jQuery', link: '/hu/recipes/jquery' },
            { text: 'Vue', link: '/hu/recipes/vue' },
            { text: 'React', link: '/hu/recipes/react' },
          ],
        },
      ],
      '/hu/experimental/': [
        {
          text: 'Kísérleti',
          items: [
            { text: 'Áttekintés', link: '/hu/experimental/' },
            { text: 'Becsomagolás: Result.try', link: '/hu/experimental/wrapping' },
            { text: 'Becsomagolás: Result.fromAsync', link: '/hu/experimental/wrapping-async' },
            { text: 'Diák', link: '/hu/experimental/slides' },
          ],
        },
      ],
      '/hu/reference/': [
        {
          text: 'Referencia',
          items: [
            { text: 'API', link: '/hu/reference/api' },
            { text: 'Költség és haszon', link: '/hu/reference/cost-benefit' },
            { text: 'Típussegédek', link: '/hu/reference/types' },
            { text: 'Teljesítmény', link: '/hu/reference/performance' },
            { text: 'Kompatibilitás', link: '/hu/reference/compatibility' },
          ],
        },
      ],
    },
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Oldal szerkesztése a GitHubon' },
    footer: { message: 'MIT licenc alatt kiadva.', copyright: 'Copyright © 2026 Nandor Dudas' },
    outline: { level: [2, 3], label: 'Ezen az oldalon' },
    docFooter: { prev: 'Előző oldal', next: 'Következő oldal' },
    lastUpdated: { text: 'Utoljára frissítve' },
    darkModeSwitchLabel: 'Megjelenés',
    lightModeSwitchTitle: 'Váltás világos témára',
    darkModeSwitchTitle: 'Váltás sötét témára',
    sidebarMenuLabel: 'Menü',
    returnToTopLabel: 'Vissza a tetejére',
    langMenuLabel: 'Nyelv váltása',
    notFound: {
      title: 'AZ OLDAL NEM TALÁLHATÓ',
      quote: 'Ez az oldal nem létezik, vagy elköltözött.',
      linkText: 'Vissza a kezdőlapra',
    },
  }
}
