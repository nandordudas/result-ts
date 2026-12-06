import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { h } from 'vue'

import ArchifyDiagram from './ArchifyDiagram.vue'
import HeroLogo from './HeroLogo.vue'

import '@fontsource/maple-mono/400.css'
import '@fontsource/maple-mono/400-italic.css'
import '@fontsource/maple-mono/700.css'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, { 'home-hero-image': () => h(HeroLogo) }),
  enhanceApp({ app }) {
    app.component('ArchifyDiagram', ArchifyDiagram)
  },
} satisfies Theme
