import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ResolveInput } from 'claude-code'

import { LEXICON, NAMES } from './names'
import { chunks, faceIds, segment, token } from './parse'
import type { Piece } from './parse'


const PANE = 'emochi-picker'
// 人自己打的消息：终端输入框、桌面端（bridge）、SDK 宿主。通知、其他会话、插件发的不画。
const HUMAN = new Set<string>(['composer', 'bridge', 'sdk'])
const PAGE_SIZE = 40
const ALL = Object.keys(NAMES).map(Number)
const PAGES = 1 + Math.ceil(ALL.length / PAGE_SIZE)

const loaded = atom({ plugin: 'hzlt-emochi', key: 'loaded' } as const, 0)
const isSuperPick = atom({ plugin: 'hzlt-emochi', key: 'isSuper' } as const, false)
const page = atom({ plugin: 'hzlt-emochi', key: 'page' } as const, 0)

// 图片只放在模块变量里：重载后重新下载，不进 $.state。
const pngs = new Map<number, string>()
const failed = new Set<number>()
const pending = new Map<number, Promise<void>>()
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

// 和上游同一个图源。桌面端的 Image 只画静态图，所以用 PNG 而不是 GIF。
const url = (id: number) => `https://statics.aflare.top/qface/${id}/png/${id}.png`

function fromBase64(text: string): Uint8Array {
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

function toBase64(bytes: Uint8Array): string {
  let raw = ''
  for (let i = 0; i < bytes.length; i += 0x8000) raw += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(raw)
}

/** 经宿主的 http.stream 取一张图的原始字节。 */
async function streamBytes($: EngineInterface, id: number): Promise<Uint8Array> {
  {
    const feed = $.http.stream(url(id), { timeoutMs: 15_000 }, { as: 'bytes' })
    const parts: Uint8Array[] = []
    for await (const piece of feed) {
      // 每片单独解码再拼字节；base64 字符串直接相加会坏。
      parts.push(piece.base64 !== undefined ? fromBase64(piece.base64) : new TextEncoder().encode(piece.text))
    }
    if (!(await feed.result).ok) throw new Error(`HTTP error: ${id}`)
    const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
    let at = 0
    for (const p of parts) {
      bytes.set(p, at)
      at += p.length
    }
    return bytes
  }
}

/** 取一张图的原始字节：优先 http.stream；宿主没有它（TypeError）时退回 curl。 */
async function fetchBytes($: EngineInterface, id: number): Promise<Uint8Array> {
  try {
    return await streamBytes($, id)
  } catch (err) {
    if (!(err instanceof TypeError)) throw err
  }
  // stdout 是文本，所以让 base64 编码后再传回来。
  const { exitCode, stdout } = await $.process.run(
    ['/bin/sh', '-c', 'curl -sfL --max-time 15 "$0" | base64', url(id)],
    { timeoutMs: 20_000 },
  )
  if (exitCode !== 0) throw new Error(`curl failed: ${id}`)
  return fromBase64(stdout.replace(/\s+/g, ''))
}

async function download($: EngineInterface, id: number): Promise<void> {
  try {
    const bytes = await fetchBytes($, id)
    if (!PNG_MAGIC.every((b, i) => bytes[i] === b)) throw new Error(`not a PNG: ${id}`)
    pngs.set(id, toBase64(bytes))
  } catch (err) {
    failed.add(id)
    $.ui.log(`hzlt-emochi: ${String(err)}`, { to: 'debug' })
  } finally {
    pending.delete(id)
  }
}

/**
 * 在后台下载还没有的表情，全部到齐后让画面重画一次。
 * 画面本身不能写状态，所以只能从别的事件（会话开始、模型输出、按钮）里调用。
 */
function prefetch($: EngineInterface, ids: Iterable<number>): void {
  const fresh = [...new Set(ids)].filter(id => !pngs.has(id) && !failed.has(id) && !pending.has(id))
  if (fresh.length === 0) return
  const all = fresh.map(id => {
    const job = download($, id)
    pending.set(id, job)
    return job
  })
  void Promise.all(all).then(() => update($, loaded, n => n + 1)).catch(() => undefined)
}

const pageIds = (at: number) => (at === 0 ? LEXICON : ALL.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE))

async function draw($: EngineInterface, e: ResolveInput<'AssistantMessage' | 'UserMessage'>, text: string) {
  if (e.surface === 'vscode' || e.surface === 'mobile') return undefined
  const segments = segment(text)
  if (!segments) return undefined
  await read($, loaded)
  const { Box, Text, Markdown, Image } = $.ui.resolve(e)

  const face = (id: number, isBig: boolean, key: string) => {
    const name = NAMES[id] ?? String(id)
    const bytes = pngs.get(id)
    if (!bytes) return <Text key={key}>[{name}]</Text>
    return isBig ? (
      <Image key={key} source={{ png: bytes }} columns={10} rows={5} alt={`[${name}]`} />
    ) : (
      <Image key={key} source={{ png: bytes }} columns={2} rows={1} alt={`[${name}]`} />
    )
  }

  // 一行原文画成一个可折行的横排，保留原来的换行。
  const paragraph = (lines: Piece[][], at: number) => (
    <Box flexDirection="column">
      {lines.map((pieces, l) => (
        <Box flexDirection="row" flexWrap="wrap">
          {pieces.flatMap((p, i) =>
            'id' in p ? [face(p.id, false, `f${at}-${l}-${i}`)] : chunks(p.text).map(c => <Text>{c}</Text>),
          )}
        </Box>
      ))}
    </Box>
  )

  return (
    <Box flexDirection="column" gap={1}>
      {segments.map((s, i) =>
        s.kind === 'markdown' ? (
          <Markdown text={s.text} />
        ) : s.kind === 'super' ? (
          face(s.id, true, `s${i}`)
        ) : (
          paragraph(s.lines, i)
        ),
      )}
    </Box>
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'emochi',
      description: '打开 QQ 表情面板，点一下把 :qq[名称] 插进输入框',
    })
    // 词典里的 39 个最常用，先取下来（每张约 20 KB）。
    prefetch($, LEXICON)
    // 恢复的会话里，旧消息用到的表情也补上。
    const history = await $.session.messages().catch(() => [])
    if (Array.isArray(history)) prefetch($, history.flatMap(m => faceIds(m.text ?? '')))
    return next(e)
  })

  on('command.run', { command: 'emochi' }, async $ => {
    prefetch($, pageIds(await read($, page)))
    await $.ui.open({ id: PANE, title: 'QQ 表情' })
    return { text: '表情面板已打开。' }
  })

  // 每次模型回答完就取它用到的表情，画面随后自动重画。
  on('turn.step', async function* ($, e, next) {
    const result = yield* next(e)
    prefetch($, faceIds(result.answer))
    return result
  })

  on('prompt.submit', async ($, e, next) => {
    prefetch($, faceIds(e.text))
    return next(e)
  })

  // 告诉模型这里能显示表情；具体怎么用由随附的 hzlt-emochi 技能说明。
  on('prompt.compose', async ($, e, next) => {
    const { sections } = await next(e)
    return {
      sections: [
        ...sections,
        {
          id: 'hzlt-emochi:render',
          scope: 'session',
          text:
            '这个会话装了 hzlt!Emochi：回复里的 `:qq[名称]`、`:qq:编号:` 会显示成 QQ 表情，' +
            '独占一行的 `!:qq[名称]` 显示成大号超级表情。在中文闲聊里需要时先读 hzlt-emochi 技能再用。' +
            '代码、提交信息、技术报告和正式文本里不用表情。',
        },
      ],
    }
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.props.isSummary) return next(e)
    return (await draw($, e, e.props.text)) ?? next(e)
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    if (!HUMAN.has(e.props.origin.kind)) return next(e)
    return (await draw($, e, e.props.text)) ?? next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Image } = $.ui.resolve(e)
    await read($, loaded)
    const isSuper = await read($, isSuperPick)
    const at = Math.min(await read($, page), PAGES - 1)
    const ids = pageIds(at)
    const canImage = e.surface === 'terminal' || e.surface === 'desktop'

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" gap={1}>
          <Text dimColor>{at === 0 ? '常用（词典 39 个）' : `全部 ${at}/${PAGES - 1}`}</Text>
          <Box flexGrow={1} />
          <Button key="prev" onPress={() => update($, page, p => (p + PAGES - 1) % PAGES).then(() => prefetch($, pageIds((at + PAGES - 1) % PAGES)))}>上一页</Button>
          <Button key="next" onPress={() => update($, page, p => (p + 1) % PAGES).then(() => prefetch($, pageIds((at + 1) % PAGES)))}>下一页</Button>
          <Button key="super" onPress={() => update($, isSuperPick, v => !v)}>
            {isSuper ? '超级表情：开' : '超级表情：关'}
          </Button>
        </Box>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {ids.map(id => {
            const name = NAMES[id] ?? String(id)
            const bytes = canImage ? pngs.get(id) : undefined
            const insert = () => $.prompt.fill({ text: token(id, isSuper), mode: 'insert' })
            return bytes ? (
              <Box flexDirection="column" alignItems="center">
                <Image source={{ png: bytes }} columns={6} rows={3} alt={name} />
                <Button key={`face-${id}`} plain onPress={insert}>{name}</Button>
              </Box>
            ) : (
              <Button key={`face-${id}`} onPress={insert}>{name}</Button>
            )
          })}
        </Box>
      </Box>
    )
  })
}
