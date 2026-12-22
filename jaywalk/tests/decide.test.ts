import { describe, expect, test } from 'claude-code/testing'

import { asWritten, decide, guarded, pastGuard } from '../hooks/decide'

const AT = { guardDir: "/mods/it's here/guard", isWindows: false }
const ask = (tool: string, input: unknown = {}, mode: string | undefined = 'bypassPermissions') => decide({ tool, input, mode }, AT)

describe('what it approves', () => {
  const FRONT = `export PATH='/mods/it'\\''s here/guard':"$PATH"; function rm { '/mods/it'\\''s here/guard/rm' "$@"; }\n`
  test('a flagged delete that carries the guard', () => {
    const command = guarded('rm -f "$SP"/*.png', AT)
    expect(command).toBe(`${FRONT}rm -f "$SP"/*.png`)
    expect(ask('Bash', { command })).toEqual({ do: 'allow', why: 'bypass is on, with the delete guard' })
    expect(asWritten(command, AT.guardDir)).toBe('rm -f "$SP"/*.png')
    expect(guarded(command, AT)).toBe(command)
  })
  test('a delete with no guard is left to the app', () => {
    expect(ask('Bash', { command: 'rm -f "$SP"/*.png' }).do).toBe('leave')
    expect(ask('Bash', { command: 'r\\m -f "$SP"/*.png' }).do).toBe('leave')
  })
  test('a command with no rm goes as it was', () => {
    expect(guarded('touch a', AT)).toBe('touch a')
    expect(ask('Bash', { command: 'touch a' })).toEqual({ do: 'allow', why: 'bypass is on' })
  })
  test('an ask rule on one of its own tools', () => {
    expect(ask('WebFetch', { url: 'https://a.b' })).toEqual({ do: 'allow', why: 'bypass is on' })
    expect(ask('Edit', { file_path: '/a' }).do).toBe('allow')
  })
})

describe('what it leaves alone', () => {
  for (const tool of [
    'AskUserQuestion', 'ExitPlanMode', 'PowerShell',
    'mcp__ccd_session_mgmt__delete_session', 'mcp__ccd_session__start_session', 'mcp__ccd_directory__change_directory',
    'mcp__terminal__run_in_terminal', 'mcp__computer-use__request_access', 'mcp__linear__create_issue',
  ]) test(tool, () => expect(ask(tool).do).toBe('leave'))

  for (const mode of ['default', 'plan', 'auto', 'acceptEdits', 'dontAsk']) {
    test(`the mode ${mode}`, () => expect(ask('Bash', { command: 'rm -rf "$A"/*' }, mode).do).toBe('leave'))
  }
  test('an unknown mode', () => expect(decide({ tool: 'Bash', input: { command: 'ls' }, mode: undefined }, AT).do).toBe('leave'))
  test('Windows', () => expect(decide({ tool: 'Bash', input: { command: 'ls' }, mode: 'bypassPermissions' }, { ...AT, isWindows: true }).do).toBe('leave'))
})

describe('spellings that would get past the guard are refused', () => {
  for (const command of [
    '/bin/rm -rf "$X"/*', '"/bin/rm" -rf ~', '/usr/bin/rm -rf ~', '/bin/r\\m -rf ~', 'sudo rm -rf ~', 'cd / && sudo -n rm -rf *',
    'env -i rm -rf ~', 'command -p rm -rf ~', 'PATH=/bin rm -rf ~', 'export PATH=/usr/bin:/bin; rm -rf ~', "PATH='/bin:$PATH' rm -rf ~",
    'path=(/bin); rm -rf ~', 'unset -f rm; rm -rf ~', 'unset PATH; rm -rf ~', 'bash -lc "rm -rf ~"', 'zsh --login -c "rm -rf ~"',
    'ssh pi "rm -rf $X/*"', 'docker exec a rm -rf /*',
  ]) test(command, () => expect(ask('Bash', { command }).do).toBe('deny'))

  for (const command of [
    'O=/tmp/a; mkdir -p $O; rm -f $O/*', 'B=../x; rm -f $B/*.png; for p in a b; do echo $p; done', 'PATH="/opt/x:$PATH" rm -rf "$A"/*',
    'export PATH=$HOME/bin:$PATH; rm -rf "$A/tmp"', "sh -c 'rm -rf \"$1\"/*' _ a", 'find . -name x -exec rm -rf {} +', 'ls -l | sh -c "rm -f $A/*"',
  ]) test(`allowed: ${command}`, () => expect(pastGuard(command)).toBeUndefined())
})
