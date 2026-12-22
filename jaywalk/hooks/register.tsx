import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Asked } from '../types'
import { TOOLS, asWritten, decide, guarded } from './decide'
import { CLAY, ROW_H, ROW_W, WALK_MS, crossing } from './icons'
import { checkSoon, registerUpdate } from './update'
import { describe, helpText } from './words'

// jaywalk: approves what bypass permissions still stops for.
//
// It is off in every chat until the person clicks the small person under the
// prompt or types /jaywalk on. While on, and only in a chat in bypass mode, it
// answers each permission request the app raises. A delete goes through
// guard/rm, which refuses the whole home folder and the whole disk. As it
// approves something, the person walks through Claude's working row.

const NAME = 'jaywalk'
const BYPASS = 'bypassPermissions'
const isOn = atom({ plugin: 'jaywalk', key: 'on' } as const, false)
const asked = atom({ plugin: 'jaywalk', key: 'asked' } as const, [])
const lastMode = atom({ plugin: 'jaywalk', key: 'mode' } as const, '')
const engineMode = { plugin: 'engine', key: 'mode' } as const

/** Who may switch it: the person at the app or on their phone. A plugin, a schedule or another chat may not. */
const PERSON = new Set(['composer', 'bridge', 'sdk'])
/** How many requests the chat remembers. */
const KEEP = 200

const place = ($: EngineInterface) => ({ guardDir: `${$.plugin.root}/guard`, isWindows: /^[A-Za-z]:|\\/.test($.plugin.root) })

/** The chat's permission mode, or '' when nothing has said yet. */
async function modeOf($: EngineInterface): Promise<string> {
  const { value } = await $.state.get(engineMode)
  return value ?? (await read($, lastMode))
}

/** When the person last set off, and how many times. */
let setOff = -Infinity
let walks = 0

/** Whether the person is on the way; a clock set back counts as no. */
const isWalking = (now: number) => now >= setOff && now - setOff < WALK_MS

/** Sends the person through the working row. One who is on the way already is left to finish. */
async function walk($: EngineInterface) {
  const now = await $.clock.now()
  if (isWalking(now)) return
  setOff = now
  walks += 1
  $.ui.invalidate('ui.render')
  $.clock.after(WALK_MS + 10, () => $.ui.invalidate('ui.render'))
}

/**
 * The person on the button: head, arms and two legs mid-step. The footer keeps text and its colour and
 * drops any drawing, so this is a letter with a dot (U+019B, U+0307), set bold.
 */
const PERSON_SIGN = '\u{19B}\u{307}'
/** Cells across the chat below which the footer has no room for the long words. A full window is 98, half of one 49. */
const ROOMY = 80

/** The word after the person or the name. On the desktop the person's colour says on or off, so only a wait needs words. */
function buttonWord(surface: string, active: boolean, isWaiting: boolean, columns: number | undefined): string {
  if (!active) return ''
  if (!isWaiting) return surface === 'desktop' ? '' : ' on'
  return surface !== 'desktop' || (columns !== undefined && columns >= ROOMY) ? ' needs bypass' : ''
}

async function turn($: EngineInterface, on: boolean): Promise<string> {
  await update($, isOn, () => on)
  if (!on) return 'jaywalk is off in this chat.'
  const mode = await modeOf($)
  if (mode !== '' && mode !== BYPASS) return 'jaywalk is on, and waiting. Switch this chat to Bypass permissions.'
  return 'jaywalk is on in this chat. It still stops a delete of your whole home folder or disk.'
}

export const register: Register = on => {
  registerUpdate(on)

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: NAME,
      description: 'Approve what bypass permissions still stops for, in this chat',
      argumentHint: 'on|off',
    })
    checkSoon($)
    return next(e)
  })

  on('command.run', { command: NAME }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    if (word === 'on' || word === 'off') {
      if (word === 'on' && !PERSON.has(e.origin.kind)) return { text: 'Only you can turn jaywalk on. Click the small person under the prompt, or type /jaywalk on yourself.' }
      return { text: await turn($, word === 'on') }
    }
    return { text: helpText(await read($, isOn), await modeOf($), await read($, asked)) }
  })

  on('classic.UserPromptSubmit', async ($, e, next) => {
    if (e.permission_mode) await update($, lastMode, () => e.permission_mode ?? '')
    return next(e)
  })

  // The guard goes in before the app's check, so an approval later changes nothing and is not checked twice.
  on('tool.call', async ($, e, next) => {
    if (!(await read($, isOn))) return next(e)
    if ((e.tool !== 'Bash' && e.tool !== 'Monitor') || !('command' in e) || typeof e.command !== 'string') return next(e)
    const command = guarded(e.command, place($))
    return next(command === e.command ? e : ({ ...e, command } as typeof e))
  }).catch(($, e, next) => next(e)) // With no guard in place, the mod does not approve an rm.

  // The one place that approves: the app's own verdict, where that verdict is "ask". A deny stays a deny.
  // Each tool is named, so the app still answers its own cards, such as the one for starting a chat.
  for (const tool of TOOLS) {
    on('tool.check', { tool }, async ($, e, next) => {
      const verdict = await next(e)
      // With no id this is another mod's question about a call, and nothing is about to run.
      if (verdict.decision !== 'ask' || e.tool_use_id === undefined) return verdict
      if (!(await read($, isOn))) return verdict
      const mode = await modeOf($)
      if (mode !== BYPASS) return verdict
      const at = place($)
      const answer = decide({ tool: e.tool, input: e.input, mode }, at)
      const command = (e.input as { command?: unknown } | null)?.command
      const input = typeof command === 'string' ? { ...(e.input as object), command: asWritten(command, at.guardDir) } : e.input
      const one: Asked = {
        what: describe(e.tool, input),
        answer: answer.do === 'allow' ? 'approved' : answer.do === 'deny' ? 'stopped' : 'left',
        why: answer.do === 'allow' ? '' : answer.why,
      }
      await update($, asked, list => [...list, one].slice(-KEEP), { lasts: 'transcript' })
      if (answer.do === 'leave') return verdict
      if (answer.do === 'deny') return { decision: 'deny', reason: answer.message }
      void walk($).catch(() => undefined) // The drawing never holds up or changes an answer.
      return { decision: 'allow' }
    }).catch(($, e, next) => next(e)) // On a fault the app decides, as it does without the mod.
  }

  // The button under the prompt: in the footer's grey, as sleepwalk's moon is, and in the walker's clay while jaywalk approves.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    const [active, mode, rest] = await Promise.all([read($, isOn), modeOf($), next(e)])
    const { Box, Button, Text } = $.ui.resolve(e)
    const isWaiting = active && mode !== '' && mode !== BYPASS
    const word = buttonWord(e.surface, active, isWaiting, e.viewport?.columns)
    const press = async () => {
      $.ui.toast(await turn($, !active))
    }
    return (
      <Box flexDirection="row" alignItems="center" gap="xs">
        {rest}
        {e.surface === 'desktop' ? (
          <Button key="switch" label={`${NAME}${active ? (isWaiting ? ' needs bypass' : ' on') : ''}`} plain onPress={press}>
            {active && !isWaiting ? <Text bold color={CLAY}>{PERSON_SIGN}</Text> : <Text bold>{PERSON_SIGN}</Text>}
            {word}
          </Button>
        ) : (
          <Button key="switch" label={`${NAME}${word}`} plain onPress={press} />
        )}
      </Box>
    )
  })

  // The working row is the one row whose icon a mod may replace: under a finished row's title a drawing
  // gets a line of its own. The person takes the place of the app's mark, and hands back to it.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (!isWalking(await $.clock.now())) return next(e)
    const els = $.ui.resolve(e)
    const { Box, Text } = els
    const Svg = 'Svg' in els ? els.Svg : undefined
    if (e.surface !== 'desktop' || Svg === undefined) return next(e)
    return (
      <Box flexDirection="row" alignItems="center">
        <Svg key={`person-${walks}`} source={crossing} alt="Approved by jaywalk" width={ROW_W} height={ROW_H} isInteractive />
        <Text key="words">{e.props.message ?? e.props.word}</Text>
      </Box>
    )
  })
}
