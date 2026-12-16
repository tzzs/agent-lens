/**
 * `agl harness`: the terminal half of the shared report. The numbers themselves are
 * pinned in packages/query/test/harness.test.ts; here the contract is the output
 * shape and the honesty rule a reader sees: a signal the adapter never records is
 * printed as n/a, and `--agent` narrows the rows like every other command.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import type { AgentEvent } from '@agentlens/event-model'
import { insertEvents, migrate, openDatabase } from '@agentlens/storage'
import { runCli } from '../src/index.ts'
import type { Ctx } from '../src/context.ts'

const tmp = mkdtempSync(join(tmpdir(), 'agl-harness-'))
const dbPath = join(tmp, 'agentlens.db')
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

function ev(id: string, over: Partial<AgentEvent>): AgentEvent {
  return {
    id,
    schemaVersion: 1,
    agentId: 'claude-code',
    hostId: 'cli',
    sourceId: 'src-harness',
    sessionId: 'sess-1',
    projectId: 'proj-1',
    timestamp: 1_700_000_000_000,
    type: 'message.assistant',
    usageSource: 'missing',
    status: 'ok',
    rawSeq: 0,
    rawOffset: 0,
    ...over,
  }
}

async function run(...argv: string[]): Promise<string> {
  const lines: string[] = []
  const ctx: Ctx = {
    argv: [...argv, '--db', dbPath],
    out: (l) => lines.push(l),
    err: (l) => lines.push(l),
    homedir: tmp,
    env: {},
    now: () => 1_700_000_100_000,
    interactive: false,
  }
  await runCli(ctx)
  return lines.join('\n')
}

describe('agl harness', () => {
  {
    const db = openDatabase(dbPath)
    migrate(db)
    insertEvents(db, [
      ev('h1', { timestamp: 1_700_000_000_000 }),
      ev('h2', { timestamp: 1_700_000_004_000 }),
      ev('h3', { type: 'tool.result', timestamp: 1_700_000_002_000, capability: { type: 'tool', name: 'Read' }, durationMs: 250 }),
      ev('h4', { type: 'hook.fire', timestamp: 1_700_000_003_000, capability: { type: 'hook', name: 'PostToolUse' }, status: 'error' }),
      ev('h5', { agentId: 'pi', hostId: 'pi', sessionId: 'sess-pi', type: 'generation.end', timestamp: 1_700_000_005_000 }),
    ])
    db.close()
  }

  it('prints both tables and names the signals with no data', async () => {
    const out = await run('harness')
    expect(out).toContain('Performance')
    expect(out).toContain('Reliability')
    expect(out).toContain('claude-code')
    expect(out).toContain('pi')
    // pi has almost no signals: its coverage cell must name them, not print zeros.
    expect(out).toMatch(/pi\s+n\/a/)
    expect(out).toContain('tool-latency')
  })

  it('narrows to one agent with --agent', async () => {
    const out = await run('harness', '--agent', 'pi')
    expect(out).toContain('pi')
    expect(out).not.toContain('claude-code')
  })
})
