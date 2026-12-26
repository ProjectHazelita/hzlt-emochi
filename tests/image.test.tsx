import { expect, mock, test } from 'claude-code/testing'

// 1×1 的 PNG；宿主没有 http.stream 时 mod 走 curl，这里由 process.run 代答。
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4f4bhPwAHZALLB0SopwAAAABJRU5ErkJggg=='

test('图片到了之后，回复和面板都画 Image', async ($, on) => {
  const clock = mock.clock(on)
  let calls = 0
  on('process.run', () => {
    calls++
    return { value: { exitCode: 0, stdout: PNG, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('ui.log', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'emochi' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: [{ role: 'assistant', text: ':qq[doge]', toolUses: [] }] }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  // 等后台下载都落地。
  await clock.advance(0)
  // 词典 39 个、历史消息里的 doge，再加最新回复里 doge 的动图一次（这里给的 1×1 PNG 解不出动画，退回静态图）。
  expect(calls).toBe(41)

  const ui = await $.ui.mount({
    plugin: 'hzlt-emochi',
    component: 'AssistantMessage',
    requestId: 'm1',
    surface: 'terminal',
    props: { text: 'hello 你好 :qq[咦]\n\n!:qq[doge]', isFirstOfReply: true },
  })
  const drawn = JSON.stringify(await ui.drawn())
  expect(drawn).toContain('"alt":"[咦]"')
  expect(drawn).toContain('"columns":10')
  await ui.unmount()

  const pane = await $.ui.mount({
    plugin: 'hzlt-emochi',
    component: 'Pane',
    requestId: 'emochi-picker',
    surface: 'terminal',
    props: { title: 'QQ 表情', isFocused: true, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
  })
  expect(JSON.stringify(await pane.drawn())).toContain('"type":"Image"')
  await pane.unmount()
})
