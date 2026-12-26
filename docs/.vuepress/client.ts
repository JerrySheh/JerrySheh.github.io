import { nextTick, onMounted, watch } from 'vue'
import { defineClientConfig, onContentUpdated, usePageData, usePageFrontmatter } from 'vuepress/client'
import { useHeaders, usePostsPageData } from 'vuepress-theme-plume/client'
// import RepoCard from 'vuepress-theme-plume/features/RepoCard.vue'
// import CustomComponent from './theme/components/Custom.vue'

// import './theme/styles/custom.css'

let busuanziModule: { fetch?: () => void } | null = null
let timer: ReturnType<typeof setTimeout> | null = null

function scheduleBusuanziFetch() {
  if (typeof window === 'undefined') return
  if (timer) clearTimeout(timer)
  timer = setTimeout(async () => {
    if (!busuanziModule) {
      // 首次动态加载时，busuanzi.pure.js 内部顶层会自动执行一次 fetch()
      const mod = await import('busuanzi.pure.js')
      busuanziModule = (mod.default ?? mod) as { fetch?: () => void }
      return
    }
    busuanziModule.fetch?.()
  }, 100)
}

export default defineClientConfig({
  enhance({ router }) {
    // app.component('RepoCard', RepoCard)
    // app.component('CustomComponent', CustomComponent)
    if (typeof window === 'undefined') return

    router.afterEach((to, from) => {
      if (to.path !== from.path) {
        scheduleBusuanziFetch()
      }
    })
  },
  setup() {
    onMounted(() => {
      nextTick(() => {
        scheduleBusuanziFetch()
      })
    })

    /**
     * 【Workaround：修复移动端从文章页返回首页时顶部残留上一页【此页内容】的问题】
     * vuepress-theme-plume@1.0.0-rc.221 中，全局 `headers` 仅在 `<Content />` 的
     * `onContentUpdated` 回调中更新，且未区分 `reason === 'beforeUnmount'`。
     * 从文章页切回首页（`VPHome` / `VPPosts`）时，会发生如下时序竞态：
     * 1. 普通 `watch`（默认 `flush: 'pre'`）先执行，清空了 `headers.value`；
     * 2. 紧接着旧文章的 `<Content />` 卸载触发 `onVnodeBeforeUnmount`（此时旧 `.vp-doc` DOM 仍在），
     *    主题的 `setupHeaders()` 再次读取旧 DOM 并把上一页标题重新写回 `headers.value`；
     * 3. 首页 `VPHome` 不渲染 `<Content />`，不会触发 `mounted`，且内嵌 `VPPosts` 调用
     *    `forceUpdateCollection(true)` 使 `isPosts=true`、`isPostsLayout=false`，导致 `VPLocalNav` 残留显示。
     *
     * 规避方式：
     * 1. 注册 `onContentUpdated`，在 `reason === 'beforeUnmount'` 时（紧随主题回调之后）立刻清空 `headers`；
     * 2. 使用 `flush: 'post'` 的 `watch`，确保在 DOM 完成卸载/切换后再兜底清空非正文页的 `headers`。
     */
    if (typeof window !== 'undefined') {
      const page = usePageData()
      const frontmatter = usePageFrontmatter()
      const headers = useHeaders()
      const { isPostsLayout } = usePostsPageData()

      onContentUpdated((reason) => {
        if (reason === 'beforeUnmount') {
          headers.value = []
        }
      })

      watch(
        [
          () => page.value.path,
          () => frontmatter.value.pageLayout,
          () => frontmatter.value.home,
          () => frontmatter.value.layout,
          isPostsLayout,
        ],
        () => {
          const isNonDocPage =
            frontmatter.value.pageLayout === 'home' ||
            Boolean(frontmatter.value.home) ||
            frontmatter.value.pageLayout === 'posts' ||
            frontmatter.value.layout === 'NotFound' ||
            isPostsLayout.value

          if (isNonDocPage) {
            headers.value = []
          }
        },
        { immediate: true, flush: 'post' },
      )
    }
  },
})
