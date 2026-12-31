// What search engines and link previews read: canonical URLs, structured data and one preview image per page.
import { fileURLToPath } from 'node:url'

import { buildEndGenerateOpenGraphImages } from '@nolebase/vitepress-plugin-og-image/vitepress'
import type { HeadConfig, SiteConfig, TransformContext } from 'vitepress'

import type { Post } from './blog.ts'

const HOME = 'index.md'

/** Pages outside the sidebar, for which llms.ts writes no Markdown. */
const WITHOUT_MARKDOWN = new Set(['privacy.md', 'blog/index.md'])

/** Script of the 404 page: the Hungarian pages are gone. All slashes after `/hu` go: `//host` would leave the site. */
export const hungarianRedirect =
  "if (location.pathname.startsWith('/hu/')) location.replace(location.pathname.replace(/^\\/hu\\/+/, '/') + location.hash)"

/** First path segment of a page → the name and the first page of its section. */
const sections: Record<string, { name: string; link: string }> = {
  guide: { name: 'Guide', link: '/guide/getting-started' },
  recipes: { name: 'Recipes', link: '/recipes/http' },
  reference: { name: 'Reference', link: '/reference/api' },
  blog: { name: 'Blog', link: '/blog/' },
}

/** The parts of VitePress's context that the tags depend on. */
type Page = Pick<TransformContext, 'title' | 'description'> & {
  pageData: Pick<TransformContext['pageData'], 'relativePath' | 'title' | 'lastUpdated' | 'frontmatter'>
}

/** The `<head>` tags that differ from page to page. The preview image is added by `writePreviewImages`. */
export function pageHead({ pageData, title, description }: Page, site: string): HeadConfig[] {
  const { relativePath } = pageData
  const url = `${site}/${relativePath.replace(/(^|\/)index\.md$|\.md$/, '$1')}`
  const head: HeadConfig[] = [
    ['link', { rel: 'canonical', href: url }],
    ['meta', { property: 'og:url', content: url }],
    ['meta', { property: 'og:title', content: title }],
    ['meta', { property: 'og:description', content: description }],
  ]
  if (relativePath === HOME) return [...head, jsonLd(...homeData(site, description))]
  // The page as Markdown, written by llms.ts.
  if (!WITHOUT_MARKDOWN.has(relativePath))
    head.push(['link', { rel: 'alternate', type: 'text/markdown', href: `${url}.md` }])
  return [...head, jsonLd(...articleData({ pageData, title, description }, url, site))]
}

/** Draws `og-<page>.png` next to every page and adds its `og:image` and `twitter:*` tags. */
export async function writePreviewImages(config: SiteConfig, site: string): Promise<void> {
  const generate = buildEndGenerateOpenGraphImages({
    baseUrl: site,
    templateSvgPath: fileURLToPath(new URL('og-template.svg', import.meta.url)),
    maxCharactersPerLine: 24,
    category: {
      byCustomGetter: ({ link = '' }) => sections[link.split('/')[1]!]?.name ?? 'Typed errors for TypeScript',
    },
  })
  // The plugin draws the pages of the sidebar only, and these are not in it.
  const { themeConfig } = config.site
  const others = [
    {
      items: [
        { text: 'Errors you can see in the type', link: '/' },
        { text: 'Privacy', link: '/privacy' },
        { text: 'Blog', link: '/blog/' },
      ],
    },
  ]
  const sidebar = { ...themeConfig.sidebar, '/': others }
  await generate({ ...config, site: { ...config.site, themeConfig: { ...themeConfig, sidebar } } })
}

/** The site and the package. */
function homeData(url: string, description: string): object[] {
  return [
    { '@type': 'WebSite', 'name': 'result-ts', url, description },
    {
      '@type': 'SoftwareSourceCode',
      'name': 'result-ts',
      url,
      description,
      'codeRepository': 'https://github.com/nandordudas/result-ts',
      'programmingLanguage': 'TypeScript',
      'license': 'https://opensource.org/license/mit',
    },
  ]
}

/** The page and its place in the site. */
function articleData({ pageData, description }: Page, url: string, site: string): object[] {
  const { title: headline, relativePath, lastUpdated } = pageData
  const { post } = pageData.frontmatter as { post?: Post }
  // The index of a section is the section: it would be there twice.
  const section = relativePath.endsWith('/index.md') ? undefined : sections[relativePath.split('/', 1)[0]!]
  const crumbs = [
    { name: 'result-ts', item: `${site}/` },
    ...(section ? [{ name: section.name, item: site + section.link }] : []),
    { name: headline, item: url },
  ]
  return [
    {
      '@type': 'TechArticle',
      headline,
      description,
      url,
      ...(lastUpdated ? { dateModified: new Date(lastUpdated).toISOString() } : {}),
      ...(post ? postData(post) : {}),
    },
    {
      '@type': 'BreadcrumbList',
      'itemListElement': crumbs.map((crumb, i) => ({ '@type': 'ListItem', 'position': i + 1, ...crumb })),
    },
  ]
}

/** What an article of the blog adds. Its own dates replace the one from git. */
function postData({ author, date, updated }: Post): object {
  return {
    '@type': 'BlogPosting',
    'author': { '@type': 'Person', 'name': author },
    'datePublished': date,
    'dateModified': updated,
  }
}

/** Structured data (https://schema.org). `<` is escaped, so a text cannot close the script. */
function jsonLd(...graph: object[]): HeadConfig {
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
  return ['script', { type: 'application/ld+json' }, json.replaceAll('<', String.raw`\u003c`)]
}
