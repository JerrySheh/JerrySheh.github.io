import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { App, Page, Plugin } from 'vuepress/core'

export interface SyncBlogOptions {
  /** 博客时间线在 postsData 中的 key，默认 '/blog/' */
  blogKey?: string
  /** 始终排除的目录前缀（相对于 docs/），默认 ['blog/', '.vuepress/', 'public/'] */
  excludeDirs?: string[]
  /** 无需逐篇写 blog: true、默认全部同步进博客的目录前缀（单篇仍可用 blog: false 排除） */
  includeDirs?: string[]
  /** 本地 dev 模式下是否也隐藏 draft: true 的笔记（生产构建始终隐藏），默认 false */
  hideDraftInDev?: boolean
}

interface CategoryItem {
  id: string
  sort: number
  name: string
}

interface PostItem {
  path: string
  title: string
  categoryList?: CategoryItem[]
  tags?: string[] | string
  sticky?: boolean | number
  createTime: string
  lang: string
  excerpt: string
  cover?: string
  coverStyle?: Record<string, unknown>
  readingTime?: {
    minutes: number
    words: number
  }
  encrypt?: boolean
  draft?: boolean
}

const HEADING_RE = /<h(\d)[^>]*>.*?<\/h\1>/gi
const EXCERPT_SPLIT = '<!-- more -->'

function normalizePrefix(dir: string): string {
  const cleaned = dir.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
  return cleaned ? `${cleaned}/` : ''
}

function isTruthyFlag(val: unknown): boolean {
  if (val === true) return true
  if (typeof val === 'string') {
    return ['true', 'yes', 'on'].includes(val.trim().toLowerCase())
  }
  return false
}

function isFalsyFlag(val: unknown): boolean {
  if (val === false) return true
  if (typeof val === 'string') {
    return ['false', 'no', 'off'].includes(val.trim().toLowerCase())
  }
  return false
}

function formatPostDate(raw: unknown): string {
  const date = raw instanceof Date ? raw : new Date(String(raw))
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${validDate.getFullYear()}/${pad(validDate.getMonth() + 1)}/${pad(validDate.getDate())} ${pad(validDate.getHours())}:${pad(validDate.getMinutes())}:${pad(validDate.getSeconds())}`
}

function resolveCreateTime(page: Page): string {
  const fm = page.frontmatter
  if (fm.createTime) return formatPostDate(fm.createTime)
  if (fm.date && fm.date !== '0000-00-00') return formatPostDate(fm.date)
  if (page.date && page.date !== '0000-00-00') return formatPostDate(page.date)
  if (page.filePath && fs.existsSync(page.filePath)) {
    return formatPostDate(fs.statSync(page.filePath).birthtime)
  }
  return formatPostDate(new Date())
}

function resolveExcerpt(page: Page): string {
  const fm = page.frontmatter
  if (typeof fm.blogExcerpt === 'string') return fm.blogExcerpt
  if (fm.excerpt === false) return ''
  if (typeof fm.excerpt === 'string') return fm.excerpt
  if (page.contentRendered.includes(EXCERPT_SPLIT)) {
    return page.contentRendered.split(EXCERPT_SPLIT)[0].replace(HEADING_RE, '')
  }
  return ''
}

function shouldSyncPage(
  page: Page,
  isBuild: boolean,
  options: Required<SyncBlogOptions>,
): boolean {
  if (!page.filePathRelative || !page.filePath) return false

  const relPath = page.filePathRelative.replace(/\\/g, '/')
  if (/(?:^|\/)readme\.md$/i.test(relPath)) return false
  if (options.excludeDirs.some(dir => relPath.startsWith(dir))) return false

  const fm = page.frontmatter
  if (fm.home || fm.pageLayout === 'home' || fm.pageLayout === 'friends' || fm.article === false) {
    return false
  }

  // 生产构建始终跳过草稿；开发模式按配置决定
  if (fm.draft === true && (isBuild || options.hideDraftInDev)) {
    return false
  }

  // 显式关闭同步时直接跳过
  if (isFalsyFlag(fm.blog) || isFalsyFlag(fm.isBlog)) {
    return false
  }

  if (isTruthyFlag(fm.blog) || isTruthyFlag(fm.isBlog)) {
    return true
  }

  return options.includeDirs.some(dir => relPath.startsWith(dir))
}

function genPostsDataFile(app: App, postsData: Record<string, PostItem[]>): string {
  let code = `export const postsData = ${JSON.stringify(postsData)}`
  if (app.env.isDev) {
    code += `

if (import.meta.webpackHot) {
  import.meta.webpackHot.accept()
  if (__VUE_HMR_RUNTIME__.updatePostsData) {
    __VUE_HMR_RUNTIME__.updatePostsData(postsData)
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(({ postsData }) => {
    __VUE_HMR_RUNTIME__.updatePostsData(postsData)
  })
}
`
  }
  return code
}

async function injectSyncedNotesToPostsData(
  app: App,
  options: Required<SyncBlogOptions>,
): Promise<void> {
  const postsDataFile = app.dir.temp('internal/postsData.js')
  if (!fs.existsSync(postsDataFile)) return

  const raw = await fs.promises.readFile(postsDataFile, 'utf-8')
  const match = raw.match(/^export const postsData = (.+)$/m)
  if (!match) return

  const postsData = JSON.parse(match[1]) as Record<string, PostItem[]>
  const existingPosts = postsData[options.blogKey] ?? []

  // 复用原生博客文章已生成的年份分类，保持 id 与 sort 一致
  const yearCategories = new Map<string, CategoryItem>()
  for (const post of existingPosts) {
    for (const cate of post.categoryList ?? []) {
      if (!yearCategories.has(cate.name)) {
        yearCategories.set(cate.name, cate)
      }
    }
  }

  const existingPaths = new Set(existingPosts.map(item => item.path))
  const isBuild = app.env.isBuild
  const syncedPosts: PostItem[] = []

  for (const page of app.pages) {
    if (!shouldSyncPage(page, isBuild, options)) continue
    if (existingPaths.has(page.path)) continue

    const fm = page.frontmatter
    const createTime = resolveCreateTime(page)
    const year = createTime.slice(0, 4)

    let yearCate = yearCategories.get(year)
    if (!yearCate) {
      yearCate = {
        id: crypto.createHash('md5').update(year).digest('hex').slice(0, 6),
        sort: Number(year) || 10000,
        name: year,
      }
      yearCategories.set(year, yearCate)
    }

    const title = String(
      fm.blogTitle || fm.title || page.title || path.basename(page.filePath!, '.md'),
    )
    const cover = (fm.blogCover || fm.cover) as string | undefined

    const item: PostItem = {
      path: page.path,
      title,
      categoryList: [yearCate],
      tags: fm.tags as string[] | string | undefined,
      sticky: fm.sticky as boolean | number | undefined,
      createTime,
      lang: page.lang,
      excerpt: resolveExcerpt(page),
      cover,
      coverStyle: fm.coverStyle as Record<string, unknown> | undefined,
      readingTime: page.data.readingTime as PostItem['readingTime'],
    }

    if (fm.draft === true && !isBuild) {
      item.draft = true
    }

    syncedPosts.push(item)
  }

  const merged = [...existingPosts, ...syncedPosts].sort((prev, next) => {
    return new Date(next.createTime).getTime() - new Date(prev.createTime).getTime()
  })

  postsData[options.blogKey] = merged
  await app.writeTemp('internal/postsData.js', genPostsDataFile(app, postsData))
}

/**
 * 将标记了 `blog: true` / `isBlog: true`（或位于 includeDirs 中）的非博客笔记，
 * 直接在编译期注入 Plume 的 `internal/postsData.js`，使其出现在博客时间线中并直连原笔记路径，
 * 避免生成物理 Stub 文件导致的字数失真、草稿泄露与重复页面问题。
 */
export function syncNotesToBlogPlugin(userOptions: SyncBlogOptions = {}): Plugin {
  const options: Required<SyncBlogOptions> = {
    blogKey: userOptions.blogKey ?? '/blog/',
    excludeDirs: (userOptions.excludeDirs ?? ['blog', '.vuepress', 'public']).map(normalizePrefix),
    includeDirs: (userOptions.includeDirs ?? []).map(normalizePrefix).filter(Boolean),
    hideDraftInDev: userOptions.hideDraftInDev ?? false,
  }

  return {
    name: 'jerry-sync-notes-to-blog',
    onPrepared: async (app) => {
      await injectSyncedNotesToPostsData(app, options)
    },
    onPageUpdated: async (app) => {
      await injectSyncedNotesToPostsData(app, options)
    },
  }
}
