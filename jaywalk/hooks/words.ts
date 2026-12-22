import type { Asked } from '../types'

// The words jaywalk shows: what each request was, and the answer to /jaywalk.

const LONG = 90
const short = (text: string) => {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > LONG ? `${line.slice(0, LONG - 1).trimEnd()}…` : line
}
const fileName = (path: string) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path

/** What a call does, in plain words. */
export function describe(tool: string, input: unknown): string {
  const fields = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const text = (name: string) => (typeof fields[name] === 'string' && fields[name] !== '' ? (fields[name] as string) : undefined)
  const command = text('command')
  if (command !== undefined) return short(text('description') ?? command)
  const path = text('file_path') ?? text('notebook_path')
  if (path !== undefined) return short(`${tool === 'Read' ? 'Read' : tool === 'Write' ? 'Write' : 'Edit'} ${fileName(path)}`)
  const url = text('url')
  if (url !== undefined) return short(`Open ${/^[a-z]+:\/\/([^/?#]+)/i.exec(url)?.[1] ?? url}`)
  const mcp = /^mcp__(.+?)__(.+)$/.exec(tool)
  if (mcp !== null) return short(`${mcp[2]!.replace(/[_-]+/g, ' ')} (${mcp[1]!.replace(/^plugin_/, '').replace(/[_-]+/g, ' ')})`)
  return tool
}

const CANNOT = [
  'What it leaves to you:',
  '- Claude\'s questions to you, and plans',
  '- cards that need your own click, such as deleting a chat',
  '- connector tools, if one of your own rules asks about them',
  '- the Chrome extension\'s own window',
  '- your deny rules, which still hold',
  '- a delete of your whole home folder or disk, which it stops',
  '- every shell command on Windows',
  'It does nothing on a Team or Enterprise login.',
]

/** The answer to /jaywalk with no word after it. */
export function helpText(isOn: boolean, mode: string, asked: readonly Asked[]): string {
  const isWaiting = isOn && mode !== '' && mode !== 'bypassPermissions'
  const state = !isOn ? 'jaywalk is off in this chat.' : isWaiting ? 'jaywalk is on, and waiting. Switch this chat to Bypass permissions.' : 'jaywalk is on in this chat.'
  const said = { approved: 'Approved', stopped: 'Stopped', left: 'Left to you' }
  const list = asked.map(one => `- ${said[one.answer]}: ${one.what}${one.why === '' ? '' : ` (${one.why})`}`)
  return [state, '', ...(list.length === 0 ? ['It has approved nothing here yet.'] : [`In this chat, ${asked.filter(one => one.answer === 'approved').length} approved:`, ...list]), '', ...CANNOT].join('\n')
}
