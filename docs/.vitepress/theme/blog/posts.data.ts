import { fileURLToPath } from 'node:url'

import { sitePosts } from '../../blog.ts'
import type { Post } from '../../blog.ts'

declare const data: Post[]
export { data }

export default {
  watch: ['../../../blog/*.md'],
  load: (): Post[] => sitePosts(fileURLToPath(new URL('../../..', import.meta.url))),
}
