// Popper for Claude Code.
//
// - A "Popper" pane lists the research skills the Popper server publishes. A
//   press picks a skill (or unpicks it): nothing is sent. Each skill has the
//   research agent's icon for it (icons.ts). The picks show as
//   chips above the prompt, each with a ✕ to drop it.
// - When the person sends their next message, the mod loads the picked skills
//   from the server in one `research_skills` call (with the person's sign-in;
//   references shared by several skills come once) and hands the text to the
//   model as hidden context of that message, then clears the picks it sent.
//   The skill's text never ships in this plugin: the server returns the current
//   version each time, so publishing a skill reaches everyone at once.
// - The model is never offered `research_skills` (`tool.offer`), so it cannot
//   load a skill nobody picked. The server lists that tool only to this
//   plugin's connection, which says so in a header (.mcp.json).
// - `/popper` opens the pane; `/popper <skill>` picks a skill by name.
// - The terminal's welcome logo becomes a Popper header, and the status line
//   carries a Popper mark. The desktop app gets the Popper colors.
//
// The list comes from the server's public `GET /skills` (names and summaries,
// no text), so the pane fills before the person has signed in.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, PromptOrigin, Register, ThemeSetArgs } from 'claude-code'

import type { Catalog, Skill } from '../types'
import { iconFor } from './icons'
import { makeColors } from './make-colors.js'

const SERVER_URL = 'https://congress-mcp.poppergroup.workers.dev'
export const SKILLS_URL = `${SERVER_URL}/skills`
// The server's key in this plugin's .mcp.json, and the name Claude Code runs it
// under: `plugin:<plugin>:<key>`.
const SERVER_KEY = 'popper'
export const PLUGIN_SERVER = 'plugin:popper:popper'
const SKILL_TOOL = 'research_skills'
const PANE = 'popper-skills'
const TITLE = 'Popper'
const ACCENT = '#7096cf' // Popper's steel blue
const HOTKEYS = '123456789'
// The pane's fills, from the research agent's catalog: a kind's band, a row under the pointer, a picked row.
const BAND_BG = '#1c1c1f'
const HOVER_BG = '#2a2a2e'
const PICKED_BG = '#1b2331'
const PICKED_HOVER = '#22304a'

// Change a tag when its value's fields change: an earlier version's value is declined.
const catalog = atom({ plugin: 'popper', key: 'catalog' } as const, { status: 'loading' } as Catalog, {
  shape: 'catalog-2',
})
const picked = atom({ plugin: 'popper', key: 'picked' } as const, [] as string[], { shape: 'picked-1' })

// Picks being sent with a message right now: a second message sent meanwhile
// does not carry them again.
const sending = new Set<string>()

// Popper's dark palette: the app is dark only.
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

/**
 * Whether a tool the model would be offered is Popper's skill tool, under any
 * name its server runs as (`mcp__<server>__research_skills`, the server's name
 * with other characters as `_`): the plugin's, or a Popper connector's.
 */
export function isSkillTool(tool: string): boolean {
  const match = /^mcp__(.+)__research_skills$/.exec(tool)
  return match !== null && /popper/i.test(match[1] ?? '')
}

/** The skills a `GET /skills` answer lists, or why there are none. */
export function readCatalog(status: number, body: string): Catalog {
  let data: { skills?: unknown; error?: unknown } | undefined
  try {
    data = JSON.parse(body)
  } catch {
    data = undefined
  }
  if (status !== 200) {
    const why = typeof data?.error === 'string' ? data.error : `It answered ${status}.`
    return { status: 'error', message: `The Popper server could not list the skills. ${why}` }
  }
  if (!Array.isArray(data?.skills)) {
    return { status: 'error', message: 'The Popper server sent no skill list. The plugin may need an update.' }
  }
  const skills = (data.skills as (Partial<Record<keyof Skill, unknown>> | null)[]).filter(
    (one): one is Skill =>
      typeof one === 'object' && one !== null &&
      typeof one.name === 'string' && typeof one.title === 'string' &&
      (one.kind === 'routine' || one.kind === 'data') && typeof one.summary === 'string',
  )
  return { status: 'ready', skills }
}

async function loadCatalog($: EngineInterface): Promise<void> {
  await update($, catalog, () => ({ status: 'loading' }))
  let next: Catalog
  try {
    const response = await $.http.fetch(SKILLS_URL)
    next = readCatalog(response.status, response.text)
  } catch (error) {
    next = { status: 'error', message: `The Popper server could not be reached (${String(error)}). Press Retry.` }
  }
  await update($, catalog, () => next)
}

/** The picks after a press on `name`: on, or off again. A routine replaces any other routine. */
export function toggle(skills: readonly Skill[], picks: readonly string[], name: string): string[] {
  if (picks.includes(name)) return picks.filter(one => one !== name)
  const skill = skills.find(one => one.name === name)
  if (!skill) return [...picks]
  const routines = new Set(skills.filter(one => one.kind === 'routine').map(one => one.name))
  const kept = skill.kind === 'routine' ? picks.filter(one => !routines.has(one)) : picks
  return [...kept, name]
}

function find(skills: readonly Skill[], asked: string): Skill | undefined {
  const wanted = asked.trim().toLowerCase()
  return skills.find(s => s.name === wanted || s.title.toLowerCase() === wanted)
}

function titleOf(skills: readonly Skill[], name: string): string {
  return skills.find(s => s.name === name)?.title ?? name
}

/** What the model reads beside the message for picked skills that did not load. */
export function failedContext(titles: readonly string[], reason: string): string {
  const named = titles.map(title => `"${title}"`).join(', ')
  return (
    `The user picked the Popper research skill(s) ${named} for this message, but they could not be loaded ` +
    `(${reason}). Tell the user first, so they can pick them again; do not guess what they say.`
  )
}

function textsOf(content: readonly unknown[]): string[] {
  return content
    .map(block => (typeof block === 'object' && block !== null && 'text' in block ? String(block.text) : ''))
    .filter(Boolean)
}

type Loaded = { blocks: string[]; error?: undefined } | { blocks?: undefined; error: string }

/** The picked skills' text, in the server's blocks (one context entry each), or why not. */
async function loadSkills($: EngineInterface, names: readonly string[]): Promise<Loaded> {
  const server = await $.mcp.connect(SERVER_KEY)
  if (!server.isConnected) {
    return { error: server.reason === 'auth' ? `${server.message} Sign in with /mcp.` : server.message }
  }
  if (server.server !== PLUGIN_SERVER) {
    // The same server already runs under another connection, which does not
    // carry the plugin's header, so the server will not serve skills on it.
    return {
      error:
        `Claude Code runs Popper as "${server.server}" instead of the plugin's own connection. Remove that ` +
        'connection (in /mcp, or claude.ai → Settings → Connectors), then restart Claude Code.',
    }
  }
  const result = await $.mcp.call(server.server, SKILL_TOOL, { skills: [...names] })
  const blocks = textsOf(result.content)
  if (result.isError || blocks.length === 0) {
    return { error: blocks.join(' ') || 'the Popper server sent no text' }
  }
  return { blocks }
}

/**
 * A message a person sent: typed here (the terminal's `composer`; the VS Code
 * and desktop apps may stamp `sdk` or leave it `unclassified`), through Remote
 * Control, or from Slack. Not a plugin's, a notification or another session's.
 */
function isPersons(origin: PromptOrigin): boolean {
  return ['composer', 'bridge', 'sdk', 'unclassified', 'slack-ping'].includes(origin.kind)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'popper',
      description: 'Open the Popper research skills, or pick one for your next message: /popper <skill>',
      argumentHint: '[skill]',
    })
    try {
      await $.theme.set(LOOK) // the desktop app; the terminal draws no look
    } catch (error) {
      $.ui.log(`popper: theme not set: ${String(error)}`)
    }
    // Ask again which tools the model is offered: a mod loaded mid-session is not asked otherwise.
    void $.ui.invalidate('tool.offer')
    // In the background: the first prompt never waits on the server.
    $.clock.after(0, () => void loadCatalog($))
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  // An app that connects after the session started (the desktop app, a phone)
  // gets the Popper colours then; the pane opened at the start is placed for it
  // by the engine, where that app places panes.
  on('session.attach', async ($, e, next) => {
    const attached = await next(e)
    if (e.surface !== 'terminal') {
      try {
        await $.theme.set(LOOK)
      } catch (error) {
        $.ui.log(`popper: theme not set: ${String(error)}`)
      }
    }
    return attached
  })

  on('command.run', { command: 'popper' }, async ($, e) => {
    const asked = (e.args ?? '').trim()
    if (!asked) {
      const opened = await $.ui.open({ id: PANE, title: TITLE, focus: true })
      // The pane showing is the answer; only a pane that did not show says why.
      if (opened.isPlaced) return { isTextDisplayOnly: true }
      return {
        text: `This app did not show the Popper pane (${opened.reason}). Pick a skill with /popper <skill>, for example /popper news.`,
        isTextDisplayOnly: true,
      }
    }
    const list = await read($, catalog)
    if (list.status !== 'ready') {
      const why = list.status === 'error' ? ` ${list.message}` : ''
      return { text: `The Popper skill list has not loaded yet.${why}`, isTextDisplayOnly: true }
    }
    const skill = find(list.skills, asked)
    if (!skill) {
      return { text: `No Popper skill named "${asked}". Type /popper to see them.`, isTextDisplayOnly: true }
    }
    await update($, picked, picks => (picks.includes(skill.name) ? picks : toggle(list.skills, picks, skill.name)))
    return { text: `Picked the ${skill.title} skill: it goes with your next message.`, isTextDisplayOnly: true }
  })

  // The model never sees the skill tool: only this mod calls it.
  on('tool.offer', ($, e, next) =>
    isSkillTool(e.tool) ? { isOffered: false, breakPromptCache: true } : next(e),
  ).catch(($, e, next) => (isSkillTool(e.tool) ? { isOffered: false } : next(e)))

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta || !isPersons(e.origin)) {
      return next(e)
    }
    const names = (await read($, picked)).filter(name => !sending.has(name))
    if (names.length === 0) {
      return next(e)
    }
    const list = await read($, catalog)
    const titles = names.map(name => titleOf(list.status === 'ready' ? list.skills : [], name))
    names.forEach(name => sending.add(name))
    try {
      const loaded = await loadSkills($, names)
      const context = [...(e.context ?? [])]
      if (loaded.error === undefined) {
        context.push(...loaded.blocks)
      } else {
        context.push(failedContext(titles, loaded.error))
        $.ui.toast(`Popper: ${titles.join(', ')} did not load. ${loaded.error}`)
      }
      const result = await next({ ...e, context })
      // Sent skills are in the conversation now. One that failed, or a message
      // that did not go, keeps its picks; picks changed meanwhile stand.
      if (result.drop === undefined && loaded.error === undefined) {
        await update($, picked, now => now.filter(name => !names.includes(name)))
      }
      return result
    } finally {
      names.forEach(name => sending.delete(name))
    }
  }).catch(async ($, e, next) => {
    // The message still goes, and both the person and the model hear the picks did not come with it.
    if (next.called) return next(e)
    if (e.command || e.isMeta || !isPersons(e.origin)) return next(e)
    const names = await read($, picked).catch(() => [] as string[])
    if (names.length === 0) return next(e)
    const list = await read($, catalog).catch(() => ({ status: 'loading' }) as Catalog)
    const titles = names.map(name => titleOf(list.status === 'ready' ? list.skills : [], name))
    const reason = `the Popper plugin failed: ${String(next.error)}`
    $.ui.toast(`Popper: ${titles.join(', ')} did not load. ${reason}`)
    return next({ ...e, context: [...(e.context ?? []), failedContext(titles, reason)] })
  })

  // The pane, after the research agent's catalog: a band per kind, then a row
  // per skill with its icon, title, summary and an Add button. A picked row is
  // lit in Popper's blue. The terminal draws no Svg: a coloured dot stands in.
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

    const picks = await read($, picked)
    const iconOf = (skill: Skill, isPicked: boolean) => {
      const icon = iconFor(skill, isPicked)
      if (e.surface === 'terminal') {
        return <Text color={icon.color}>●</Text>
      }
      const { Svg } = $.ui.resolve(e)
      return <Svg source={icon.source} alt={skill.kind === 'routine' ? 'Routine' : 'Data guide'} width={icon.width} height={icon.height} />
    }
    const bands: [string, string, Skill[]][] = [
      ['ROUTINES', 'How to answer a question · pick one', list.skills.filter(s => s.kind === 'routine')],
      ['DATA', 'What Popper holds, and how to read it · pick any', list.skills.filter(s => s.kind === 'data')],
    ]
    let shown = 0

    return (
      <Box flexDirection="column" gap="sm">
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" gap={1}>
          <Text dimColor>Pick skills, then type your question: they go with your next message.</Text>
          {picks.length > 0 && (
            <Button key="clear" label="Clear picks" dimColor onPress={() => void update($, picked, () => [])}>
              Clear
            </Button>
          )}
        </Box>
        {bands
          .filter(([, , skills]) => skills.length > 0)
          .map(([heading, about, skills]) => (
            <Box key={`band-${heading}`} flexDirection="column">
              <Box flexDirection="row" gap={1} paddingX="sm" paddingY="sm" backgroundColor={BAND_BG}>
                <Text bold>{heading}</Text>
                <Text dimColor>{about}</Text>
              </Box>
              {skills.map(skill => {
                const hotkey = HOTKEYS[shown++]
                const isPicked = picks.includes(skill.name)
                return (
                  <Box
                    key={`row-${skill.name}`}
                    flexDirection="row"
                    alignItems="center"
                    gap={1}
                    paddingX="sm"
                    paddingY="sm"
                    backgroundColor={isPicked ? PICKED_BG : undefined}
                    hover={{ backgroundColor: isPicked ? PICKED_HOVER : HOVER_BG }}
                  >
                    {iconOf(skill, isPicked)}
                    <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                      <Text bold color={isPicked ? ACCENT : undefined}>{skill.title}</Text>
                      <Text dimColor>{skill.summary}</Text>
                    </Box>
                    <Button
                      key={skill.name}
                      label={isPicked ? `Remove ${skill.title}` : `Add ${skill.title}`}
                      hotkey={hotkey}
                      variant={isPicked ? 'primary' : undefined}
                      onPress={() => void update($, picked, now => toggle(list.skills, now, skill.name))}
                    >
                      {isPicked ? '✓ Added' : '+ Add'}
                    </Button>
                  </Box>
                )
              })}
            </Box>
          ))}
        {list.skills.length === 0 && <Text dimColor>No skills are published yet.</Text>}
      </Box>
    )
  })

  // The picks, above the prompt, each with its icon: what goes with the next message.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const picks = await read($, picked)
    if (picks.length === 0 || e.props.hasSurvey) {
      return next(e)
    }
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, catalog)
    const skills = list.status === 'ready' ? list.skills : []
    const iconOf = (name: string) => {
      const skill = skills.find(one => one.name === name)
      if (!skill || e.surface === 'terminal') return null
      const icon = iconFor(skill)
      const { Svg } = $.ui.resolve(e)
      // Chip size: the tile at 18 px tall.
      return <Svg source={icon.source} alt={skill.title} height={18} width={Math.round((icon.width * 18) / icon.height)} />
    }

    return (
      <Box flexDirection="row" flexWrap="wrap" alignItems="center" gap={1}>
        <Text color={ACCENT}>◆ Popper skills</Text>
        {picks.map(name => (
          <Box key={`chip-${name}`} flexDirection="row" alignItems="center" gap="xs">
            {iconOf(name)}
            <Button
              key={`unpick-${name}`}
              label={`${titleOf(skills, name)} ✕`}
              onPress={() => void update($, picked, now => now.filter(one => one !== name))}
            />
          </Box>
        ))}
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
    const picks = await read($, picked)
    const count = list.status === 'ready' ? ` · ${list.skills.length} skills` : ''
    const chosen = picks.length > 0 ? ` · ${picks.length} picked` : ''
    const beneath = await next(e)

    return (
      <Box flexDirection="column">
        <Text>
          <Text color={ACCENT}>◆ Popper</Text>
          <Text dimColor>{count}{chosen}</Text>
        </Text>
        {beneath}
      </Box>
    )
  })
}
