<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed } from 'vue'

import { data as sizes } from './diagrams.data.ts'
import LazyFrame from './LazyFrame.vue'

// Registered here and not only used in the template, or `oxlint --fix` deletes the import.
defineOptions({ components: { LazyFrame } })

// Embeds an interactive archify viewer (pan/zoom, focus, source links) from docs/public/diagrams.
const props = defineProps<{ name: string; title: string }>()

const { isDark } = useData()
// The space of the drawing at any width, reserved before the frame loads.
const ratio = computed(() => sizes[props.name]?.join(' / '))
const page = computed(() => withBase(`/diagrams/${props.name}.html`))
const src = computed(() => `${page.value}?embed=1&theme=${isDark.value ? 'dark' : 'light'}`)
</script>

<template>
  <figure class="archify">
    <div class="drawing" :style="{ '--ratio': ratio }">
      <LazyFrame :src="src" :title="title" />
    </div>
    <figcaption>
      <span>{{ title }}</span>
      <a :href="page" target="_blank" rel="noopener">Open interactive view ↗</a>
    </figcaption>
  </figure>
</template>

<style scoped>
.archify {
  margin: 1.5rem 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  overflow: hidden;
  background: var(--vp-c-bg-soft);
}

/*
 * Two ways to the same height. The invisible box reserves it before anything loads, in every browser: the embedded page
 * scales its drawing to the width that is left inside a padding of 0.5rem.
 */
.drawing {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  position: relative;
}

.drawing::before {
  content: '';
  box-sizing: content-box;
  grid-area: 1 / 1;
  padding: 0.5rem;
  aspect-ratio: var(--ratio);
  place-self: start stretch;
}

.drawing > * {
  position: absolute;
  inset: 0;
}

/* The frame follows its content, and the box follows the frame once that has loaded. Never lower than reserved: the page
   has to agree, which only the built one does (`allowFrameSizing` in config.ts). */
@supports (frame-sizing: content-height) {
  .drawing :deep(iframe) {
    height: auto;
    min-height: 100%;
    frame-sizing: content-height;
  }

  .drawing > .loaded {
    grid-area: 1 / 1;
    position: static;
  }
}

figcaption {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.55rem 0.9rem;
  border-top: 1px solid var(--vp-c-divider);
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
}

figcaption a {
  font-weight: 500;
  white-space: nowrap;
}
</style>
