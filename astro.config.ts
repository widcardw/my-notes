import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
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
  integrations: [
    // astroCodeSnippets(),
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
      social: {
        github: 'https://github.com/widcardw/my-notes'
      },
      sidebar: [
        {
          label: '业余学习',
          autogenerate: { directory: 'afterclass' },
          collapsed: true,
        },
        {
          label: '本科笔记',
          autogenerate: { directory: 'undergraduate' },
          collapsed: true,
        },
        {
          label: '研究生笔记',
          autogenerate: { directory: 'postgraduate' },
          collapsed: true,
        },
        {
          label: '实用工具',
          autogenerate: { directory: 'utils' },
          collapsed: true,
        },
        {
          label: '娱乐',
          autogenerate: { directory: 'play' },
          collapsed: true,
        }
      ],
      lastUpdated: true,
      editLink: { baseUrl: 'https://github.com/widcardw/my-notes/tree/main/' },
    }),
  ],
  markdown: {
    remarkPlugins: [
      (remarkMark as any),
      [remarkCallouts, { foldIcon: false, leadingIcon: false }],
      remarkAsciimath,
      remarkMath,
      remarkWavedrom,
      // remarkWikiLink,
    ],
    rehypePlugins: [(rehypeAsciimath as any)]
  }
});
