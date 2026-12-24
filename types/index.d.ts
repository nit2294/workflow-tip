export type Tip = { text: string; at: number }

declare module 'claude-code' {
  interface PluginState {
    'workflow-tip': {
      tip: Shaped<Tip | null>
      pastTips: string[]
      isHidden: boolean
      isWanted: boolean
      isThinking: boolean
      turns: number
      lastAttempt: number
      isMenuOpen: boolean
    }
  }
}
