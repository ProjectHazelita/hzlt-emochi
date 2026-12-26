declare module 'claude-code' {
  interface PluginState {
    'hzlt-emochi': {
      /** 表情图片每到一批就加一，让用到它的画面重画。 */
      loaded: number
      /** 选表情面板当前插入超级表情。 */
      isSuper: boolean
      /** 选表情面板的页码，0 是词典里的 39 个常用表情。 */
      page: number
    }
  }
}
/** QQ 表情编号。 */
export type FaceId = number
