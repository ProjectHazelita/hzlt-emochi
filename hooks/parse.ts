import { NAMES } from './names'

// 和上游 userscript 同一个写法：:qq[名称]、:qq:编号:，前面加 ! 是超级表情。
const TOKEN = /(!?):qq(?:\[([^[\]\r\n]+)\]|:([0-9]+):)/g

const BY_NAME = new Map<string, number>()
// 同名时上游取较大的编号（数字键按升序遍历，后写的覆盖），太赞了例外。
for (const [id, name] of Object.entries(NAMES)) BY_NAME.set(name, Number(id))
BY_NAME.set('太赞了', 389)

export type Piece = { text: string } | { id: number; isSuper: boolean }

export type Segment =
  | { kind: 'markdown'; text: string }
  | { kind: 'super'; id: number }
  | { kind: 'paragraph'; lines: Piece[][] }

/** 名称或编号对应的表情编号；不认识的返回 undefined，原文照留。 */
export function faceId(name: string | undefined, num: string | undefined): number | undefined {
  if (num !== undefined) return Object.hasOwn(NAMES, num) ? Number(num) : undefined
  // 模型有时把强调符号写进了方括号里。
  return BY_NAME.get((name ?? '').replace(/^\*\*(.+)\*\*$/, '$1'))
}

/** 不含代码的一段文字拆成文字和表情。 */
function pieces(text: string): Piece[] {
  const out: Piece[] = []
  let last = 0
  for (const m of text.matchAll(TOKEN)) {
    const id = faceId(m[2], m[3])
    if (id === undefined) continue
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    out.push({ id, isSuper: m[1] === '!' })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}

const hasFace = (text: string) => pieces(text).some(p => 'id' in p)

/** 文字里出现的所有有效表情编号，用来提前下载。 */
export function faceIds(text: string): number[] {
  return pieces(text).flatMap(p => ('id' in p ? [p.id] : []))
}

/** 行内代码以外的表情换成可读的 [名称]，用于列表、表格等保留 Markdown 的块。 */
function readable(text: string): string {
  return text
    .split(/(`+[^`]*`+)/)
    .map((part, i) =>
      i % 2 ? part : pieces(part).map(p => ('id' in p ? `[${NAMES[p.id]}]` : p.text)).join(''),
    )
    .join('')
}

// 列表、标题、引用、表格、缩进代码、分隔线：这些块整体交给 Markdown。
const STRUCTURED = /^(\s*([-*+]\s|\d+[.)]\s|#|>|\|)|\s{4}|\s*([-*_])\s*\3\s*\3)/m

/** 一条回复拆成按顺序画的块；没有表情时返回 undefined，交给原生渲染。 */
export function segment(text: string): Segment[] | undefined {
  if (!text.includes(':qq')) return undefined
  const lines = text.split('\n')
  const blocks: { text: string; isCode: boolean }[] = []
  let current: string[] = []
  let fence: string | undefined
  const flush = (isCode = false) => {
    if (current.length) blocks.push({ text: current.join('\n'), isCode })
    current = []
  }
  for (const line of lines) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (fence) {
      current.push(line)
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) {
        flush(true)
        fence = undefined
      }
    } else if (mark) {
      flush()
      fence = mark
      current.push(line)
    } else if (line.trim() === '') {
      flush()
    } else if (/^\s*!:qq(\[[^[\]\r\n]+\]|:[0-9]+:)\s*$/.test(line) && hasFace(line)) {
      // 独占一行的超级表情自成一块，即使上下没有空行。
      flush()
      current.push(line)
      flush()
    } else {
      current.push(line)
    }
  }
  flush(fence !== undefined)

  const out: Segment[] = []
  let isChanged = false
  const pushMarkdown = (md: string) => {
    const prev = out.at(-1)
    if (prev?.kind === 'markdown') out[out.length - 1] = { kind: 'markdown', text: `${prev.text}\n\n${md}` }
    else out.push({ kind: 'markdown', text: md })
  }
  for (const block of blocks) {
    if (block.isCode || !block.text.includes(':qq')) {
      pushMarkdown(block.text)
      continue
    }
    const only = pieces(block.text.trim())
    if (only.length === 1 && 'id' in only[0]! && only[0].isSuper) {
      out.push({ kind: 'super', id: only[0].id })
    } else if (STRUCTURED.test(block.text) || /`|\]\(|https?:\/\/|<[a-z]/i.test(block.text)) {
      // 列表、表格、代码、链接等交给 Markdown，表情换成可读的 [名称]。
      const md = readable(block.text)
      if (md !== block.text) isChanged = true
      pushMarkdown(md)
    } else {
      const lines = block.text.split('\n').map(line => pieces(line.trim()))
      if (lines.some(ps => ps.some(p => 'id' in p))) out.push({ kind: 'paragraph', lines })
      else pushMarkdown(block.text)
    }
  }
  return isChanged || out.some(s => s.kind !== 'markdown') ? out : undefined
}

/** 段落文字拆成可以折行的小块：每个汉字一块，英文按词。顺带去掉成对的 ** 和 __。 */
export function chunks(text: string): string[] {
  const plain = text.replace(/(\*\*|__)(.+?)\1/g, '$2')
  return plain.match(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]+\s*|\s+/g) ?? []
}

/** 选表情时插入的写法：名称能唯一对上就用名称，否则用编号。 */
export function token(id: number, isSuper: boolean): string {
  const name = NAMES[id]
  const body = name !== undefined && BY_NAME.get(name) === id ? `:qq[${name}]` : `:qq:${id}:`
  return (isSuper ? '!' : '') + body
}
