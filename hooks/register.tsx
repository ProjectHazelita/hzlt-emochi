import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ResolveInput } from 'claude-code'

import { apngWidth, decodeApng, indexedStrip, strip, thin } from './apng'
import { LEXICON, NAMES } from './names'
import { chunks, faceIds, segment, token } from './parse'
import type { Piece } from './parse'


const PANE = 'emochi-picker'
// 人自己打的消息：终端输入框、桌面端（bridge）、SDK 宿主。通知、其他会话、插件发的不管。
const HUMAN = new Set<string>(['composer', 'bridge', 'sdk'])
// 仿气泡的底色：插件读不到桌面端气泡的主题色，也不知道是深色还是浅色模式。
// 从截图取色，官方气泡在深色背景 25 上是 37、浅色背景 255 上是 243，
// 两种都正好是同一个半透明灰叠在背景上：0.104 × 140 + 0.896 × 背景。文字颜色照常跟随主题。
const BUBBLE = 'rgba(140, 140, 140, 0.104)'

const PAGE_SIZE = 40
const ALL = Object.keys(NAMES).map(Number)
const PAGES = 1 + Math.ceil(ALL.length / PAGE_SIZE)

const tick = atom({ plugin: 'hzlt-emochi', key: 'tick' } as const, 0)
const loaded = atom({ plugin: 'hzlt-emochi', key: 'loaded' } as const, 0)
const isSuperPick = atom({ plugin: 'hzlt-emochi', key: 'isSuper' } as const, false)
const page = atom({ plugin: 'hzlt-emochi', key: 'page' } as const, 0)
const isBubble = atom({ plugin: 'hzlt-emochi', key: 'isBubble' } as const, false)
// 带图片或文档的用户消息的编号。画面拿不到附件信息，所以在消息存进会话时按编号记下。
const mediaRows = atom({ plugin: 'hzlt-emochi', key: 'mediaRows' } as const, [] as string[])
// 已发送、还没存进会话的带附件消息的文字（排队中的消息先以临时编号画出来）。存进会话后划掉。
const pendingMedia: string[] = []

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
async function streamBytes($: EngineInterface, href: string): Promise<Uint8Array> {
  {
    const feed = $.http.stream(href, { timeoutMs: 15_000 }, { as: 'bytes' })
    const parts: Uint8Array[] = []
    for await (const piece of feed) {
      // 每片单独解码再拼字节；base64 字符串直接相加会坏。
      parts.push(piece.base64 !== undefined ? fromBase64(piece.base64) : new TextEncoder().encode(piece.text))
    }
    if (!(await feed.result).ok) throw new Error(`HTTP error: ${href}`)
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
async function fetchBytes($: EngineInterface, href: string): Promise<Uint8Array> {
  try {
    return await streamBytes($, href)
  } catch (err) {
    if (!(err instanceof TypeError)) throw err
  }
  // stdout 是文本，所以让 base64 编码后再传回来。
  const { exitCode, stdout } = await $.process.run(
    ['/bin/sh', '-c', 'curl -sfL --max-time 15 "$0" | base64', href],
    { timeoutMs: 20_000 },
  )
  if (exitCode !== 0) throw new Error(`curl failed: ${href}`)
  return fromBase64(stdout.replace(/\s+/g, ''))
}

async function download($: EngineInterface, id: number): Promise<void> {
  try {
    const bytes = await fetchBytes($, url(id))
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

async function draw($: EngineInterface, e: ResolveInput<'AssistantMessage' | 'UserMessage'>, text: string, isOnScreen = true) {
  if (e.surface === 'vscode' || e.surface === 'mobile') return undefined
  const segments = segment(text)
  if (!segments) return undefined
  await read($, loaded)
  // 只有最新回复里、而且在屏幕上的表情订阅计时；旧消息保持静态，不跟着重画。
  const isLatest = latest !== '' && latest.includes(text.trim())
  const ids = faceIds(text)
  const ms = isLatest && isOnScreen && ids.some(id => anims.has(id)) ? await read($, tick) : undefined
  let budget = TREE_BUDGET
  const { Box, Text, Markdown, Image } = $.ui.resolve(e)

  const face = (id: number, isBig: boolean, key: string) => {
    const name = NAMES[id] ?? String(id)
    const anim = ms === undefined ? undefined : anims.get(id)
    const cost = anim ? (isBig ? anim.bigBytes : anim.smallBytes) : 0
    if (anim && ms !== undefined && cost <= budget) {
      budget -= cost
      const frame = frameAt(anim, ms)
      // 每帧的框故意比正方形宽：图片按高度撑满，上下帧边界一定对齐，左右只是留白居中。
      const cols = isBig ? 8 : 3
      const rows = isBig ? 3 : 1
      const strips = isBig && anim.big.length > 0 ? anim.big : [anim.small]
      const per = isBig && anim.big.length > 0 ? anim.perBig : anim.count
      return (
        <Box width={cols} height={rows} overflow="hidden">
          <Box position="absolute" top={-frame * rows} left={0} width={cols} height={anim.count * rows} flexDirection="column">
            {strips.map((png, j) => (
              <Image key={`${key}-${j}`} source={{ png }} columns={cols} rows={Math.min(per, anim.count - j * per) * rows} alt={j === 0 ? `[${name}]` : ' '} />
            ))}
          </Box>
        </Box>
      )
    }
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

// 动图：最新一条回复里的表情会动，旧消息保持静态。
// 桌面端每张图只画成一帧静态图，换图会闪，所以把每个表情的所有帧竖排成一张图，只加载一次，
// 每拍只挪图片的位置。计时器每 TICK 毫秒写一次「已播放毫秒数」，重画时按每个表情自己的帧时长取帧；
// 播 PLAY_MS 后停，新回复或 /emochi 重新开始。
// 小号（行内）每帧最多 56 像素，一条竖图放得下；大号用原图（最多 128 像素），按单张 PNG 每边 4096 像素分段。
const SMALL = 56
const BIG = 128
const MAX_FRAMES = Math.floor(4096 / SMALL)
// 原图每秒 24 帧。
const TICK = 42
const PLAY_MS = 60_000
// 一棵画面树里所有图片合计不能超过 2 MiB，留点余量；超出的表情退回静态图。
const TREE_BUDGET = 1_600_000
// 最多缓存这么多个表情的动图，超出时丢掉最早的。
const MAX_ANIMS = 40

type Anim = { small: string; big: string[]; perBig: number; count: number; ends: number[]; total: number; smallBytes: number; bigBytes: number }
const anims = new Map<number, Anim>()
const animFailed = new Set<number>()
const animPending = new Set<number>()
let timer: { cancel: () => void } | undefined
let latest = ''

const apngUrl = (id: number) => `https://statics.aflare.top/qface/${id}/apng/${id}.png`

function buildAnim(bytes: Uint8Array): Anim {
  const width = apngWidth(bytes)
  const frames = thin(decodeApng(bytes), MAX_FRAMES)
  const smallSize = Math.min(SMALL, width)
  const bigSize = Math.min(BIG, width)
  const perBig = Math.floor(4096 / bigSize)
  // 优先存成调色板 PNG（约为 RGBA 的四分之一），每次重画要发给桌面端的数据少，动得更顺。
  const small = indexedStrip(frames, width, smallSize) ?? strip(thin(decodeApng(bytes, smallSize), MAX_FRAMES), smallSize)
  const big: Uint8Array[] = []
  for (let i = 0; i < frames.length; i += perBig) {
    const part = indexedStrip(frames.slice(i, i + perBig), width, bigSize)
    if (!part) break
    big.push(part)
  }
  // 颜色超过 256 种时大号退回小号那张图。
  const isBigOk = big.length === Math.ceil(frames.length / perBig)
  let total = 0
  const ends = frames.map(f => (total += f.delay))
  return {
    small: toBase64(small),
    big: isBigOk ? big.map(toBase64) : [],
    perBig,
    count: frames.length,
    ends,
    total,
    smallBytes: small.length,
    bigBytes: isBigOk ? big.reduce((n, b) => n + b.length, 0) : small.length,
  }
}

/** 下载并解码最新回复里表情的动图（一个一个来，解码是同步的），全部到齐后重新开始播放。 */
async function loadAnims($: EngineInterface, ids: Iterable<number>): Promise<void> {
  const fresh = [...new Set(ids)].filter(id => !anims.has(id) && !animFailed.has(id) && !animPending.has(id))
  for (const id of fresh) animPending.add(id)
  for (const id of fresh) {
    try {
      anims.set(id, buildAnim(await fetchBytes($, apngUrl(id))))
      while (anims.size > MAX_ANIMS) anims.delete(anims.keys().next().value!)
    } catch (err) {
      animFailed.add(id)
      $.ui.log(`hzlt-emochi: no animation for ${id}: ${String(err)}`, { to: 'debug' })
    } finally {
      animPending.delete(id)
    }
  }
  await startAnimation($).catch(() => undefined)
  await update($, loaded, n => n + 1)
}

async function startAnimation($: EngineInterface): Promise<void> {
  timer?.cancel()
  const startedAt = await $.clock.now()
  let isBusy = false
  const own = $.clock.every(TICK, () => {
    // 上一次写入还没完成就跳过这一拍，避免互相重试；用真实时间，丢拍只会跳帧不会变慢。
    if (isBusy) return
    isBusy = true
    void (async () => {
      const elapsed = (await $.clock.now()) - startedAt
      if (elapsed > PLAY_MS) own.cancel()
      await update($, tick, () => Math.min(elapsed, PLAY_MS))
    })()
      .catch(() => undefined)
      .finally(() => {
        isBusy = false
      })
  })
  timer = own
}

/** 已播放毫秒数对应的帧号。 */
function frameAt(anim: Anim, ms: number): number {
  const at = ms % anim.total
  const found = anim.ends.findIndex(end => at < end)
  return found < 0 ? 0 : found
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'emochi',
      description: '打开 QQ 表情面板，点一下把 :qq[名称] 插进输入框',
    })
    // 仿气泡开关跨会话保存。
    const saved = await $.store.get('isBubble').catch(() => undefined)
    if (saved === true) await update($, isBubble, () => true)
    // 词典里的 39 个最常用，先取下来（每张约 20 KB）。
    prefetch($, LEXICON)
    // 恢复的会话里，旧消息用到的表情也补上；最新一条回复里的表情取动图。
    const history = await $.session.messages().catch(() => [])
    if (Array.isArray(history)) {
      prefetch($, history.flatMap(m => faceIds(m.text ?? '')))
      latest = history.filter(m => m.role === 'assistant' && m.text).at(-1)?.text ?? latest
      void loadAnims($, faceIds(latest))
    }
    return next(e)
  })

  on('command.run', { command: 'emochi' }, async $ => {
    // 顺便让最新回复里的动图重新播一遍。
    void startAnimation($)
    prefetch($, pageIds(await read($, page)))
    await $.ui.open({ id: PANE, title: 'QQ 表情' })
    return { text: '表情面板已打开。' }
  })

  // 每次模型回答完就取它用到的表情，画面随后自动重画。
  on('turn.step', async function* ($, e, next) {
    const result = yield* next(e)
    prefetch($, faceIds(result.answer))
    if (result.answer.trim() !== '') {
      latest = result.answer
      void loadAnims($, faceIds(latest))
    }
    return result
  })

  on('session.append', async ($, e, next) => {
    const stored = await next(e)
    const hasMedia = e.message.type === 'user' && e.message.content.some(b => b.type === 'image' || b.type === 'document')
    if (hasMedia && stored.uuid) {
      const text = e.message.content.flatMap(b => (b.type === 'text' && 'text' in b ? [String(b.text)] : [])).join('\n').trim()
      const at = pendingMedia.indexOf(text)
      if (at >= 0) pendingMedia.splice(at, 1)
      await update($, mediaRows, rows => [...rows, stored.uuid].slice(-500))
    }
    return stored
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.attachments && e.attachments.length > 0) {
      pendingMedia.push(e.text.trim())
      // 排队那一行可能已经先画成了仿气泡，让它重画一次。
      await update($, loaded, n => n + 1)
    }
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
    return (await draw($, e, e.props.text, e.props.onScreen !== null)) ?? next(e)
  })

  // 你自己发的消息默认不重画：插件只能摆放原生的那一行，改不了它里面的排版，
  // 包一层会让气泡要么跑到左边、要么被挤成一个字宽。
  // /emochi 里打开「仿气泡」后，桌面端改为自己画一个靠右的方角灰底气泡，表情混排在文字里；
  // 代价是没有圆角、底色写死，也没有原生那一行的 Send now 和悬停操作。
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || !HUMAN.has(e.props.origin.kind)) return next(e)
    if (!(await read($, isBubble))) return next(e)
    // 带图片等附件的消息保持原生：仿气泡画不出附件，换掉整行附件就没了。
    // 正式的一行按编号认；还在排队的那一行没存进会话、没有正式编号，按发送时记下的文字认。
    const isMedia = (await read($, mediaRows)).includes(e.requestId) || pendingMedia.includes(e.props.text.trim())
    if (isMedia) return next(e)
    const body = await draw($, e, e.props.text)
    if (!body) return next(e)
    const { Box } = $.ui.resolve(e)
    return (
      // 不设宽度，让布局按内容收缩、过长自动换行；左边至少留 20% 空白，气泡最宽 80%。
      // 间距按截图实测换算（一行约 28 物理像素）：原生气泡下方比仿气泡多 62 像素，约 2.2 行；
      // 原生左右内边距 34 像素，仿气泡用 2 格时是 41 像素，按比例取 1.65 格。
      <Box flexDirection="row" justifyContent="flex-end" marginBottom={2.2}>
        <Box minWidth="20%" flexShrink={0} />
        {/* round 让桌面端画出圆角；边框透明，免得半透明边框叠在底色上多出一圈线。 */}
        <Box flexShrink={1} backgroundColor={BUBBLE} borderStyle="round" borderColor="rgba(0, 0, 0, 0)" paddingX={1.65} paddingY={1}>
          {body}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Image } = $.ui.resolve(e)
    await read($, loaded)
    const isSuper = await read($, isSuperPick)
    const bubble = await read($, isBubble)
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
          <Button
            key="bubble"
            onPress={async () => {
              const isOn = !(await read($, isBubble))
              await update($, isBubble, () => isOn)
              await $.store.set('isBubble', isOn)
            }}
          >
            {bubble ? '仿气泡：开' : '仿气泡：关'}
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
