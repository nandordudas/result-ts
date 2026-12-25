<script setup lang="ts">
import { withBase } from 'vitepress'

// Drawn by scripts/charts.ts from the table next to it, one file per color scheme.
const { name, alt } = defineProps<{ name: string; alt: string }>()

const source = (mode: 'light' | 'dark') => withBase(`/charts/${name}-${mode}.svg`)
</script>

<template>
  <p>
    <img class="only-light" :src="source('light')" :alt="alt" />
    <img class="only-dark" :src="source('dark')" :alt="alt" />
  </p>
</template>
