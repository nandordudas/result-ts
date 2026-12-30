import type { Theme } from 'vitepress'
import { ClientOnly, useData, useRoute, withBase } from 'vitepress'
// Without Inter (loaded from Google Fonts); Figtree and Maple Mono are self-hosted below.
import DefaultTheme from 'vitepress/theme-without-fonts'
import { defineAsyncComponent, h, hydrateOnVisible, onMounted, provide, watch } from 'vue'

import { animateAppearance } from './appearance.ts'
import ArchifyDiagram from './ArchifyDiagram.vue'
import PostHeader from './blog/PostHeader.vue'
import ChartImage from './ChartImage.vue'
import ConsentBanner from './ConsentBanner.vue'
import ConsentButton from './ConsentButton.vue'
import DocsVideo from './DocsVideo.vue'
import EffectMenu from './EffectMenu.vue'
import { applyEffects, chosen, current, followEffects, lightCards } from './effects.ts'
import HeroLogo from './HeroLogo.vue'
import { squeezeCards } from './jelly.ts'
import { animatePageChanges } from './transitions.ts'

import '@fontsource-variable/figtree/wght.css'
import '@fontsource-variable/figtree/wght-italic.css'
import '@fontsource/maple-mono/400.css'
import '@fontsource/maple-mono/400-italic.css'
import '@fontsource/maple-mono/700.css'
import 'virtual:group-icons.css'
import './fonts.css'
import './custom.css'
import './ui.css'
import './blog/blog.css'
import './effects.css'

// A page or two use each of these: they are not part of what every page loads.
const BlogIndex = defineAsyncComponent(() => import('./blog/BlogIndex.vue'))
const ExperimentalBanner = defineAsyncComponent(() => import('./ExperimentalBanner.vue'))
const HeroLiquid = defineAsyncComponent(() => import('./liquid/HeroLiquid.vue'))
const SlidevDeck = defineAsyncComponent(() => import('./walkthrough/SlidevDeck.vue'))
const WrapStory = defineAsyncComponent({
  loader: () => import('./walkthrough/WrapStory.vue'),
  hydrate: hydrateOnVisible({ rootMargin: '200px' }),
})

type Story = { title: string; link: string }

export default {
  extends: DefaultTheme,
  Layout: () => {
    const { frontmatter } = useData()
    return h(DefaultTheme.Layout, null, {
      'home-hero-image': () => [
        // Not in the built page: only the browser knows the choice.
        h(ClientOnly, null, { default: () => (current.hero === 'liquid' ? h(HeroLiquid) : null) }),
        h(HeroLogo),
      ],
      'layout-top': () => h(ConsentBanner),
      // Pages with `experimental: true` in their frontmatter get a warning banner.
      'doc-before': () => [
        frontmatter.value.experimental ? h(ExperimentalBanner) : null,
        frontmatter.value.post ? h(PostHeader, { post: frontmatter.value.post }) : null,
      ],
      // A recipe that an article explains links to it. Set by `blogData` once the article is published.
      'doc-footer-before': () => (frontmatter.value.story ? storyLink(frontmatter.value.story as Story) : null),
    })
  },
  setup() {
    provide('toggle-appearance', animateAppearance(useData().isDark))
    // VitePress gives only its doc pages a <main>.
    const route = useRoute()
    const markMain = () => document.querySelector('.VPHome, .VPPage, .NotFound')?.setAttribute('role', 'main')
    onMounted(() => watch(() => route.path, markMain, { immediate: true, flush: 'post' }))
  },
  enhanceApp({ app, router }) {
    animatePageChanges(router)
    if (!import.meta.env.SSR) {
      followEffects()
      lightCards()
      squeezeCards(() => chosen('cards') === 'jelly' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      // While working on the site, a choice counts at once, also one made in the panels of the developer tools.
      if (import.meta.env.DEV) setInterval(applyEffects, 300)
    }
    app.component('ArchifyDiagram', ArchifyDiagram)
    app.component('BlogIndex', BlogIndex)
    app.component('DocsVideo', DocsVideo)
    app.component('ChartImage', ChartImage)
    app.component('ConsentButton', ConsentButton)
    app.component('EffectMenu', EffectMenu)
    app.component('SlidevDeck', SlidevDeck)
    app.component('WrapStory', WrapStory)
  },
} satisfies Theme

function storyLink({ title, link }: Story) {
  return h('p', { class: 'story' }, ['The story behind this recipe: ', h('a', { href: withBase(link) }, title)])
}
