import { visit } from 'unist-util-visit'
import type { Root as MdastRoot, HTML as HTMLContent } from 'mdast'
import { render as renderPele } from 'pele'

/**
 * 在构建期用 Pele（Obsidian 的 Mermaid 渲染器，https://github.com/obsidianmd/pele）
 * 把 ```mermaid 代码块直接渲染成内联 SVG。
 *
 * - 浏览器端不再加载 mermaid.js（少 ~270KB JS + 一个 CDN 请求）
 * - Obsidian 1.15+ 也用 Pele 渲染 Mermaid，两边观感一致
 * - 颜色全部走 CSS 变量（--pele-*，见 src/styles/pele.css），明暗主题无需重渲染
 */

interface Options {
  /** @deprecated 保留兼容；现在直接输出 SVG，不再有加载态 */
  includeLoading?: boolean
}

function createPeleDiagram(contents: string): HTMLContent {
  const result = renderPele(contents)
  return {
    type: 'html',
    value: `<div class="pele-diagram">\n${result.svg}\n</div>`,
  }
}

function visitCodeBlock(ast: MdastRoot) {
  return visit(ast, 'code', (node, index, parent) => {
    const { lang, value } = node
    if (lang !== 'mermaid') return
    if (!parent || index === null || index === undefined) return

    try {
      parent.children.splice(Number(index), 1, createPeleDiagram(value))
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      throw new Error(`remarkMermaid: failed to render mermaid block with Pele: ${reason}\n${value}`)
    }
    return index
  })
}

/** @type {import('unified').Plugin<[Options?] | void[], MdastRoot>} */
export function remarkMermaid(_options: Options = {}) {
  return function transformer(ast: MdastRoot, vFile: any, next: any) {
    visitCodeBlock(ast)
    if (typeof next === 'function') return next(null, ast, vFile)
    return ast
  }
}
