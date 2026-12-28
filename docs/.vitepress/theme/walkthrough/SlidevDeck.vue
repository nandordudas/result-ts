<!-- Embeds a Slidev deck built by `pnpm slides:build` into docs/public/slides/<name>/. -->
<script setup lang="ts">
import { withBase } from 'vitepress'
import { computed } from 'vue'

import LazyFrame from '../LazyFrame.vue'

// Registered here and not only used in the template, or `oxlint --fix` deletes the import.
defineOptions({ components: { LazyFrame } })

const props = defineProps<{ name: string; title: string }>()

const page = computed(() => withBase(`/slides/${props.name}/index.html`))
</script>

<template>
  <figure class="slidev-deck">
    <div class="frame">
      <LazyFrame :src="`${page}#/1?embedded=true`" :title="title" />
    </div>
    <figcaption>
      <span>{{ title }}</span>
      <a :href="`${page}#/1`" target="_blank" rel="noopener">Open full screen ↗</a>
    </figcaption>
  </figure>
</template>

<style scoped>
.slidev-deck {
  margin: 1.5rem 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  overflow: hidden;
  background: var(--vp-c-bg-soft);
}

.frame {
  aspect-ratio: 16 / 9;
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
