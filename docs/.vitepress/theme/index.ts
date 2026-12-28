import type { Theme } from 'vitepress'
import { useData } from 'vitepress'
// Without Inter (loaded from Google Fonts); Figtree and Maple Mono are self-hosted below.
import DefaultTheme from 'vitepress/theme-without-fonts'
import { h } from 'vue'

import ArchifyDiagram from './ArchifyDiagram.vue'
import ChartImage from './ChartImage.vue'
import ConsentBanner from './ConsentBanner.vue'
import ConsentButton from './ConsentButton.vue'
import ExperimentalBanner from './ExperimentalBanner.vue'
import HeroLogo from './HeroLogo.vue'
import SlidevDeck from './walkthrough/SlidevDeck.vue'
import WrapStory from './walkthrough/WrapStory.vue'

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
      'layout-bottom': () => h(ConsentBanner),
      // Pages with `experimental: true` in their frontmatter get a warning banner.
      'doc-before': () => (frontmatter.value.experimental ? h(ExperimentalBanner) : null),
    })
  },
  enhanceApp({ app }) {
    app.component('ArchifyDiagram', ArchifyDiagram)
    app.component('ChartImage', ChartImage)
    app.component('ConsentButton', ConsentButton)
    app.component('SlidevDeck', SlidevDeck)
    app.component('WrapStory', WrapStory)
  },
} satisfies Theme
