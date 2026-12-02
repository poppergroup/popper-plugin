// Popper for Claude Code.
//
// - A "Popper" pane lists the research skills the Popper server publishes, as
//   buttons. A press sends one message, as the person's own words, asking Claude
//   to load that skill with the server's `research_skills` tool. The skill's
//   text never ships in this plugin: the server returns the current version
//   each time, so publishing a skill reaches everyone at once.
// - `/popper` opens the pane; `/popper <skill>` loads a skill by name.
// - The terminal's welcome logo becomes a Popper header, and the status line
//   carries a Popper mark. The desktop app gets the Popper colors.
//
// The skill list comes from the server's `skills_panel` tool (its structured
// state's `catalog`, congress-mcp `panel.catalog`), called by this mod, never by
// Claude: the model only ever reads that tool's one line of text.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import type { Catalog, Skill } from '../types'
import { makeColors } from './make-colors.js'

// The server's key in this plugin's .mcp.json; `$.mcp.connect` answers with the
// name the session runs it under (`plugin:popper:popper`, or the person's own
// connector's name when that points at the same URL).
const SERVER_KEY = 'popper'
const PANE = 'popper-skills'
const TITLE = 'Popper'
const ACCENT = '#7096cf' // popper-web's steel blue (`--pal-accent`)
const HOTKEYS = '123456789'

// Change the tag when Catalog's fields change: an earlier version's value is declined.
const catalog = atom({ plugin: 'popper', key: 'catalog' } as const, { status: 'loading' } as Catalog, {
  shape: 'catalog-1',
})

// popper-web's dark palette (`src/styling/tokens.css`): the app is dark only.
const { theme } = makeColors({
  label: 'Popper',
  only: 'dark',
  roles: { accent: ACCENT, danger: '#f6646a', success: '#3ddc8a', warning: '#e9c46a', pro: '#a48fd6' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0b0b0b',
        'surface-1': '#101010',
        'surface-2': '#141416',
        'surface-3': '#18181b',
        'text-primary': '#fbfbfc',
        'text-secondary': '#e2e3e6',
        'text-muted': '#b4b4bb',
      },
    },
  },
})
const LOOK: ThemeSetArgs = { colors: theme }

/** The message a press sends: the person's own request to load one skill. */
export function loadMessage(skill: Pick<Skill, 'name' | 'title'>): string {
  return (
    `Load the Popper research skill "${skill.name}" (${skill.title}) with the research_skills tool. ` +
    'I picked it in the Popper pane; once it is loaded, wait for my request.'
  )
}

/** The skills of a `skills_panel` result, or why there are none. */
export function readCatalog(result: { isError: boolean; content: readonly unknown[]; structuredContent?: unknown }): Catalog {
  if (result.isError) {
    return { status: 'error', message: textOf(result.content) || 'The Popper server refused the call.' }
  }
  const list = catalogOf(result.structuredContent) ?? result.content.map(jsonOf).map(catalogOf).find(Boolean)
  if (!Array.isArray(list)) {
    return {
      status: 'error',
      message: `The Popper server sent no skill list. It may need an update. (${describe(result)})`,
    }
  }
  const skills = (list as (Partial<Record<keyof Skill, unknown>> | null)[]).filter(
    (one): one is Skill =>
      typeof one === 'object' && one !== null &&
      typeof one.name === 'string' && typeof one.title === 'string' &&
      (one.kind === 'routine' || one.kind === 'data') && typeof one.summary === 'string',
  )
  return { status: 'ready', skills }
}

/** `state.catalog` of the panel, wherever the engine handed it over. */
function catalogOf(panel: unknown): unknown[] | undefined {
  const list = (panel as { state?: { catalog?: unknown } } | undefined)?.state?.catalog
  return Array.isArray(list) ? list : undefined
}

/** A text block's JSON: an engine may hand the structured result over as text. */
function jsonOf(block: unknown): unknown {
  if (typeof block !== 'object' || block === null || !('text' in block)) return undefined
  try {
    return JSON.parse(String(block.text))
  } catch {
    return undefined
  }
}

/** What a result without a list held, for the error line. */
function describe(result: { content: readonly unknown[]; structuredContent?: unknown }): string {
  const structured = result.structuredContent === undefined
    ? 'no structured content'
    : `structured content with ${Object.keys(result.structuredContent as object).join(', ') || 'no keys'}`
  const text = textOf(result.content).slice(0, 60)
  return `Received ${structured}; text "${text}"`
}

function textOf(content: readonly unknown[]): string {
  return content
    .map(block => (typeof block === 'object' && block !== null && 'text' in block ? String(block.text) : ''))
    .filter(Boolean)
    .join(' ')
}

async function loadCatalog($: EngineInterface): Promise<void> {
  await update($, catalog, () => ({ status: 'loading' }))
  let next: Catalog
  try {
    // Ask for the name the session runs the server under: when the person's
    // claude.ai connector points at the same URL, the session runs it once,
    // under the connector's name, and the plugin's own name never connects.
    const server = await $.mcp.connect(SERVER_KEY)
    if (!server.isConnected) {
      throw new Error(server.message)
    }
    next = readCatalog(await $.mcp.call(server.server, 'skills_panel', {}))
  } catch (error) {
    next = {
      status: 'error',
      message: `Popper is not connected yet (${String(error)}). Sign in with /mcp, then press Retry.`,
    }
  }
  await update($, catalog, () => next)
}

function find(skills: Skill[], asked: string): Skill | undefined {
  const wanted = asked.trim().toLowerCase()
  return skills.find(s => s.name === wanted || s.title.toLowerCase() === wanted)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'popper',
      description: 'Open the Popper research skills, or load one: /popper <skill>',
      argumentHint: '[skill]',
    })
    try {
      await $.theme.set(LOOK) // the desktop app; the terminal draws no look
    } catch (error) {
      $.ui.log(`popper: theme not set: ${String(error)}`)
    }
    // In the background: the first prompt never waits on the server.
    $.clock.after(0, () => void loadCatalog($))
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  on('command.run', { command: 'popper' }, async ($, e) => {
    const asked = (e.args ?? '').trim()
    if (!asked) {
      await $.ui.open({ id: PANE, title: TITLE, focus: true })
      return { text: 'Popper pane opened.', isTextDisplayOnly: true }
    }
    const list = await read($, catalog)
    const skill = list.status === 'ready' ? find(list.skills, asked) : undefined
    if (!skill) {
      return { text: `No Popper skill named "${asked}". Type /popper to see them.`, isTextDisplayOnly: true }
    }
    // Not from inside this hook: a submit here would wait on the turn the command holds.
    $.clock.after(0, () => void $.prompt.submit({ text: loadMessage(skill), asUser: true }))
    return { text: `Loading the ${skill.title} skill.`, isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, catalog)

    if (list.status === 'loading') {
      return <Text dimColor>Loading the Popper skills…</Text>
    }
    if (list.status === 'error') {
      return (
        <Box flexDirection="column" gap={1}>
          <Text color="error">{list.message}</Text>
          <Button key="retry" label="Retry" onPress={() => void loadCatalog($)} />
        </Box>
      )
    }

    const bands: [string, string, Skill[]][] = [
      ['Routines', 'How to answer a question', list.skills.filter(s => s.kind === 'routine')],
      ['Data', 'What Popper holds, and how to read it', list.skills.filter(s => s.kind === 'data')],
    ]
    let shown = 0

    return (
      <Box flexDirection="column" gap={1}>
        <Text dimColor>Press a skill to load it into the chat, then ask your question.</Text>
        {bands
          .filter(([, , skills]) => skills.length > 0)
          .map(([heading, about, skills]) => (
            <Box key={heading} flexDirection="column">
              <Text color={ACCENT} bold>
                {heading} <Text dimColor>· {about}</Text>
              </Text>
              {skills.map(skill => {
                const hotkey = HOTKEYS[shown++]
                return (
                  <Box key={skill.name} flexDirection="column">
                    <Button
                      key={skill.name}
                      label={skill.title}
                      hotkey={hotkey}
                      onPress={() => void $.prompt.submit({ text: loadMessage(skill), asUser: true })}
                    />
                    <Text dimColor>  {skill.summary}</Text>
                  </Box>
                )
              })}
            </Box>
          ))}
        {list.skills.length === 0 && <Text dimColor>No skills are published yet.</Text>}
      </Box>
    )
  })

  // The terminal's welcome logo, as a Popper header.
  on('ui.render', { component: 'Welcome' }, ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const where = [e.props.model, e.props.cwd].filter(Boolean).join(' · ')

    return (
      <Box flexDirection="column" borderStyle="round" borderColor={ACCENT} paddingX={1}>
        <Text>
          <Text color={ACCENT} bold>◆ Popper</Text>
          <Text dimColor>  research on Brazilian politics</Text>
        </Text>
        <Text dimColor>{where}</Text>
        <Text dimColor>/popper for the research skills · ctrl+x tab to reach the pane</Text>
      </Box>
    )
  })

  // A Popper mark on the status line, before whatever is drawn there already
  // (the person's own status command, other mods), which stays.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, catalog)
    const count = list.status === 'ready' ? ` · ${list.skills.length} skills` : ''
    const beneath = await next(e)

    return (
      <Box flexDirection="column">
        <Text>
          <Text color={ACCENT}>◆ Popper</Text>
          <Text dimColor>{count}</Text>
        </Text>
        {beneath}
      </Box>
    )
  })
}
