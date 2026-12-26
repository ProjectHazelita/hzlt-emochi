import { expect, mock, test } from 'claude-code/testing'

import { apngWidth, decodeApng, indexedStrip } from '../hooks/apng'

// 合成的 8×8 APNG，3 帧，每帧 100 毫秒：
// 1. 左上角透明、其余红色，画完保留；
// 2. 整张蓝色、覆盖，画完清空；
// 3. 中间 4×4 绿色、叠加在清空后的透明画布上。
const SYNTH = 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAMAAADz0U65AAAADFBMVEX/AAAAAP8A/wAAAABbostPAAAABHRSTlP///8AQCqp9AAAAAhhY1RMAAAAAwAAAADO7brAAAAAGmZjVEwAAAAAAAAACAAAAAgAAAAAAAAAAAABAAoAAPJOumIAAAANSURBVHicY2BmoAoAAAEdAARZbwl0AAAAGmZjVEwAAAABAAAACAAAAAgAAAAAAAAAAAABAAoBAHAmYfcAAAASZmRBVAAAAAJ4nGNghAIGyhgACUgAQXzeU88AAAAaZmNUTAAAAAMAAAAEAAAABAAAAAIAAAACAAEACgABmWOiogAAABJmZEFUAAAABHicY2ACAgZUAgABVAAhNb/BRAAAAABJRU5ErkJggg=='

// 1×1 的静态 PNG，给普通的静态表情用。
const STILL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='

function bytes(b64: string): Uint8Array {
  const raw = atob(b64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

const pixel = (rgba: Uint8Array, x: number, y: number) => [...rgba.subarray((y * 8 + x) * 4, (y * 8 + x) * 4 + 4)]

test('按 APNG 的叠加和清除方式合成每一帧', async () => {
  const frames = decodeApng(bytes(SYNTH))
  expect(frames.length).toBe(3)
  expect(frames.map(f => f.delay)).toEqual([100, 100, 100])
  expect(pixel(frames[0]!.rgba, 0, 0)).toEqual([0, 0, 0, 0])
  expect(pixel(frames[0]!.rgba, 5, 5)).toEqual([255, 0, 0, 255])
  expect(pixel(frames[1]!.rgba, 0, 0)).toEqual([0, 0, 255, 255])
  // 第 2 帧画完被清空，第 3 帧只在中间画了绿色。
  expect(pixel(frames[2]!.rgba, 0, 0)).toEqual([0, 0, 0, 0])
  expect(pixel(frames[2]!.rgba, 3, 3)).toEqual([0, 255, 0, 255])
})

test('缩小时按面积平均，透明部分不把颜色拉暗', async () => {
  const [first] = decodeApng(bytes(SYNTH), 4)
  // 左上 2×2 里一个透明、三个红：颜色仍是纯红，不透明度是四分之三。
  expect([...first!.rgba.subarray(0, 4)]).toEqual([255, 0, 0, 191])
})

test('帧竖排成一张调色板 PNG', async () => {
  const src = bytes(SYNTH)
  const png = indexedStrip(decodeApng(src), apngWidth(src), 8)!
  const view = new DataView(png.buffer, png.byteOffset)
  expect(apngWidth(src)).toBe(8)
  expect(view.getUint32(16)).toBe(8)
  expect(view.getUint32(20)).toBe(8 * 3)
  // 第 25 字节是颜色类型：3 = 调色板。
  expect(png[25]).toBe(3)
})

test('最新回复里的表情按时钟换帧，只挪位置不换图，一分钟后停', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000 })
  on('process.run', (_, e) => ({
    value: { exitCode: 0, stdout: e.argv.some(a => a.includes('/apng/')) ? SYNTH : STILL, stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))
  on('command.register', () => ({ value: { command: 'emochi' } }))
  on('ui.log', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: [{ role: 'assistant', text: '看 :qq[咦]', toolUses: [] }] }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(0)

  const ui = await $.ui.mount({
    plugin: 'hzlt-emochi',
    component: 'AssistantMessage',
    requestId: 'm1',
    surface: 'terminal',
    props: { text: '看 :qq[咦]', isFirstOfReply: true },
  })
  const drawn = async () => JSON.stringify(await ui.drawn())
  const picture = async () => (await drawn()).match(/"png":"([^"]+)"/)?.[1]
  const offset = async () => (await drawn()).match(/"top":(-?[0-9.]+)/)?.[1]
  const first = await picture()
  expect(first).toBeDefined()
  expect(await offset()).toBe('0')
  await clock.advance(150)
  // 换帧只挪位置：图片来源一字不变，所以桌面端不用重新加载，不会闪。
  expect(await offset()).toBe('-1')
  expect(await picture()).toBe(first)

  await clock.advance(61_000)
  const stopped = await offset()
  await clock.advance(1_000)
  expect(await offset()).toBe(stopped)
  await ui.unmount()

  // 不是最新回复的旧消息保持静态。
  const old = await $.ui.mount({
    plugin: 'hzlt-emochi',
    component: 'AssistantMessage',
    requestId: 'm0',
    surface: 'terminal',
    props: { text: '更早的 :qq[咦]', isFirstOfReply: true },
  })
  expect(JSON.stringify(await old.drawn())).not.toContain('"top"')
  await old.unmount()
})
