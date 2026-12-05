import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'

import ArchifyDiagram from './ArchifyDiagram.vue'

import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('ArchifyDiagram', ArchifyDiagram)
  },
} satisfies Theme
