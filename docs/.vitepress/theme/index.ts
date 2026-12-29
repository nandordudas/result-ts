import type { Theme } from 'vitepress'
import { useData, useRoute } from 'vitepress'
// Without Inter (loaded from Google Fonts); Figtree and Maple Mono are self-hosted below.
import DefaultTheme from 'vitepress/theme-without-fonts'
import { defineAsyncComponent, h, hydrateOnVisible, onMounted, watch } from 'vue'

import ArchifyDiagram from './ArchifyDiagram.vue'
import ChartImage from './ChartImage.vue'
import ConsentBanner from './ConsentBanner.vue'
import ConsentButton from './ConsentButton.vue'
import HeroLogo from './HeroLogo.vue'
import { animatePageChanges } from './transitions.ts'

import '@fontsource-variable/figtree/wght.css'
import '@fontsource-variable/figtree/wght-italic.css'
import '@fontsource/maple-mono/400.css'
import '@fontsource/maple-mono/400-italic.css'
import '@fontsource/maple-mono/700.css'
import 'virtual:group-icons.css'
import './custom.css'

// A page or two use each of these: they are not part of what every page loads.
const ExperimentalBanner = defineAsyncComponent(() => import('./ExperimentalBanner.vue'))
import './ui.css'
const SlidevDeck = defineAsyncComponent(() => import('./walkthrough/SlidevDeck.vue'))
const WrapStory = defineAsyncComponent({
  loader: () => import('./walkthrough/WrapStory.vue'),
  hydrate: hydrateOnVisible({ rootMargin: '200px' }),
})

export default {
  extends: DefaultTheme,
  Layout: () => {
    const { frontmatter } = useData()
    return h(DefaultTheme.Layout, null, {
      'home-hero-image': () => h(HeroLogo),
      'layout-top': () => h(ConsentBanner),
      // Pages with `experimental: true` in their frontmatter get a warning banner.
      'doc-before': () => (frontmatter.value.experimental ? h(ExperimentalBanner) : null),
    })
  },
  setup() {
    // VitePress gives only its doc pages a <main>.
    const route = useRoute()
    const markMain = () => document.querySelector('.VPHome, .NotFound')?.setAttribute('role', 'main')
    onMounted(() => watch(() => route.path, markMain, { immediate: true, flush: 'post' }))
  },
  enhanceApp({ app, router }) {
    animatePageChanges(router)
    app.component('ArchifyDiagram', ArchifyDiagram)
    app.component('ChartImage', ChartImage)
    app.component('ConsentButton', ConsentButton)
    app.component('SlidevDeck', SlidevDeck)
    app.component('WrapStory', WrapStory)
  },
} satisfies Theme
