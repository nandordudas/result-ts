<!-- Shown above every page whose frontmatter sets `experimental: true` (wired in theme/index.ts). -->
<script setup lang="ts">
import { useData } from 'vitepress'
import { computed } from 'vue'

const { lang } = useData()
const hu = computed(() => lang.value.startsWith('hu'))
</script>

<template>
  <div class="experimental-banner" role="note">
    <strong>{{ hu ? 'Kísérleti oldal' : 'Experimental page' }}</strong>
    <span v-if="hu">
      Ez az oldal még készül: a tartalma, az animációk és a címe is változhat vagy eltűnhet. Ne hivatkozz rá, és ne
      építs rá, amíg nem kerül át a dokumentációba.
    </span>
    <span v-else>
      This page is a work in progress: its content, animations and URL may change or disappear. Do not link to it or
      rely on it until it moves into the docs.
    </span>
  </div>
</template>

<style scoped>
.experimental-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.6rem;
  margin-bottom: 1.5rem;
  padding: 0.75rem 1rem;
  border: 1px solid var(--vp-c-warning-2);
  border-left-width: 4px;
  border-radius: 8px;
  background: var(--vp-c-warning-soft);
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--vp-c-text-1);
}

strong {
  color: var(--vp-c-warning-1);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-size: 0.8rem;
}
</style>
