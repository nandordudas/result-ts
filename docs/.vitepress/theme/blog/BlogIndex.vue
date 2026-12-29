<!-- The list of articles. The newest comes first and gets a whole row. -->
<script setup lang="ts">
import { useData, withBase } from 'vitepress'

import PostMeta from './PostMeta.vue'
import { data } from './posts.data.ts'

// Registered here and not only used in the template, or `oxlint --fix` deletes the import.
defineOptions({ components: { PostMeta } })
const { frontmatter } = useData()

// The same goes for these two.
const posts = data
const url = (path: string) => withBase(path)
</script>

<template>
  <div class="blog">
    <div class="intro">
      <h1>Blog</h1>
      <p>{{ frontmatter.description }} <a :href="url('/feed.xml')" target="_self">Follow the feed</a></p>
    </div>
    <ul>
      <li v-for="(post, i) in posts" :key="post.link" class="post-card">
        <article>
          <img
            class="post-cover"
            :src="url(post.cover)"
            alt=""
            width="1200"
            height="480"
            :loading="i ? 'lazy' : undefined"
            :fetchpriority="i ? undefined : 'high'"
          />
          <div class="text">
            <h2>
              <a :href="url(post.link)">{{ post.title }}</a>
            </h2>
            <p>{{ post.description }}</p>
            <PostMeta :post="post" />
          </div>
        </article>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.blog {
  max-width: 1152px;
  margin-inline: auto;
  padding: 3rem 24px 4rem;
}

h1 {
  font-size: clamp(2rem, 1.5rem + 2vw, 3rem);
  font-weight: 700;
  line-height: 1.2;
}

.intro p {
  margin-top: 0.5rem;
  color: var(--vp-c-text-2);
  text-wrap: pretty;
}

.intro a {
  font-weight: 500;
  color: var(--vp-c-brand-1);
  text-decoration: underline;
  text-underline-offset: 2px;
}

ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
  gap: 1.5rem;
  margin-top: 2rem;
}

/* A card looks at its own width, not at the window's. */
.post-card {
  container-type: inline-size;

  &:first-child {
    grid-column: 1 / -1;
  }
}

article {
  position: relative;
  display: grid;
  align-content: start;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg-soft);
  transition: border-color 0.2s;

  &:hover {
    border-color: var(--vp-c-brand-1);
  }

  &:focus-within:has(:focus-visible) {
    outline: 2px solid var(--vp-c-brand-1);
    outline-offset: 2px;
  }

  @container (inline-size > 44rem) {
    grid-template-columns: 3fr 2fr;
    align-items: center;
  }
}

.text {
  display: grid;
  gap: 0.6rem;
  padding: 1.25rem;
}

h2 {
  font-size: 1.35rem;
  font-weight: 650;
  line-height: 1.3;
  text-wrap: balance;
}

/* The whole card is the link. */
h2 a::after {
  content: '';
  position: absolute;
  inset: 0;
}

.text > p:first-of-type {
  color: var(--vp-c-text-2);
  text-wrap: pretty;
}
</style>
