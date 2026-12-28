<script setup lang="ts">
import { nextTick } from 'vue'

import { asking } from './analytics.ts'

/** Opens the banner and moves the focus there: it comes first on the page, far from this button. */
async function askAgain() {
  asking.value = true
  await nextTick()
  document.querySelector<HTMLElement>('.consent')?.focus()
}
</script>

<template>
  <button type="button" class="consent-button" @click="askAgain">Change my choice</button>
</template>

<style scoped>
.consent-button {
  padding: 0.4rem 1rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  font-weight: 500;
}

.consent-button:hover {
  border-color: var(--vp-c-brand-1);
}
</style>
