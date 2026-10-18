import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { unified } from '@astrojs/markdown-remark';
import { remarkMark } from 'remark-mark-highlight';
import { remarkCallouts } from '@widcardw/remark-callouts';
import remarkMath from 'remark-math';
import rehypeAsciimath from '@widcardw/rehype-asciimath'
// import remarkWikiLink from '@portaljs/remark-wiki-link'
import mermaid from 'astro-mermaid'

import { remarkWavedrom } from './src/plugins/wavedrom/remark';
import { remarkAsciimath } from './src/plugins/asciimath/am-codeblock';

// https://astro.build/config
export default defineConfig({
  site: 'https://notes.widcard.win/',
  // v7 默认改为 'jsx'，会吃掉内联元素间的空白，显式保持旧行为
  compressHTML: true,
  integrations: [
    // astro-mermaid 2.x 会自动把 remark/rehype 插件合并进下面的 unified processor
    mermaid(),
    starlight({
      title: 'Notes',
      customCss: [
        './src/styles/global.css',
      ],
      head: [
        {
          tag: 'script',
          attrs: {
            async: true,
            src: 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7548375161330626',
            crossorigin: 'anonymous',
          },
        },
      ],
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/widcardw/my-notes',
        },
      ],
      sidebar: [
        {
          label: '业余学习',
          items: [{ autogenerate: { directory: 'afterclass' } }],
          collapsed: true,
        },
        {
          label: '本科笔记',
          items: [{ autogenerate: { directory: 'undergraduate' } }],
          collapsed: true,
        },
        {
          label: '研究生笔记',
          items: [{ autogenerate: { directory: 'postgraduate' } }],
          collapsed: true,
        },
        {
          label: '实用工具',
          items: [{ autogenerate: { directory: 'utils' } }],
          collapsed: true,
        },
        {
          label: '娱乐',
          items: [{ autogenerate: { directory: 'play' } }],
          collapsed: true,
        }
      ],
      lastUpdated: true,
      editLink: { baseUrl: 'https://github.com/widcardw/my-notes/tree/main/' },
    }),
  ],
  markdown: {
    // Astro 7 默认处理器换成 Sätteri，本项目依赖 remark/rehype 生态，显式切回 unified
    processor: unified({
      remarkPlugins: [
        (remarkMark as any),
        [remarkCallouts, { foldIcon: false, leadingIcon: false }],
        remarkAsciimath,
        remarkMath,
        remarkWavedrom,
        // remarkWikiLink,
      ],
      rehypePlugins: [(rehypeAsciimath as any)],
    }),
  }
});
