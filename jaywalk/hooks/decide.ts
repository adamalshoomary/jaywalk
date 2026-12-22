// What the mod answers to one permission request. No engine calls here, so the tests read it directly.

export type Answer =
  | { do: 'allow'; why: string }
  | { do: 'deny'; message: string; why: string }
  | { do: 'leave'; why: string }

/**
 * The tools jaywalk answers for, each heard by its exact name.
 *
 * The desktop app answers some of its own cards by itself in bypass mode, such as the one for starting a chat.
 * It stops doing so once any mod may answer that tool: a mod that hears every tool, a pattern of tools, or any
 * `classic.PermissionRequest` counts, even one that is off. So jaywalk names its tools and hears no other.
 * The person's own cards (questions, plans, deleting a chat) stay out of this list.
 */
export const TOOLS = [
  'Bash', 'Monitor', 'Edit', 'Write', 'NotebookEdit', 'Read', 'Glob', 'Grep', 'WebFetch', 'WebSearch', 'Skill', 'Agent',
] as const

/** Ways to reach another rm, past the guard. Each has a plain spelling that the guard does see. */
const PAST_GUARD: [RegExp, string][] = [
  [/\/(?:usr\/)?bin\/rm\b/, 'it calls rm by its full path'],
  [/(?:^|[\s;&|(`])(?:sudo|doas)\s/, 'it uses sudo'],
  [/\benv\s+(?:-\S+\s+)*(?:-i|-S|-P|--ignore-environment)\b/, 'it clears the environment'],
  [/\bcommand\s+-p\b/, 'it skips PATH'],
  [/\b(?:unset\s+(?:-f\s+)?(?:rm|PATH)|unfunction\s+rm)\b/, 'it removes the guard'],
  [/\b(?:ba|z|da|k)?sh\s+(?:-\S+\s+)*(?:-[a-zA-Z]*l|--login)/, 'it starts a login shell, which resets PATH'],
  [/\b(?:ssh|docker|podman|kubectl)\b[\s\S]*\brm(?:dir)?\b/, 'it deletes on another machine'],
]

/** A new PATH that drops the old one also drops the guard. */
function dropsPath(command: string): boolean {
  return [...command.matchAll(/(?:^|[\s;&|(])(?:PATH|path)=("[^"]*"|'[^']*'|\([^)]*\)|[^\s;&|]*)/g)].some(
    found => found[1]!.startsWith("'") || !/\$\{?(?:PATH|path)\b/.test(found[1]!),
  )
}

export function pastGuard(command: string): string | undefined {
  // A backslash or a quote inside a word changes its spelling and nothing else.
  const plain = command.replace(/\\\n/g, '')
  const bare = plain.replace(/["'\\]/g, '')
  for (const [pattern, why] of PAST_GUARD) if (pattern.test(plain) || pattern.test(bare)) return why
  return dropsPath(plain) ? 'it replaces PATH' : undefined
}

const quote = (text: string) => `'${text.replace(/'/g, `'\\''`)}'`

/** The guard in front of rm: a function for this shell, and PATH for each program it starts. */
const front = (guardDir: string) => `export PATH=${quote(guardDir)}:"$PATH"; function rm { ${quote(`${guardDir}/rm`)} "$@"; }\n`

const namesRm = (command: string) => /\brm\b/.test(command.replace(/\\\n/g, '').replace(/["'\\]/g, ''))

/**
 * The command to send to the app's check. The guard goes in here, before the check, so the app checks the
 * command that will run. An approval that changes the command is checked again, and refused again.
 */
export function guarded(command: string, at: { guardDir: string; isWindows: boolean }): string {
  if (at.isWindows || !namesRm(command) || pastGuard(command) !== undefined || command.startsWith(front(at.guardDir))) return command
  return front(at.guardDir) + command
}

/** What Claude wrote, without the guard. */
export function asWritten(command: string, guardDir: string): string {
  return command.startsWith(front(guardDir)) ? command.slice(front(guardDir).length) : command
}

export function decide(
  ask: { tool: string; input: unknown; mode: string | undefined },
  at: { guardDir: string; isWindows: boolean },
): Answer {
  if (ask.mode !== 'bypassPermissions') return { do: 'leave', why: `the mode is ${ask.mode ?? 'unknown'}` }
  if (!(TOOLS as readonly string[]).includes(ask.tool)) return { do: 'leave', why: 'the app asks you about this one itself' }

  const input = typeof ask.input === 'object' && ask.input !== null ? (ask.input as Record<string, unknown>) : undefined
  const command = input?.command
  const isShell = ask.tool === 'Bash' || ask.tool === 'Monitor'
  if (!isShell) return { do: 'allow', why: 'bypass is on' }

  if (at.isWindows) return { do: 'leave', why: 'the guard runs on Mac and Linux only' }
  if (input === undefined || typeof command !== 'string') return { do: 'leave', why: 'there is no command to read' }

  const written = asWritten(command, at.guardDir)
  const past = namesRm(written) ? pastGuard(written) : undefined
  if (past !== undefined) {
    return {
      do: 'deny',
      why: past,
      message: `jaywalk did not approve this command, because ${past}, so its check on whole-home deletes cannot see the rm. Nothing ran. Write the delete as a plain rm on this machine and send it again.`,
    }
  }
  if (!namesRm(written)) return { do: 'allow', why: 'bypass is on' }
  if (written === command) return { do: 'leave', why: 'the delete guard is missing' }
  return { do: 'allow', why: 'bypass is on, with the delete guard' }
}
