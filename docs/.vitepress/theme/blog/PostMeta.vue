<!-- Who wrote an article, when, and how long it takes to read. -->
<script setup lang="ts">
import type { Post } from '../../blog.ts'

const { post } = defineProps<{ post: Post }>()

// In UTC, like the dates themselves: the server and every browser must print the same day.
const format = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' })
const show = (date: string) => format.format(new Date(date))
</script>

<template>
  <p class="post-meta">
    <span v-if="post.scheduled" class="scheduled">Scheduled</span>
    <span>{{ post.author }}</span>
    <time :datetime="post.date">{{ show(post.date) }}</time>
    <span v-if="post.updated !== post.date">
      Updated <time :datetime="post.updated">{{ show(post.updated) }}</time>
    </span>
    <span>{{ post.minutes }} min read</span>
  </p>
</template>

<style scoped>
.post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.25rem;
  font-size: 0.875rem;
  color: var(--vp-c-text-2);
}

.scheduled {
  padding-inline: 0.6em;
  border-radius: 1em;
  background: var(--vp-c-warning-soft);
  color: var(--vp-c-warning-1);
  font-weight: 600;
}
</style>
