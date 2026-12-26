import { describe, expect, test } from 'claude-code/testing'

import { chunks, segment, token } from '../hooks/parse'

describe('segment', () => {
  test('没有表情就交给原生渲染', async () => {
    expect(segment('普通的一段话')).toBe(undefined)
    expect(segment('写法是 :qq[不存在的表情]')).toBe(undefined)
  })

  test('代码里的写法不画', async () => {
    expect(segment('```\n:qq[咦]\n```')).toBe(undefined)
    expect(segment('讲语法用 `:qq[咦]`')).toBe(undefined)
  })

  test('行内表情拆进段落', async () => {
    const out = segment('这个提交的作者怎么跟你同名啊 :qq[咦]')
    expect(out).toEqual([
      { kind: 'paragraph', lines: [[{ text: '这个提交的作者怎么跟你同名啊 ' }, { id: 352, isSuper: false }]] },
    ])
  })

  test('编号写法也认', async () => {
    const out = segment(':qq:352: 嗯')
    expect(out?.[0]).toEqual({ kind: 'paragraph', lines: [[{ id: 352, isSuper: false }, { text: ' 嗯' }]] })
  })

  test('独占一行的超级表情自成一块，前后文字保持 Markdown', async () => {
    const out = segment('**好**的\n!:qq[咦]\n后面')
    expect(out).toEqual([
      { kind: 'markdown', text: '**好**的' },
      { kind: 'super', id: 352 },
      { kind: 'markdown', text: '后面' },
    ])
  })

  test('列表里的表情保留 Markdown，换成可读文字', async () => {
    const out = segment('- 一项 :qq[咦]\n- 两项\n\n!:qq[咦]')
    expect(out?.[0]).toEqual({ kind: 'markdown', text: '- 一项 [咦]\n- 两项' })
  })

  test('只有列表里有表情也要换成 [名称]', async () => {
    expect(segment('- 一项 :qq[咦]')).toEqual([{ kind: 'markdown', text: '- 一项 [咦]' }])
  })

  test('段落保留换行，带链接的段落交给 Markdown', async () => {
    expect(segment('第一行\n第二行 :qq[咦]')).toEqual([
      { kind: 'paragraph', lines: [[{ text: '第一行' }], [{ text: '第二行 ' }, { id: 352, isSuper: false }]] },
    ])
    expect(segment('看 [这里](https://x.y) :qq[咦]')).toEqual([{ kind: 'markdown', text: '看 [这里](https://x.y) [咦]' }])
  })

  test('同名取较大编号，太赞了例外', async () => {
    expect(token(352, false)).toBe(':qq[咦]')
    expect(token(389, true)).toBe('!:qq[太赞了]')
  })

  test('汉字逐字折行，英文按词', async () => {
    expect(chunks('你好 **world** ok')).toEqual(['你', '好', ' ', 'world ', 'ok'])
  })
})

const reply = (text: string) =>
  ({
    plugin: 'hzlt-emochi',
    component: 'AssistantMessage',
    requestId: 'm1',
    props: { text, isFirstOfReply: true },
  }) as const

test('图片还没到时先画 [名称]，取不到也不报错', async ($, on) => {
  on('http.fetch', () => ({ value: { status: 404, ok: false, headers: {}, text: '' } }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>native</Text>
  })
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...reply('嗯 :qq[咦]'), surface })
    expect(await ui.find({ type: 'Text', text: '[咦]' })).toBeDefined()
    await ui.unmount()
  }
})

test('没有表情的回复、VS Code 和手机都走原生', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>native</Text>
  })
  for (const [text, surface] of [
    ['普通回复', 'desktop'],
    ['嗯 :qq[咦]', 'vscode'],
    ['嗯 :qq[咦]', 'mobile'],
  ] as const) {
    const ui = await $.ui.mount({ ...reply(text), surface })
    expect((await ui.find({ type: 'Text', text: /native/ }))?.text).toBe('native')
    await ui.unmount()
  }
})

test('用户消息保持原生（桌面端的气泡样式插件画不出来）', async ($, on) => {
  on('http.fetch', () => ({ value: { status: 404, ok: false, headers: {}, text: '' } }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>native</Text>
  })
  const user = (kind: 'bridge' | 'plugin') =>
    ({
      plugin: 'hzlt-emochi',
      component: 'UserMessage',
      requestId: 'u1',
      surface: 'desktop',
      props: { text: '你好 :qq[咦]', origin: kind === 'plugin' ? { kind, name: 'x' } : { kind }, isExpanded: false },
    }) as const
  let ui = await $.ui.mount(user('bridge'))
  expect((await ui.find({ type: 'Text', text: /native/ }))?.text).toBe('native')
  await ui.unmount()
  ui = await $.ui.mount(user('plugin'))
  expect((await ui.find({ type: 'Text', text: /native/ }))?.text).toBe('native')
  await ui.unmount()
})

test('面板里点表情插入写法，超级开关加 !', async ($, on) => {
  const filled: string[] = []
  on('http.fetch', () => ({ value: { status: 404, ok: false, headers: {}, text: '' } }))
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true }
  })
  const ui = await $.ui.mount({
    plugin: 'hzlt-emochi',
    component: 'Pane',
    requestId: 'emochi-picker',
    surface: 'desktop',
    props: {
      title: 'QQ 表情',
      isFocused: true,
      bodyColumns: 60,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 30 },
      view: {},
    },
  })
  await ui.press({ key: 'face-352' })
  await ui.press({ key: 'super' })
  await ui.press({ key: 'face-352' })
  expect(filled).toEqual([':qq[咦]', '!:qq[咦]'])
  await ui.unmount()
})
