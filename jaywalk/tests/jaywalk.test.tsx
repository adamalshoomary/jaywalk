import type { On } from 'claude-code'
import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { CLAY, WALK_MS, crossing } from '../hooks/icons'
import { TOOLS } from '../hooks/decide'
import { register } from '../hooks/register'
import { describe as plain, helpText } from '../hooks/words'

// The hooks below stand for the engine: its check asks about every call, and a call that runs was approved.

const NAME = 'jaywalk'
const CHIP = { plugin: NAME, component: 'SessionMode', props: { modes: [] } } as const

function world(on: On, mode = 'bypassPermissions') {
  const w = { mode, toasts: [] as string[], seen: [] as string[], checked: [] as string[], ran: [] as boolean[], said: [] as string[] }
  const clock = mock.clock(on, { now: 1_000_000 })
  mock.store(on)
  mock.env(on, { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' })
  on('command.register', () => ({ value: { command: NAME } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', (_, e) => {
    w.toasts.push(e.text)
    return { value: undefined }
  })
  on('state.get', { plugin: 'engine', key: 'mode' }, () => ({ value: { value: w.mode, version: 1 } }))
  return { ...w, w, clock }
}

const start = ($: Engine) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const type = async ($: Engine, args: string, kind: 'composer' | 'peer' = 'composer') =>
  (await $.command.run({ command: NAME, args, origin: { kind }, presentation: { isFullscreen: false, columns: 80 } })).text ?? ''

/** Runs one call, and keeps whether it ran and what Claude was told. */
async function call($: Engine, w: ReturnType<typeof world>['w'], input: Record<string, unknown> & { tool: string }, mode = 'bypassPermissions') {
  w.mode = mode
  const before = w.seen.length
  const result = await $.tool.call(input as never).catch((error: unknown) => ({ deny: String(error) }))
  w.ran.push(w.seen.length > before)
  w.said.push(JSON.stringify(result))
}
/** The bottom of each call: the app's check asks, and a call that gets a yes runs. */
function asks(on: On, w: ReturnType<typeof world>['w'], decision: 'ask' | 'deny' = 'ask') {
  on('tool.check', (_, e) => {
    w.checked.push((e.input as { command?: string }).command ?? '')
    return { decision }
  })
  on('tool.run', (_, e) => {
    w.seen.push((e as { command?: string }).command ?? '')
    return { result: 'ran' }
  })
}

const chip = ($: Engine, surface: 'desktop' | 'terminal' = 'desktop', columns = 140) =>
  $.ui.mount({ ...CHIP, surface, requestId: `mode-${columns}`, viewport: { columns, rows: 50 } })

const workingRow = ($: Engine, surface: 'desktop' | 'terminal' = 'desktop') =>
  $.ui.mount({
    plugin: NAME,
    surface,
    component: 'Spinner',
    requestId: 'main',
    props: { word: 'Clearing the scratch folder', message: null, suffix: '…', mode: 'tool-use' },
  })

function draws(on: On) {
  on('ui.render', { component: 'ToolUse' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>row</Text>
  })
  on('ui.render', { component: 'ToolGroup' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>group</Text>
  })
  on('ui.render', { component: 'SessionMode' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.modes.join(' ')}</Text>
  })
}

/** The words a button shows, its children read in order. */
const shown = (one: unknown): string => {
  if (typeof one === 'string') return one
  const { children, props } = (one ?? {}) as { children?: unknown[]; props?: { children?: unknown[] } }
  return [children ?? props?.children ?? []].flat().map(shown).join('')
}

describe('the switch', () => {
  test('off after install: every request goes to the app, and the command is untouched', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    await start($)
    await call($, w, { tool: 'Bash', command: 'rm -f "$A"/*' })
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    expect(w.ran).toEqual([false, false])
    expect(w.checked[0]).toBe('rm -f "$A"/*')
    expect(await type($, '')).toContain('It has approved nothing here yet.')
  })

  test('one click turns it on, and one click turns it off', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    draws(on)
    await start($)
    const ui = await chip($)
    const colour = async () => (await ui.find({ type: 'Text', text: 'ƛ̇' }))?.props.color
    expect(await colour()).toBeUndefined()
    expect(shown(await ui.find({ key: 'switch' }))).toBe('ƛ̇')
    await ui.press({ key: 'switch' })
    expect(shown(await ui.find({ key: 'switch' }))).toBe('ƛ̇')
    expect(await colour()).toBe(CLAY)
    expect((await ui.find({ key: 'switch' }))?.props.label).toBe('jaywalk on')
    expect(w.toasts[0]).toContain('is on in this chat. It still stops a delete of your whole home folder')
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    await ui.press({ key: 'switch' })
    expect(shown(await ui.find({ key: 'switch' }))).toBe('ƛ̇')
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    expect(await colour()).toBeUndefined()
    expect(w.ran).toEqual([true, false])
  })

  test('another chat cannot turn it on, and can turn it off', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    await start($)
    expect(await type($, 'on', 'peer')).toContain('Only you can turn jaywalk on')
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    expect(w.ran).toEqual([false])
    await type($, 'on')
    await type($, 'off', 'peer')
    expect(await type($, '')).toContain('jaywalk is off in this chat.')
  })

  test('the button says so when the chat is not in bypass mode, and nothing is approved', async ($, on) => {
    const { w } = world(on)
    w.mode = 'acceptEdits'
    asks(on, w)
    draws(on)
    await start($)
    const ui = await chip($)
    await ui.press({ key: 'switch' })
    expect(shown(await ui.find({ key: 'switch' }))).toBe('ƛ̇ needs bypass')
    expect((await ui.find({ type: 'Text', text: 'ƛ̇' }))?.props.color).toBeUndefined()
    expect(w.toasts[0]).toContain('Switch this chat to Bypass permissions')
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' }, 'acceptEdits')
    expect(w.ran).toEqual([false])
  })

  test('in a small window the button is the person alone', async ($, on) => {
    const { w } = world(on)
    draws(on)
    await start($)
    const ui = await chip($, 'desktop', 70)
    expect(shown(await ui.find({ key: 'switch' }))).toBe('ƛ̇')
    await ui.press({ key: 'switch' })
    expect(shown(await ui.find({ key: 'switch' }))).toBe('ƛ̇')
    w.mode = 'acceptEdits'
    const waiting = await chip($, 'desktop', 49)
    expect(shown(await waiting.find({ key: 'switch' }))).toBe('ƛ̇')
  })

  test('the terminal gets the same button in words', async ($, on) => {
    const { w } = world(on)
    draws(on)
    await start($)
    const ui = await chip($, 'terminal')
    await ui.press({ key: 'switch' })
    expect((await ui.find({ key: 'switch' }))?.props.label).toBe('jaywalk on')
    expect(w.toasts).toHaveLength(1)
  })
})

describe('what it answers while on', () => {
  test('a delete gets the guard before the check, then a yes with nothing changed', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    await start($)
    await type($, 'on')
    await call($, w, { tool: 'Bash', command: 'rm -f "$A"/*', description: 'Delete old screenshots' })
    expect(w.checked[0]).toMatch(/guard\/rm' "\$@"; }\nrm -f "\$A"\/\*$/)
    expect(w.seen).toEqual(w.checked)
    expect(await type($, '')).toContain('- Approved: Delete old screenshots')
  })

  test('a delete that would get past the guard is stopped, and Claude is told how to write it', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    await start($)
    await type($, 'on')
    await call($, w, { tool: 'Bash', command: 'sudo rm -rf ~' })
    expect(w.ran).toEqual([false])
    expect(w.said[0]).toContain('Nothing ran.')
    expect(await type($, '')).toContain('- Stopped: sudo rm -rf ~ (it uses sudo)')
  })

  // The app answers its own card for a new chat in bypass mode, and stops doing so once a mod may answer that tool.
  test('it never touches a question, a plan, or a card of the app', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    await start($)
    await type($, 'on')
    for (const tool of ['AskUserQuestion', 'ExitPlanMode', 'mcp__ccd_session__start_session', 'mcp__ccd_session_mgmt__delete_session']) {
      await call($, w, { tool })
    }
    expect(w.ran).not.toContain(true)
    expect(await type($, '')).toContain('It has approved nothing here yet.')
  })

  test('it listens to its own tools by exact name, and to no permission request', async () => {
    const heard: { event: string; tool: unknown }[] = []
    const on = (event: string, matcher: unknown) => {
      heard.push({ event, tool: typeof matcher === 'object' ? (matcher as { tool?: unknown }).tool : undefined })
      return { catch: () => undefined }
    }
    register(on as never, {} as never)
    expect(heard.filter(one => one.event === 'classic.PermissionRequest' || one.event === 'tool.judge')).toEqual([])
    expect(heard.filter(one => one.event === 'tool.check').map(one => one.tool)).toEqual([...TOOLS])
  })

  test('a deny rule still holds', async ($, on) => {
    const { w } = world(on)
    asks(on, w, 'deny')
    await start($)
    await type($, 'on')
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    expect(w.ran).toEqual([false])
    expect(await type($, '')).toContain('It has approved nothing here yet.')
  })

  test('a question another mod asks about a call is not an approval', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    await start($)
    await type($, 'on')
    expect((await $.tool.check({ tool: 'WebFetch', input: { url: 'https://a.b', prompt: 'x' } })).decision).toBe('ask')
    expect(await type($, '')).toContain('It has approved nothing here yet.')
  })
})

describe('the person in the working row', () => {
  test('walks through once as jaywalk approves something, then the app has its own row back', async ($, on) => {
    const { w, clock } = world(on)
    asks(on, w)
    draws(on)
    await start($)
    await type($, 'on')
    await clock.advance(60_000) // Clear of the walks in the tests above.
    const ui = await workingRow($)
    expect(await ui.find({ type: 'Svg' })).toBeUndefined()
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    expect((await ui.find({ type: 'Svg' }))?.props.source).toBe(crossing)
    expect(await ui.find({ type: 'Text', text: 'Clearing the scratch folder' })).toBeDefined()
    // A second approval on the way does not send a second person.
    await clock.advance(1000)
    await call($, w, { tool: 'WebFetch', url: 'https://a.c', prompt: 'x' })
    await clock.advance(WALK_MS - 900)
    expect(await ui.find({ type: 'Svg' })).toBeUndefined()
    await call($, w, { tool: 'WebFetch', url: 'https://a.d', prompt: 'x' })
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
  })

  test('stays away while jaywalk is off, and when it leaves a question to the person', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    draws(on)
    await start($)
    const ui = await workingRow($)
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    expect(await ui.find({ type: 'Svg' })).toBeUndefined()
    await type($, 'on')
    await call($, w, { tool: 'AskUserQuestion' })
    expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  })

  test('the terminal keeps its own row', async ($, on) => {
    const { w } = world(on)
    asks(on, w)
    draws(on)
    await start($)
    await type($, 'on')
    await call($, w, { tool: 'WebFetch', url: 'https://a.b', prompt: 'x' })
    expect(await (await workingRow($, 'terminal')).find({ key: 'words' })).toBeUndefined()
  })
})

describe('the words', () => {
  for (const [tool, input, words] of [
    ['Bash', { command: 'touch a' }, 'touch a'],
    ['Edit', { file_path: '/a/b/settings.json' }, 'Edit settings.json'],
    ['WebFetch', { url: 'https://example.com/a?b=c' }, 'Open example.com'],
    ['mcp__linear__create_issue', {}, 'create issue (linear)'],
    ['Skill', null, 'Skill'],
  ] as const) test(words, () => expect(plain(tool, input)).toBe(words))

  test('it says what it leaves alone, and about Team and Enterprise', () => {
    const text = helpText(true, 'bypassPermissions', [])
    expect(text).toContain('your deny rules')
    expect(text).toContain('Team or Enterprise')
  })
})
