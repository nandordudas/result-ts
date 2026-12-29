<!-- Above the heading of an article. The cover is the largest thing on the screen, so it loads first. -->
<script setup lang="ts">
import { withBase } from 'vitepress'

import type { Post } from '../../blog.ts'
import PostMeta from './PostMeta.vue'

// Registered here and not only used in the template, or `oxlint --fix` deletes the import.
defineOptions({ components: { PostMeta } })
const { post } = defineProps<{ post: Post }>()

/** Used in the script too, or `oxlint --fix` deletes the import. */
const url = (path: string) => withBase(path)
</script>

<template>
  <div class="post-header">
    <a :href="url('/blog/')">← All articles</a>
    <img class="post-cover" :src="url(post.cover)" alt="" width="1200" height="480" fetchpriority="high" />
    <PostMeta :post="post" />
  </div>
</template>

<style scoped>
.post-header {
  display: grid;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

a {
  justify-self: start;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--vp-c-brand-1);
}
</style>
