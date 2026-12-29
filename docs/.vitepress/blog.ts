// The blog: reads docs/blog/*.md once for everything that lists articles (index, sidebar, page headers, feed).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** One article, from its frontmatter and its heading. Dates are `YYYY-MM-DD`. */
export interface Post {
  title: string
  description: string
  author: string
  date: string
  /** Set by hand: the date in git also changes when only the formatting does. */
  updated: string
  /** An image of 1200 × 480 in docs/public. */
  cover: string
  /** The recipe it explains, such as `http`. */
  recipe: string | undefined
  /** Site path, such as `/blog/http-client`. */
  link: string
  /** Reading time. */
  minutes: number
  /** Its day has not come yet (UTC). */
  scheduled: boolean
}

const WORDS_PER_MINUTE = 220

/** Every article, the newest first. */
export function readPosts(srcDir: string, now = new Date()): Post[] {
  const today = now.toISOString().slice(0, 10)
  return readdirSync(join(srcDir, 'blog'))
    .filter(file => file.endsWith('.md') && file !== 'index.md')
    .map(file => readPost(file, readFileSync(join(srcDir, 'blog', file), 'utf8').replaceAll('\r\n', '\n'), today))
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** The articles that this run shows: a build leaves out the scheduled ones, the dev server marks them. */
export function sitePosts(srcDir: string): Post[] {
  const posts = readPosts(srcDir)
  return process.env.NODE_ENV === 'production' ? posts.filter(post => !post.scheduled) : posts
}

function readPost(file: string, source: string, today: string): Post {
  const [frontmatter = '', body = ''] = source.replace('---\n', '').split(/\n---\n(.*)/s)
  const field = (key: string) => frontmatterField(frontmatter, key)
  const date = field('date')
  const post = {
    title: /^# (.+)$/m.exec(body)?.[1],
    description: field('description'),
    author: field('author'),
    date,
    updated: field('updated') ?? date,
    cover: field('cover'),
  }
  assertComplete(file, post)
  return {
    ...post,
    recipe: field('recipe'),
    link: `/blog/${file.slice(0, -'.md'.length)}`,
    minutes: readingTime(body),
    scheduled: post.date > today,
  }
}

/** One line of the frontmatter. Quotes around the text go. */
function frontmatterField(frontmatter: string, key: string): string | undefined {
  return new RegExp(`^${key}: '?(.+?)'?$`, 'm').exec(frontmatter)?.[1]?.replaceAll("''", "'")
}

/** Stops the build at an article that lacks something: a card without a date is worse than no build. */
function assertComplete<T extends object>(file: string, post: T): asserts post is { [K in keyof T]: string } & T {
  for (const [key, value] of Object.entries(post)) if (!value) throw new Error(`blog: ${file} has no ${key}`)
  const { date, updated } = post as Partial<Post>
  for (const day of [date, updated])
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day!)) throw new Error(`blog: ${file} has a date that is not YYYY-MM-DD: ${day}`)
}

/** Minutes for the prose; code is looked at, not read word by word. */
function readingTime(body: string): number {
  const prose = body.replaceAll(/^```[\s\S]+?^```$|^<.+$/gm, '')
  return Math.max(1, Math.round(prose.split(/\s+/).length / WORDS_PER_MINUTE))
}

/** What the theme needs on one page: its own article, or the article that explains this recipe. */
export function blogData(relativePath: string, posts: Post[]): object {
  const link = `/${relativePath.replace(/\.md$/, '')}`
  const post = posts.find(p => p.link === link)
  if (post) return { post, pageClass: 'blog-post', lastUpdated: false } // the header shows the dates
  const story = posts.find(p => p.recipe && link === `/recipes/${p.recipe}`)
  return story ? { story: { title: story.title, link: story.link } } : {}
}

/** The published articles as an Atom feed: unlike RSS, it has a date for the update too. */
export function atomFeed(posts: Post[], { title, url }: { title: string; url: string }): string {
  const published = posts.filter(post => !post.scheduled)
  const updated =
    published
      .map(post => post.updated)
      .sort()
      .at(-1) ?? '1970-01-01'
  const entries = published.map(
    post => `  <entry>
    <title>${escapeXml(post.title)}</title>
    <link href="${url}${post.link}"/>
    <id>${url}${post.link}</id>
    <published>${post.date}T00:00:00Z</published>
    <updated>${post.updated}T00:00:00Z</updated>
    <author><name>${escapeXml(post.author)}</name></author>
    <summary>${escapeXml(post.description)}</summary>
  </entry>
`,
  )
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeXml(title)}</title>
  <link href="${url}/blog/"/>
  <link rel="self" type="application/atom+xml" href="${url}/feed.xml"/>
  <id>${url}/blog/</id>
  <updated>${updated}T00:00:00Z</updated>
${entries.join('')}</feed>
`
}

function escapeXml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
