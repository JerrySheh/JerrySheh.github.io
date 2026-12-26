import { defineThemeConfig } from 'vuepress-theme-plume'
import { navbar } from './navbar'
import { computerScienceNotes } from './collections'

/**
 * @see https://theme-plume.vuejs.press/config/basic/
 */
export default defineThemeConfig({
  logo: '/images/blog/ava.png',

  appearance: true,

  profile: {
    avatar: '/images/blog/ava.png',
    name: 'Jerry',
    description: '车顶上绑着飞机发动机',
    // circle: true,
    location: 'Shenzhen',
    // organization: '',
  },

  navbar,

  /**
   * 【Workaround：修复 Windows 下多级目录集合自动侧边栏消失问题】
   * vuepress-theme-plume@1.0.0-rc.220+ 在处理带 `sidebar: 'auto'` 的 doc 集合时，
   * 会调用 `normalizeLink('/', removeLeadingSlash(collection.dir))` 并内部执行 `path.normalize('//a/b/')`。
   * 对于 `computer-science/java` 等两级及以上目录，Windows 下 `path.normalize` 会将 `//computer-science/java/`
   * 误判为 UNC 网络路径（`\\computer-science\java\`）并保留双斜杠前缀，导致后续 `getAutoDirSidebar`
   * 只剥离一个 `/` 后得到 `/computer-science/java/`，无法匹配不带前导 `/` 的 `filePathRelative`，最终侧边栏为空。
   *
   * 规避方式：在顶层 `sidebar` 显式配置以单斜杠 `/` 开头的 `prefix`，主题会原样保留该值并跳过 `normalizeLink`；
   * 同时必须移除 `collections.ts` 中对应集合的 `sidebar: 'auto'`，避免被集合配置覆盖。
   * 注：`sidebarCollapsed` 仍保留在 `collections.ts` 中，主题仍会通过 `findCollection` 正确读取。
   */
  sidebar: Object.fromEntries(
    computerScienceNotes.map((c) => [
      c.linkPrefix ?? `/${c.dir.replace(/^\/+|\/+$/g, '')}/`,
      {
        items: 'auto' as const,
        prefix: `/${c.dir.replace(/^\/+|\/+$/g, '')}/`,
      },
    ]),
  ),

  social: [
    { icon: 'github', link: 'https://github.com/jerrySheh' },

    { icon: { svg: `
<svg width="800px" height="800px" viewBox="0 -3.5 32 32" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:sketch="http://www.bohemiancoding.com/sketch/ns">
    </defs>
    <g id="Page-1" stroke="none" stroke-width="1" fill="none" fill-rule="evenodd" sketch:type="MSPage">
        <g id="Icon-Set-Filled" sketch:type="MSLayerGroup" transform="translate(-414.000000, -261.000000)" fill="#000000">
            <path d="M430,275.916 L426.684,273.167 L415.115,285.01 L444.591,285.01 L433.235,273.147 L430,275.916 L430,275.916 Z M434.89,271.89 L445.892,283.329 C445.955,283.107 446,282.877 446,282.634 L446,262.862 L434.89,271.89 L434.89,271.89 Z M414,262.816 L414,282.634 C414,282.877 414.045,283.107 414.108,283.329 L425.147,271.927 L414,262.816 L414,262.816 Z M445,261 L415,261 L430,273.019 L445,261 L445,261 Z" id="mail" sketch:type="MSShapeGroup">
</path>
        </g>
    </g>
</svg>
      `, name: 'mail' },
      link: 'mailto:jerrysheh@gmail.com' 
    },
  ],

})
