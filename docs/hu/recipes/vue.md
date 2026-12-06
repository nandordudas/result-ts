# Vue

Egy composable, amely bármilyen `AsyncResult` függvényt lefuttat, és reaktívan elérhetővé teszi az állapotát. A felülírt futások válaszait eldobja, így a gyors egymás utáni hívások soha nem mutatnak elavult adatot.

<<< @/../examples/vue/useAsyncResult.ts

## Egy komponensben

<<< @/../examples/vue/UserCard.ts#component

Egy `.vue` egyfájlos komponensben a sablon ugyanezeket a refeket olvassa:

```vue
<script setup lang="ts">
import { onMounted } from 'vue'

import { useAsyncResult } from './useAsyncResult'
import { fetchUser } from './UserCard'

const props = defineProps<{ id: number }>()
const { state, data, error, run } = useAsyncResult(fetchUser)
onMounted(() => run(props.id))
</script>

<template>
  <p v-if="state.status !== 'done'">Loading…</p>
  <p v-else-if="data">{{ data.name }}</p>
  <p v-else-if="error?.type === 'NotFound'">No user #{{ error.id }}</p>
  <p v-else-if="error?.type === 'HttpStatus'">Server error ({{ error.status }})</p>
  <p v-else>Offline - try again</p>
</template>
```

## Forrás

happy-dom-ban tesztelve az [`examples/vue/vue.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/vue/vue.test.ts) fájlban, az elavult válasz esetével együtt.
