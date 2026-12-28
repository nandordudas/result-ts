<script setup lang="ts">
import { asking } from './analytics.ts'

function askAgain() {
  asking.value = true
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
