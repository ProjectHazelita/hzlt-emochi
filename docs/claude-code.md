# 在 Claude Code 里用 hzlt!Emochi

仓库根目录同时是一个 Claude Code 插件（mod）和它的插件市场，装上后：

- Claude 的回复里，`:qq[名称]`、`:qq:编号:` 画成小表情，独占一行的 `!:qq[名称]` 画成大号超级表情。
- **最新一条回复里的表情会动**，播一分钟后停；新回复出现或打开 `/emochi` 时重新播放。旧消息保持静态。
- 代码块和行内代码里的写法保持原样；列表、表格、带链接的段落交给原生 Markdown 渲染，表情显示为 `[名称]`。
- `/emochi` 打开选表情面板：第一页是词典里的 39 个常用表情，翻页看全部，点名字插入输入框；“超级表情”开关会加上 `!`。
- 面板里的“仿气泡”开关（默认关，设置跨会话保存）：打开后，你自己发的消息在桌面端也画出表情，见下文。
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

## 动图是怎么做的

Claude Code 的图片元素在桌面端只画静态图，每次换图都要重新加载，会闪。所以：

1. 下载表情的 APNG（与 userscript 同一图源 `statics.aflare.top/qface/<编号>/apng/<编号>.png`），在插件里解码出每一帧。
2. 所有帧竖着拼成一张调色板 PNG（雪碧图），只加载一次；外面套一个只露出一帧的窗口，每 42 毫秒（原图的 24 fps）只挪图片的位置，不换图，所以不闪。
3. 行内的小表情每帧 56 像素，一张图放得下；单独一行的大号表情用原图 128 像素，按单张 PNG 每边 4096 像素的上限分成几段。
4. 一条消息里的图片合计不超过 2 MiB，超出的表情退回静态 PNG。

解压和压缩用的是 [fflate](https://github.com/101arrowz/fflate) 0.8.4（MIT），原样放在 `hooks/vendor/`，许可证见 `hooks/vendor/fflate.LICENSE`；插件环境里没有内置的解压接口。

## 仿气泡

插件改不了桌面端原生的消息气泡，只能把整行换成自己画的。所以这是一个默认关闭的开关：

- 打开后，你发的带表情、不带附件的消息画成靠右的圆角气泡，底色 `rgba(140, 140, 140, 0.104)`。这个颜色叠在深色背景上是 rgb(37, 37, 37)，叠在浅色背景上是 rgb(243, 243, 243)，和官方气泡一致；间距也按截图实测对齐。
- 带图片或文档的消息、纯文字消息保持原生。仿气泡画不出附件，所以不替换带附件的消息。
- 代价：仿气泡那一行没有原生的悬停操作（复制、编辑等）。

## 说明

- 会话开始时先下载词典里的 39 个静态表情（每张约 20 KB），其余在回复写完或消息发出时按需下载；没下载到之前显示 `[名称]`。
- 终端需要支持图片协议（kitty、Ghostty、iTerm2 3.5+），否则显示 `[名称]`。VS Code 和手机端保持原文。
- `hooks/names.ts` 由 `hzlt!Emochi.user.js` 的 `names` 表和 `lexicon.yaml` 生成，两边改动时需要同步。

## 开发

```bash
claude plugin validate .
claude plugin test .
```
