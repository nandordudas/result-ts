<!--
  A short silent video from docs/videos. Nothing but the still picture loads until it is on the screen; then it plays once.
  Under `prefers-reduced-motion` it waits for the play button.
-->
<script setup lang="ts">
import { withBase } from 'vitepress'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

const { name, title } = defineProps<{ name: string; title: string }>()

// Used in the script too, or `oxlint --fix` deletes the import.
const file = (extension: string) => withBase(`/videos/${name}.${extension}`)

const video = useTemplateRef<HTMLVideoElement>('video')
/** Whether scrolling may start it: at first, and after scrolling has stopped it. Not after the reader has. */
let mayPlay = true
let observer: IntersectionObserver | undefined

function onScroll(player: HTMLVideoElement, visible: boolean): void {
  if (visible && mayPlay) {
    mayPlay = false
    player.play().catch(() => {}) // not allowed, such as in a battery saver: the button is still there
  } else if (!visible && !player.paused) {
    mayPlay = true
    player.pause()
  }
}

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const player = video.value!
  observer = new IntersectionObserver(entries => onScroll(player, entries.at(-1)!.isIntersecting), { threshold: 0.6 })
  observer.observe(player)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <figure class="docs-video">
    <video
      ref="video"
      :src="file('mp4')"
      :poster="file('webp')"
      :aria-label="title"
      width="1200"
      height="480"
      preload="none"
      controls
      muted
      playsinline
    />
    <figcaption>{{ title }}</figcaption>
  </figure>
</template>

<style scoped>
.docs-video {
  margin: 1.5rem 0;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

video {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 5 / 2;
  background: #1b1b1f;
}

figcaption {
  padding: 0.55rem 0.9rem;
  border-top: 1px solid var(--vp-c-divider);
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
}
</style>
