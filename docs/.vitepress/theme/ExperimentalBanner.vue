<!-- Shown above every page whose frontmatter sets `experimental: true` (wired in theme/index.ts). -->
<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'

// Registered here and not only used in the template, or `oxlint --fix` deletes the import.
defineOptions({ components: { UAlert } })
</script>

<template>
  <UAlert
    class="experimental-banner"
    role="note"
    color="warning"
    variant="subtle"
    title="Experimental page"
    description="This page is a work in progress: its content, animations and URL may change or disappear. Do not link to it or rely on it until it moves into the docs."
  />
</template>

<style scoped>
.experimental-banner {
  margin-bottom: 1.5rem;
}
</style>
