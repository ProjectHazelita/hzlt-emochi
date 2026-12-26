declare module 'claude-code' {
  interface PluginState {
    'hzlt-emochi': {
      /** 表情图片每到一批就加一，让用到它的画面重画。 */
      loaded: number
      /** 动图已播放的毫秒数，计时器每 50 毫秒写一次。 */
      tick: number
      /** 选表情面板当前插入超级表情。 */
      isSuper: boolean
      /** 自己发的消息用仿气泡显示表情（桌面端）；默认关，跨会话存在 $.store。 */
      isBubble: boolean
      /** 带图片或文档的用户消息的编号；仿气泡不画它们。 */
      mediaRows: string[]
      /** 选表情面板的页码，0 是词典里的 39 个常用表情。 */
      page: number
    }
  }
}
/** QQ 表情编号。 */
export type FaceId = number
