<!-- An embedded page of about a megabyte: requested only when the reader comes near it, and faded in when it is ready. -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

const { src, title } = defineProps<{ src: string; title: string }>()

const box = useTemplateRef<HTMLElement>('box')
const near = ref(false)
const loaded = ref(false)
let observer: IntersectionObserver | undefined

onMounted(() => {
  // `loading="lazy"` alone starts more than a screen earlier.
  observer = new IntersectionObserver(
    entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      near.value = true
      observer?.disconnect()
    },
    { rootMargin: '200px' },
  )
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())

// Another address, such as the diagram in the other color scheme, is another page to wait for.
watch(
  () => src,
  () => (loaded.value = false),
)
</script>

<template>
  <div ref="box" class="lazy-frame" :class="{ loaded }" :aria-busy="near && !loaded">
    <iframe v-if="near" :key="src" :src="src" :title="title" allow="fullscreen" @load="loaded = true" />
  </div>
</template>

<style scoped>
.lazy-frame {
  height: 100%;
}

iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  opacity: 0;
}

.loaded iframe {
  opacity: 1;
}

@media (prefers-reduced-motion: no-preference) {
  iframe {
    transition: opacity 0.35s ease-out;
  }
}
</style>
