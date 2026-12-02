// One research skill as the Popper server lists it (`GET /skills`).
export type Skill = { name: string; title: string; kind: 'routine' | 'data'; summary: string }

// What the skills pane shows: the list once it came, or why it did not.
export type Catalog =
  | { status: 'loading' }
  | { status: 'ready'; skills: Skill[] }
  | { status: 'error'; message: string }

declare module 'claude-code' {
  interface PluginState {
    popper: {
      catalog: Shaped<Catalog>
      // The skills picked for the next message, by name.
      picked: Shaped<string[]>
    }
  }
}
