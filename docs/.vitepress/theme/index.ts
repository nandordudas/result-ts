import type { Theme } from 'vitepress'
import { useData } from 'vitepress'
// Without Inter (loaded from Google Fonts); Figtree and Maple Mono are self-hosted below.
import DefaultTheme from 'vitepress/theme-without-fonts'
import { h } from 'vue'

import ArchifyDiagram from './ArchifyDiagram.vue'
import ExperimentalBanner from './experimental/ExperimentalBanner.vue'
import SlidevDeck from './experimental/SlidevDeck.vue'
import WrapStory from './experimental/WrapStory.vue'
import HeroLogo from './HeroLogo.vue'

import '@fontsource-variable/figtree/wght.css'
import '@fontsource-variable/figtree/wght-italic.css'
import '@fontsource/maple-mono/400.css'
import '@fontsource/maple-mono/400-italic.css'
import '@fontsource/maple-mono/700.css'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout: () => {
    const { frontmatter } = useData()
    return h(DefaultTheme.Layout, null, {
      'home-hero-image': () => h(HeroLogo),
      // Pages with `experimental: true` in their frontmatter get a warning banner.
      'doc-before': () => (frontmatter.value.experimental ? h(ExperimentalBanner) : null),
    })
  },
  enhanceApp({ app }) {
    app.component('ArchifyDiagram', ArchifyDiagram)
    app.component('SlidevDeck', SlidevDeck)
    app.component('WrapStory', WrapStory)
  },
} satisfies Theme
