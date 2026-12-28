<script setup lang="ts">
import { useData, useRoute } from 'vitepress'
import { onMounted, watch } from 'vue'

import { answer, asking, startAnalytics, track } from './analytics.ts'

const { page } = useData()
const route = useRoute()
// Used here and not only in the template, or `oxlint --fix` deletes the imports.
const open = asking
const allow = () => answer('yes')
const refuse = () => answer('no')

onMounted(() => {
  if (import.meta.env.PROD) startAnalytics()
  watch(
    () => route.path,
    path => {
      if (page.value.isNotFound) track({ event: 'page_missing', label: path })
    },
    { immediate: true, flush: 'post' },
  )
})
</script>

<template>
  <section v-if="open" class="consent" tabindex="-1" aria-label="Analytics consent">
    <p>
      May this site use Google Analytics cookies to see which pages help and what is missing?
      <a href="/privacy">What is measured</a>
    </p>
    <div>
      <button type="button" @click="refuse">No, thanks</button>
      <button type="button" @click="allow">Allow</button>
    </div>
  </section>
</template>

<style scoped>
.consent {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 50;
  max-width: min(24rem, calc(100vw - 2rem));
  padding: 1rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-elv);
  box-shadow: var(--vp-shadow-3);
  font-size: 0.9rem;
  line-height: 1.5;
}

a {
  color: var(--vp-c-brand-1);
  text-decoration: underline;
}

div {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

/* On a phone it is a low strip, so the buttons of the home page stay in reach. */
@media (max-width: 640px) {
  .consent {
    right: 0;
    bottom: 0;
    left: 0;
    max-width: none;
    padding: 0.6rem 1rem;
    border-width: 1px 0 0;
    border-radius: 0;
    font-size: 0.8rem;
    line-height: 1.4;
  }

  div {
    margin-top: 0.5rem;
  }
}

/* Both answers look the same: neither is the "right" one. */
button {
  flex: 1;
  padding: 0.4rem 0.75rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  font-weight: 500;
}

button:hover {
  border-color: var(--vp-c-brand-1);
}
</style>
