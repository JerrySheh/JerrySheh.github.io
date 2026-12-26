import { defineCollection, defineCollections } from 'vuepress-theme-plume'

/**
 * 【重要说明：为何此处集合未配置 `sidebar: 'auto'`】
 * vuepress-theme-plume@1.0.0-rc.220+ 在 Windows 环境下存在路径归一化 Bug：
 * 若多级目录集合（如 `dir: 'computer-science/java'`）直接在此设置 `sidebar: 'auto'`，
 * 主题内部的 `normalizeLink('/', collection.dir)` 会拼接出 `//computer-science/java/`，
 * 被 Windows `path.normalize` 当作 UNC 网络路径保留双斜杠，最终导致自动侧边栏匹配失败而变空。
 *
 * 因此这里故意省略 `sidebar: 'auto'`，统一在 `plume.config.ts` 的顶层 `sidebar` 中显式指定
 * 单斜杠开头的 `prefix` 来绕过该问题（`sidebarCollapsed` 仍可保留在此处，主题会正常读取）。
 * 若后续主题上游修复了该 Windows UNC 路径问题，可将 `sidebar: 'auto'` 迁回此处。
 */

const javaNote = defineCollection({
  type: 'doc',
  dir: 'computer-science/java',
  title: 'Java',
  linkPrefix: '/java/',
  sidebarCollapsed: false,
})

const netWorkingNote = defineCollection({
  type: 'doc',
  title: '计算机网络',
  dir: 'computer-science/networking',
  linkPrefix: '/networking/',
})

const aiNote = defineCollection({
  type: 'doc',
  title: '人工智能',
  dir: 'computer-science/ai',
  linkPrefix: '/ai/',
})

const computerSystemNote = defineCollection({
  type: 'doc',
  title: '计算机系统',
  dir: 'computer-science/computer-system',
  linkPrefix: '/computer-system/',
})

const dataStructreNote = defineCollection({
  type: 'doc',
  title: '数据结构和算法',
  dir: 'computer-science/data-structure',
  linkPrefix: '/data-structure/',
})

const patternDesignNote = defineCollection({
  type: 'doc',
  title: '设计模式',
  dir: 'computer-science/pattern-design',
  linkPrefix: '/pattern-design/',
})

const dbNote = defineCollection({
  type: 'doc',
  title: '数据库',
  dir: 'computer-science/db',
  linkPrefix: '/db/',
})

const interviewNote = defineCollection({
  type: 'doc',
  title: '面试题',
  dir: 'computer-science/interview',
  linkPrefix: '/interview/',
  sidebarCollapsed: true
})

export const computerScienceNotes = defineCollections(
  [
    javaNote,
    aiNote,
    netWorkingNote,
    computerSystemNote,
    dataStructreNote,
    patternDesignNote,
    dbNote,
    interviewNote
  ]
)
