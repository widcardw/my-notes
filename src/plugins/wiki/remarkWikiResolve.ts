import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { visit } from 'unist-util-visit'
import GithubSlugger, { slug as githubSlug } from 'github-slugger'

/**
 * 把 Obsidian 的 `[[相对链接]]` 解析成 Starlight 路由对应的 <a>。
 *
 * 上一版把 remarkWikiLink 注释掉了，wikilink 在 Astro 里是纯文本。
 * 现在按笔记 vault 的相对路径解析：
 *   - target 相对当前 md 文件（支持 `../` 跳到别的目录，也支持 `#anchor` 同页）
 *   - 文件 → Starlight 路由：Astro 的 glob loader 用 github-slugger 把每个路径段
 *     slug 化（`Intel8086` → `intel8086`、`c2-IA32-8086` → `c2-ia32-8086`），
 *     这里用同一个 slugger 复刻
 *   - anchor：先在目标文件里找 heading，把 Obsidian 的标题文本换成 Astro 的
 *     heading id（github-slugger 生成）。`#^block-id` 也能映射到它上方的标题
 *   - alias 原样作为显示文本
 *
 * 找不到目标的 wikilink 保持原样并 console.warn，方便发现。
 */

interface HeadingInfo {
  text: string
  slug: string
}

interface PageInfo {
  headings: HeadingInfo[]
  blocks: Map<string, string>
}

const WIKI_EXT = new Set(['.md', '.mdx'])

function toFsPath(p: unknown): string | null {
  if (!p) return null
  if (p instanceof URL) return fileURLToPath(p)
  const s = String(p)
  return s.startsWith('file://') ? fileURLToPath(s) : s
}

/** 去掉 fenced code 和行内 code，避免把代码里的 # 注释当标题 */
function stripCode(s: string): string {
  return s
    .replace(/^( {0,3})(```+|~~~+)[^\n]*\n[\s\S]*?^\1?\2[^\n]*$/gm, (m) =>
      m.replace(/[^\n]/g, ' '),
    )
    .replace(/`[^`\n]*`/g, (m) => m.replace(/[^\n]/g, ' '))
}

/** 把标题里的行内 markdown 尽量还原为纯文本（github-slugger 输入的是渲染后的文字） */
function headingText(raw: string): string {
  return raw
    .trim()
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, t, a) => a || t)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|~~|\*/g, '')
    .trim()
}

function scanPage(file: string): PageInfo {
  const headings: HeadingInfo[] = []
  const blocks = new Map<string, string>()
  const slugger = new GithubSlugger()
  const src = stripCode(fs.readFileSync(file, 'utf8'))
  let lastSlug = ''
  for (const line of src.split('\n')) {
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
    if (h) {
      const text = headingText(h[2])
      const slug = slugger.slug(text)
      headings.push({ text, slug })
      lastSlug = slug
      continue
    }
    // Obsidian 块引用：`^block-id`（通常独占一行，也兼容句尾）
    const b = /(?:^|\s)\^([A-Za-z0-9_-]+)\s*$/.exec(line)
    if (b && lastSlug) blocks.set(b[1], lastSlug)
  }
  return { headings, blocks }
}

interface WikiResolveOptions {
  /** 内容根目录，默认 src/content/docs */
  base?: string
}

export function remarkWikiResolve(opts: WikiResolveOptions = {}) {
  const base = opts.base ?? path.resolve(process.cwd(), 'src/content/docs')
  let cache: Map<string, PageInfo> | null = null
  let pageInfo: (f: string) => PageInfo

  const init = () => {
    cache = new Map()
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name.startsWith('.')) continue
        const full = path.join(dir, e.name)
        if (e.isDirectory()) walk(full)
        else if (e.name.endsWith('.md') || e.name.endsWith('.mdx')) cache!.set(full, scanPage(full))
      }
    }
    walk(base)
  }
  pageInfo = (f: string) => {
    if (!cache) init()
    let info = cache!.get(f)
    if (!info) {
      try {
        info = scanPage(f)
        cache!.set(f, info)
      } catch {
        info = { headings: [], blocks: new Map() }
      }
    }
    return info
  }

  const routeOf = (file: string) => {
    const rel = path.relative(base, file).split(path.sep).join('/')
    let s = rel.replace(/\.mdx?$/, '')
    s = s.split('/').map((seg) => githubSlug(seg)).join('/')
    s = s.replace(/\/index$/, '')
    return s ? `/${s}/` : '/'
  }

  const findFile = (page: string, mdDir: string): string | null => {
    const cands: string[] = []
    if (path.isAbsolute(page)) cands.push(page)
    else {
      // 首选「相对当前 md 文件」；旧的 vault-root 路径也保留兜底
      cands.push(path.resolve(mdDir, page), path.resolve(base, page.replace(/^\//, '')))
    }
    for (const c of cands) {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
      for (const ext of WIKI_EXT) if (fs.existsSync(c + ext)) return c + ext
    }
    return null
  }

  const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

  const resolveAnchor = (info: PageInfo, anchor: string): string | null => {
    if (!anchor) return null
    if (anchor.startsWith('^')) return info.blocks.get(anchor.slice(1)) ?? null

    const want = githubSlug(anchor.replace(/^#\s*/, '').trim())
    let hit = info.headings.find((h) => h.slug === want || h.slug === anchor)
    if (!hit) hit = info.headings.find((h) => h.text === anchor.trim())
    if (!hit) {
      const n = normalize(anchor.replace(/^#\s*/, ''))
      const cands = info.headings.filter((h) => normalize(h.text) === n)
      if (cands.length === 1) hit = cands[0]
    }
    return hit ? hit.slug : null
  }

  return (tree: unknown, file: { path?: unknown }) => {
    const mdPath = toFsPath(file?.path)
    if (!mdPath) return
    const mdDir = path.dirname(mdPath)
    let warned = false

    visit(tree as never, 'wikiLink', (node: any, i: number | undefined, parent: any) => {
      if (!parent?.children || typeof i !== 'number') return
      // embed（![[...]]）目前不在 Starlight 里使用；保持原样
      if (node.data?.isEmbed) return

      const rawTarget: string = node.data?.target ?? ''
      const alias: string = node.data?.alias ?? ''
      if (!rawTarget) return

      const hashAt = rawTarget.indexOf('#')
      const page = hashAt < 0 ? rawTarget : rawTarget.slice(0, hashAt)
      const anchor = hashAt < 0 ? '' : rawTarget.slice(hashAt + 1).trim()

      const targetFile = page ? findFile(page, mdDir) : mdPath
      if (!targetFile) {
        if (!warned) {
          warned = true
          console.warn(`[remarkWikiResolve] unresolved wikilink in ${mdPath}: [[${rawTarget}]]`)
        }
        return
      }

      const info = pageInfo(targetFile)
      let slug = anchor ? resolveAnchor(info, anchor) : null
      if (anchor && slug == null) {
        console.warn(
          `[remarkWikiResolve] no heading/block "${anchor}" in ${path.relative(base, targetFile)} (from ${path.relative(base, mdPath)})`,
        )
        slug = null
      }

      let href = routeOf(targetFile)
      if (slug) href += '#' + slug

      // 没有 alias：Obsidian 会显示目标标题（锚点时）或文件名
      const fallback = anchor
        ? anchor.replace(/^\^\s*/, '').replace(/^#\s*/, '')
        : path.basename(page || targetFile).replace(/\.mdx?$/, '')
      const display = alias || fallback || rawTarget

      parent.children[i] = {
        type: 'link',
        url: href,
        children: [{ type: 'text', value: display }],
        position: node.position,
      }
      return i
    })
  }
}

export default remarkWikiResolve
