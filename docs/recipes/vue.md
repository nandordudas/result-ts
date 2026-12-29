---
description: 'A Vue composable that runs an AsyncResult function and never shows a stale response.'
---

# Vue

A composable that runs any `AsyncResult` function and exposes its state reactively. Responses from superseded runs are dropped, so quick successive calls never show stale data.

<DocsVideo name="vue-race" title="The slow first answer overwrites the second one, unless only the latest run counts." />

<<< @/../examples/vue/useAsyncResult.ts

## In a component

<<< @/../examples/vue/UserCard.ts#component

In a `.vue` single-file component the template reads the same refs:

```vue
<script setup lang="ts">
import { onMounted, watch } from 'vue'

import { useAsyncResult } from './useAsyncResult'
import { fetchUser } from './UserCard'

const props = defineProps<{ id: number }>()
const { state, data, error, run } = useAsyncResult(fetchUser)
onMounted(() => run(props.id))
watch(
  () => props.id,
  id => run(id),
) // the router reuses the component for another id
</script>

<template>
  <p v-if="state.status === 'crashed'">Something went wrong</p>
  <p v-else-if="state.status !== 'done'">Loading…</p>
  <p v-else-if="data">{{ data.name }}</p>
  <p v-else-if="error?.type === 'NotFound'">No user #{{ error.id }}</p>
  <p v-else-if="error?.type === 'HttpStatus'">Server error ({{ error.status }})</p>
  <p v-else>Offline - try again</p>
</template>
```

A function that **rejects** has a bug: expected failures are an `Err`. The state becomes `crashed`, so the component does not show "Loading…" forever, and `run` rethrows the error for `app.config.errorHandler`.

## Source

Tested in happy-dom in [`examples/vue/vue.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/vue/vue.test.ts), including the stale-response case.
