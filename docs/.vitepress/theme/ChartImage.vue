<script setup lang="ts">
import { withBase } from 'vitepress'

// Drawn by scripts/charts.ts from the table next to it, one file per color scheme.
// `height` is the one in the file: it reserves the space while the picture loads.
const { name, alt, height } = defineProps<{ name: string; alt: string; height: number }>()

const source = (mode: 'light' | 'dark') => withBase(`/charts/${name}-${mode}.svg`)
</script>

<template>
  <p>
    <img
      class="only-light"
      :src="source('light')"
      :alt="alt"
      width="720"
      :height="height"
      loading="lazy"
      decoding="async"
    />
    <img
      class="only-dark"
      :src="source('dark')"
      :alt="alt"
      width="720"
      :height="height"
      loading="lazy"
      decoding="async"
    />
  </p>
</template>
