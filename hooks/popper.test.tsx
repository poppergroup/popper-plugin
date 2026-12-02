import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const PANE = {
  plugin: 'popper',
  component: 'Pane',
  requestId: 'popper-skills',
  props: {
    title: 'Popper',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const CATALOG = [
  { name: 'stakeholder-map', title: 'Stakeholder map', kind: 'routine', summary: 'The major players on a matter.' },
  { name: 'news', title: 'News', kind: 'data', summary: 'How Popper holds news.' },
]

// What the Popper server answers to `skills_panel`: one line for the model, the
// panel (and its `catalog`) as structured content.
const PANEL_RESULT = {
  content: [{ type: 'text', text: 'The research skills panel is now shown to the user.' }],
  isError: false,
  structuredContent: { $prefab: {}, view: {}, state: { sent: false, catalog: CATALOG } },
}

/** The engine beneath the plugin, as far as this mod reaches it; the prompts it was sent. */
function engine(
  on: On,
  panel: unknown = PANEL_RESULT,
  connected: unknown = { isConnected: true, server: 'plugin:popper:popper' },
) {
  const sent: { text: string; asUser?: true }[] = []
  const calls: string[] = []
  on('mcp.connect', () => ({ value: connected as never }))
  on('command.register', () => ({ value: { command: 'popper' } }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'no-surface' } as never }))
  on('ui.log', () => ({ value: undefined as never }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('mcp.call', (_, e) => {
    calls.push(`${e.server} ${e.tool}`)
    return { value: panel as never }
  })
  on('prompt.submit', (_, e) => {
    sent.push({ text: e.text, asUser: e.origin?.kind === 'plugin' ? e.origin.asUser : undefined })
    return { text: e.text }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return { sent, calls }
}

test('the pane lists the server skills and a press asks Claude to load one', async ($, on) => {
  const clock = mock.clock(on)
  const { sent, calls } = engine(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(calls).toEqual(['plugin:popper:popper skills_panel'])

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /major players/ }))?.text).toContain('The major players on a matter.')
    await ui.press({ key: 'news' })
    await ui.unmount()
  }

  expect(sent).toHaveLength(2)
  expect(sent[0]?.text).toContain('Load the Popper research skill "news"')
  expect(sent[0]?.text).toContain('research_skills')
  expect(sent[0]?.asUser).toBe(true)
})

test('the list comes from the claude.ai connector when the session runs the server under its name', async ($, on) => {
  const clock = mock.clock(on)
  const { calls } = engine(on, PANEL_RESULT, { isConnected: true, server: 'claude.ai Popper Database' })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(calls).toEqual(['claude.ai Popper Database skills_panel'])
})

test('a list handed over as text, without structured content, still loads', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, {
    content: [{ type: 'text', text: JSON.stringify(PANEL_RESULT.structuredContent) }],
    isError: false,
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /major players/ }))?.text).toContain('The major players on a matter.')
  await ui.unmount()
})

test('a result with no list says what it held', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, { content: [{ type: 'text', text: 'The research skills panel is now shown to the user.' }], isError: false })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const line = (await ui.find({ type: 'Text', text: /no skill list/ }))?.text
  expect(line).toContain('no structured content')
  expect(line).toContain('now shown to the user')
  await ui.unmount()
})

test('a server waiting on sign-in shows why, and asks for no list', async ($, on) => {
  const clock = mock.clock(on)
  const { calls } = engine(on, PANEL_RESULT, {
    isConnected: false,
    reason: 'auth',
    message: 'popper needs you to sign in.',
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
  expect(calls).toHaveLength(0)

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /sign in/ }))?.text).toContain('Sign in with /mcp')
  await ui.unmount()
})

test('a refused call shows why, and Retry asks again', async ($, on) => {
  const clock = mock.clock(on)
  const { calls } = engine(on, {
    content: [{ type: 'text', text: 'Your Popper subscription is not active.' }],
    isError: true,
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /subscription/ }))?.text).toContain('not active')
  await ui.press({ key: 'retry' })
  expect(calls).toHaveLength(2)
  await ui.unmount()
})

test('/popper <skill> loads that skill; an unknown name loads nothing', async ($, on) => {
  const clock = mock.clock(on)
  const { sent } = engine(on)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()

  const typed = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } } as const
  const unknown = await $.command.run({ ...typed, command: 'popper', args: 'weather' })
  expect(JSON.stringify(unknown)).toContain('No Popper skill named')
  expect(sent).toHaveLength(0)

  await $.command.run({ ...typed, command: 'popper', args: 'Stakeholder map' })
  await clock.settle()
  expect(sent).toHaveLength(1)
  expect(sent[0]?.text).toContain('"stakeholder-map"')
})

test('the welcome logo is a Popper header, and the status line carries the mark', async ($, on) => {
  const clock = mock.clock(on)
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()

  const welcome = await $.ui.mount({
    plugin: 'popper', component: 'Welcome', requestId: 'site:welcome', surface: 'terminal',
    props: { version: '2.1.332', model: 'Opus 5.5', plan: 'Claude Max', cwd: '~/research', agent: null, isLive: true },
  })
  expect((await welcome.find({ type: 'Text', text: /Popper/ }))?.text).toContain('Popper')
  expect((await welcome.find({ type: 'Text', text: /research/ }))).toBeDefined()
  await welcome.unmount()

  const status = await $.ui.mount({
    plugin: 'popper', component: 'StatusLine', surface: 'terminal', props: { text: null } as never,
  })
  expect((await status.find({ type: 'Text', text: /skills/ }))?.text).toContain('2 skills')
  await status.unmount()
})
