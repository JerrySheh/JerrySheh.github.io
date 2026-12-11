import { nextTick, onMounted } from 'vue'
import { defineClientConfig } from 'vuepress/client'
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
  },
})
