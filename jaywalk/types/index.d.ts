/** One permission request that jaywalk heard while it was on in a bypass chat. */
export type Asked = {
  /** What was asked, in plain words. */
  what: string
  answer: 'approved' | 'stopped' | 'left'
  /** Why it was stopped or left; '' for an approval. */
  why: string
}

/** The update line above the prompt; null shows none. */
export type UpdateView =
  | { phase: 'offer'; current: string; latest: string }
  | { phase: 'updating'; latest: string }
  | { phase: 'done'; text: string; isWarning: boolean }
  | null

declare module 'claude-code' {
  interface PluginState {
    jaywalk: {
      /** Whether jaywalk is on in this chat. */
      on: boolean
      asked: Asked[]
      /** The permission mode the last prompt reported; '' until then. */
      mode: string
      update: UpdateView
    }
  }
}
