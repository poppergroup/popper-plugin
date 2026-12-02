import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { PLUGIN_SERVER, SKILLS_URL, failedContext, isSkillTool, toggle } from './register'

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

const BAND = { plugin: 'popper', component: 'AbovePrompt', props: { hasSurvey: false } as never } as const

const SKILLS = [
  { name: 'stakeholder-map', title: 'Stakeholder map', kind: 'routine', summary: 'The major players on a matter.' },
  { name: 'dossier', title: 'Pivotal actor dossier', kind: 'routine', summary: 'One decisive person.' },
  { name: 'news', title: 'News', kind: 'data', summary: 'How Popper holds news.' },
  { name: 'social-media', title: 'Social media', kind: 'data', summary: 'Every post.' },
] as const

// What the Popper server's public `GET /skills` answers.
const LISTED = { status: 200, ok: true, headers: {}, text: JSON.stringify({ version: 'v1', skills: SKILLS }) }

// What `research_skills` answers for `skills`: the served text in blocks.
const blocksFor = (names: readonly string[]) => [`# Popper research skills: ${names.join(', ')}`, '## Reference `graph-basics`']

type Setup = {
  listed?: unknown
  connected?: unknown
  refusal?: string
  drop?: string
  gate?: Promise<void>
  connectFails?: boolean
}

/** The engine beneath the plugin, as far as this mod reaches it, and what it was asked. */
function engine(on: On, setup: Setup = {}) {
  const fetched: string[] = []
  const calls: string[] = []
  const prompts: { text: string; context?: readonly string[] }[] = []
  const toasts: string[] = []
  on('command.register', () => ({ value: { command: 'popper' } }))
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'no-surface' } as never }))
  on('ui.log', () => ({ value: undefined as never }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', (_, e) => {
    toasts.push(String((e as { text?: unknown }).text))
    return { value: undefined as never }
  })
  on('http.fetch', (_, e) => {
    fetched.push(e.url)
    return { value: (setup.listed ?? LISTED) as never }
  })
  on('mcp.connect', () => {
    if (setup.connectFails) throw new Error('the engine broke')
    return { value: (setup.connected ?? { isConnected: true, server: PLUGIN_SERVER }) as never }
  })
  on('mcp.call', async (_, e) => {
    const names = ((e.args as { skills?: string[] } | undefined)?.skills ?? []) as string[]
    calls.push(`${e.server} ${e.tool} ${names.join(',')}`)
    if (setup.gate) await setup.gate
    const content = setup.refusal
      ? [{ type: 'text', text: setup.refusal }]
      : blocksFor(names).map(text => ({ type: 'text', text }))
    return { value: { content, isError: Boolean(setup.refusal) } as never }
  })
  on('prompt.submit', (_, e) => {
    prompts.push({ text: e.text, context: e.context })
    return setup.drop ? { drop: setup.drop } : { text: e.text, context: e.context }
  })
  on('tool.offer', () => ({ isOffered: true }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return { fetched, calls, prompts, toasts }
}

const typed = (text: string, kind = 'composer') => ({ text, origin: { kind } as never, wait: false })

async function started($: Engine, clock: { settle: () => Promise<unknown> }) {
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
}

async function pick($: Engine, ...keys: string[]) {
  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })
  for (const key of keys) await pane.press({ key })
  await pane.unmount()
}

async function chips($: Engine): Promise<string[]> {
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const found = (await band.findAll({ type: 'Button' })).map(b => String(b.key).replace('unpick-', ''))
  await band.unmount()
  return found
}

test('the pane lists the public skill list, with no sign-in and no server tool', async ($, on) => {
  const clock = mock.clock(on)
  const { fetched, calls } = engine(on)
  await started($, clock)
  expect(fetched).toEqual([SKILLS_URL])

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /major players/ }))?.text).toContain('The major players on a matter.')
    expect((await ui.find({ type: 'Text', text: /Pick skills/ }))?.text).toContain('next message')
    // Icons where the surface draws SVG; a coloured dot in the terminal.
    const icons = await ui.findAll({ type: 'Svg' })
    expect(icons.length).toBe(surface === 'terminal' ? 0 : SKILLS.length)
    await ui.unmount()
  }
  expect(calls).toEqual([])
})

test('a press picks a skill above the prompt and sends nothing; its ✕ drops it', async ($, on) => {
  const clock = mock.clock(on)
  const { prompts } = engine(on)
  await started($, clock)

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await pane.press({ key: 'news' })
  expect((await pane.find({ type: 'Button', key: 'news' }))?.text).toContain('✓ Added')
  expect((await pane.find({ type: 'Button', key: 'stakeholder-map' }))?.text).toContain('+ Add')
  await pane.unmount()
  expect(prompts).toHaveLength(0)

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await band.find({ type: 'Button', key: 'unpick-news' }))?.text).toContain('News ✕')
  await band.press({ key: 'unpick-news' })
  expect(await band.find({ type: 'Button', key: 'unpick-news' })).toBeUndefined()
  await band.unmount()
})

test('a second routine replaces the first; data guides add up; a second press unpicks', () => {
  const skills = SKILLS as unknown as Parameters<typeof toggle>[0]
  let picks = toggle(skills, [], 'stakeholder-map')
  picks = toggle(skills, picks, 'news')
  expect(picks).toEqual(['stakeholder-map', 'news'])
  expect(toggle(skills, picks, 'dossier')).toEqual(['news', 'dossier'])
  expect(toggle(skills, picks, 'news')).toEqual(['stakeholder-map'])
  expect(toggle(skills, picks, 'nothing')).toEqual(picks)
})

test('the picks go with the next message in one call, as hidden context, then clear', async ($, on) => {
  const clock = mock.clock(on)
  const { calls, prompts } = engine(on)
  await started($, clock)
  await pick($, 'stakeholder-map', 'news')

  await $.prompt.submit(typed('Who backs PL 4675?'))
  expect(prompts).toHaveLength(1)
  expect(prompts[0]?.text).toBe('Who backs PL 4675?')
  expect(prompts[0]?.context).toEqual(blocksFor(['stakeholder-map', 'news']))
  expect(calls).toEqual([`${PLUGIN_SERVER} research_skills stakeholder-map,news`])
  expect(await chips($)).toEqual([])

  // Picks go once: the next message carries none.
  await $.prompt.submit(typed('And the press?'))
  expect(prompts[1]?.context).toBeUndefined()
  expect(calls).toHaveLength(1)
})

test('messages typed in the VS Code or desktop app carry the picks too', async ($, on) => {
  const clock = mock.clock(on)
  const { prompts } = engine(on)
  await started($, clock)
  for (const kind of ['sdk', 'unclassified', 'bridge']) {
    await pick($, 'news')
    await $.prompt.submit(typed('Anything new?', kind))
    expect(prompts.at(-1)?.context).toEqual(blocksFor(['news']))
  }
})

test("a slash command, a meta prompt, a notification or a plugin's prompt leaves the picks alone", async ($, on) => {
  const clock = mock.clock(on)
  const { calls, prompts } = engine(on)
  await started($, clock)
  await $.prompt.submit(typed('Hello'))
  await pick($, 'news')

  await $.prompt.submit({ ...typed('From a plugin', 'plugin'), origin: { kind: 'plugin', name: 'other', asUser: true } } as never)
  await $.prompt.submit(typed('A task finished', 'task-notification'))
  await $.prompt.submit({ ...typed('idle'), isMeta: true } as never)
  expect(calls).toHaveLength(0)
  expect(prompts.map(p => p.context)).toEqual([undefined, undefined, undefined, undefined])
  expect(await chips($)).toEqual(['news'])
})

test('a refused load is named to the model and the person, and every pick stays', async ($, on) => {
  const clock = mock.clock(on)
  const refusal = 'These skills together are 213,000 characters, over the 190,000 one message can carry. Pick fewer.'
  const { prompts, toasts } = engine(on, { refusal })
  await started($, clock)
  await pick($, 'stakeholder-map', 'news')

  await $.prompt.submit(typed('Who backs it?'))
  expect(prompts[0]?.context).toEqual([failedContext(['Stakeholder map', 'News'], refusal)])
  expect(toasts.join(' ')).toContain('Stakeholder map, News did not load')
  expect(toasts.join(' ')).toContain('Pick fewer')
  expect(await chips($)).toEqual(['stakeholder-map', 'news'])
})

test('signed out, the person is told to sign in; another refusal says only why', async ($, on) => {
  const clock = mock.clock(on)
  const { calls, prompts } = engine(on, {
    connected: { isConnected: false, reason: 'auth', message: 'popper needs you to sign in.' },
  })
  await started($, clock)
  await pick($, 'news')
  await $.prompt.submit(typed('Anything new?'))
  expect(calls).toHaveLength(0)
  expect(prompts[0]?.context?.[0]).toContain('(popper needs you to sign in. Sign in with /mcp.)')
})

test('a server turned off by policy is not met with a sign-in hint', async ($, on) => {
  const clock = mock.clock(on)
  const { prompts } = engine(on, {
    connected: { isConnected: false, reason: 'policy', message: 'Your organization does not allow popper.' },
  })
  await started($, clock)
  await pick($, 'news')
  await $.prompt.submit(typed('Anything new?'))
  expect(prompts[0]?.context?.[0]).toContain('(Your organization does not allow popper.)')
  expect(prompts[0]?.context?.[0]).not.toContain('/mcp')
})

test("the same server under another connection's name: the person is told which to remove", async ($, on) => {
  const clock = mock.clock(on)
  const { calls, prompts } = engine(on, { connected: { isConnected: true, server: 'claude.ai Popper Database' } })
  await started($, clock)
  await pick($, 'news')
  await $.prompt.submit(typed('Anything new?'))
  expect(calls).toHaveLength(0)
  expect(prompts[0]?.context?.[0]).toContain('runs Popper as "claude.ai Popper Database" instead of the plugin')
})

test('a message a hook beneath drops keeps its picks', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, { drop: 'blocked by a settings hook' })
  await started($, clock)
  await pick($, 'news')
  await $.prompt.submit(typed('Anything new?'))
  expect(await chips($)).toEqual(['news'])
})

test('a pick made while a load runs stays for the next message; a second message does not resend', async ($, on) => {
  const clock = mock.clock(on)
  let release: () => void = () => undefined
  const gate = new Promise<void>(resolve => {
    release = resolve
  })
  const { calls, prompts } = engine(on, { gate })
  await started($, clock)
  await pick($, 'news')

  const first = $.prompt.submit(typed('First'))
  for (let i = 0; i < 500 && calls.length === 0; i++) await Promise.resolve()
  expect(calls).toHaveLength(1)
  // Sent meanwhile: news is on its way with the first message, so this one carries nothing.
  await $.prompt.submit(typed('Second'))
  expect(prompts.map(p => p.text)).toEqual(['Second'])
  expect(prompts[0]?.context).toBeUndefined()
  await pick($, 'social-media')
  release()
  await first
  expect(calls).toHaveLength(1)
  expect(prompts[1]?.context).toEqual(blocksFor(['news']))
  expect(await chips($)).toEqual(['social-media'])
})

test('when the plugin itself fails, the message still goes and both hear why', async ($, on) => {
  const clock = mock.clock(on)
  const { prompts, toasts } = engine(on, { connectFails: true })
  await started($, clock)
  await pick($, 'news')
  await $.prompt.submit(typed('Anything new?'))
  expect(prompts).toHaveLength(1)
  expect(prompts[0]?.text).toBe('Anything new?')
  expect(prompts[0]?.context?.[0]).toContain('"News"')
  expect(prompts[0]?.context?.[0]).toContain('the Popper plugin failed')
  expect(toasts.join(' ')).toContain('News did not load')
})

test('the model is never offered the skill tool, under any Popper server name', async ($, on) => {
  engine(on)
  const provider = { plugin: 'engine', tier: 'core' } as const
  for (const tool of ['mcp__plugin_popper_popper__research_skills', 'mcp__claude_ai_Popper_Database__research_skills']) {
    for (const kind of ['list', 'call'] as const) {
      expect((await $.tool.offer({ tool, provider, for: kind })).isOffered).toBe(false)
    }
  }
  for (const tool of ['mcp__plugin_popper_popper__graph_query', 'mcp__other__research_skills', 'Bash']) {
    expect((await $.tool.offer({ tool, provider, for: 'list' })).isOffered).toBe(true)
  }
  expect(isSkillTool('mcp__plugin_popper_popper__research_skills')).toBe(true)
})

test('a failed list shows why, and Retry asks again', async ($, on) => {
  const clock = mock.clock(on)
  const { fetched } = engine(on, {
    listed: { status: 503, ok: false, headers: {}, text: JSON.stringify({ error: 'Research skills are not available right now.' }) },
  })
  await started($, clock)

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /could not list/ }))?.text).toContain('not available right now')
  await ui.press({ key: 'retry' })
  expect(fetched).toHaveLength(2)
  await ui.unmount()
})

test('/popper <skill> picks that skill; an unknown name, or no list yet, picks nothing', async ($, on) => {
  const clock = mock.clock(on)
  const { prompts } = engine(on)
  await started($, clock)

  const command = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } } as const
  const unknown = await $.command.run({ ...command, command: 'popper', args: 'weather' })
  expect(JSON.stringify(unknown)).toContain('No Popper skill named')

  const known = await $.command.run({ ...command, command: 'popper', args: 'Stakeholder map' })
  expect(JSON.stringify(known)).toContain('goes with your next message')
  expect(prompts).toHaveLength(0)
  expect(await chips($)).toEqual(['stakeholder-map'])
})

test('/popper <skill> before the list has loaded says so', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, { listed: { status: 503, ok: false, headers: {}, text: '{}' } })
  await started($, clock)
  const command = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } } as const
  const answer = await $.command.run({ ...command, command: 'popper', args: 'news' })
  expect(JSON.stringify(answer)).toContain('has not loaded yet')
})

test('the welcome logo is a Popper header, and the status line carries the mark and the picks', async ($, on) => {
  const clock = mock.clock(on)
  engine(on)
  await started($, clock)

  const welcome = await $.ui.mount({
    plugin: 'popper', component: 'Welcome', requestId: 'site:welcome', surface: 'terminal',
    props: { version: '2.1.332', model: 'Opus 5.5', plan: 'Claude Max', cwd: '~/research', agent: null, isLive: true },
  })
  expect((await welcome.find({ type: 'Text', text: /Popper/ }))?.text).toContain('Popper')
  await welcome.unmount()

  await pick($, 'news')
  const status = await $.ui.mount({
    plugin: 'popper', component: 'StatusLine', surface: 'terminal', props: { text: null } as never,
  })
  expect((await status.find({ type: 'Text', text: /skills/ }))?.text).toContain('4 skills · 1 picked')
  await status.unmount()
})
