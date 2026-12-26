# 在 Claude Code 里用 hzlt!Emochi

仓库根目录同时是一个 Claude Code 插件（mod）和它的插件市场，装上后：

- Claude 的回复里，`:qq[名称]`、`:qq:编号:` 画成小表情，独占一行的 `!:qq[名称]` 画成大号超级表情。
- 你自己发的消息保持原样，因为插件重画会丢掉桌面端的消息气泡。
- 代码块和行内代码里的写法保持原样；列表、表格、带链接的段落交给原生 Markdown 渲染，表情显示为 `[名称]`。
- `/emochi` 打开选表情面板：第一页是词典里的 39 个常用表情，翻页看全部，点名字插入输入框；“超级表情”开关会加上 `!`。
- 一起装上 `skills/hzlt-emochi` 技能，并在系统提示里告诉 Claude 这个会话能显示表情。

## 安装

在终端里的 Claude Code 会话中：

```
/plugin install hzlt-emochi --marketplace ProjectHazelita/hzlt-emochi
```

或在 shell 里：

```bash
claude plugin install hzlt-emochi --marketplace ProjectHazelita/hzlt-emochi
```

桌面端：点输入框旁的 +，选 Plugins → Add marketplace，填 `ProjectHazelita/hzlt-emochi`，再 Add plugin。

## 说明

- 图片与 userscript 同源，取自 `statics.aflare.top/qface/<编号>/png/<编号>.png`。Claude Code 的图片元素只画静态图，所以用 PNG，没有 GIF 动画。
- 会话开始时先下载词典里的 39 个（每张约 20 KB），其余在回复写完或消息发出时按需下载；没下载到之前显示 `[名称]`。
- 终端需要支持图片协议（kitty、Ghostty、iTerm2 3.5+），否则显示 `[名称]`。VS Code 和手机端保持原文。
- `hooks/names.ts` 由 `hzlt!Emochi.user.js` 的 `names` 表和 `lexicon.yaml` 生成，两边改动时需要同步。

## 开发

```bash
claude plugin validate .
claude plugin test .
```
