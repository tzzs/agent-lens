/**
 * Harness metrics over hand-built event logs, one shape per adapter family:
 * Claude Code (turns, tools with status and latency, errors, compaction, model
 * switch), Codex (turns, an aborted turn, no session.end, no tool latency),
 * OpenCode (session.end, a hook failure, a retry marker) and Pi (almost no
 * signals at all). The last one is the point: its missing signals must read as
 * no-data, never as measured zeros.
 */
import { describe, expect, it } from 'vitest'
import type { DatabaseSync } from 'node:sqlite'
import type { AgentEvent, Usage } from '@agentlens/event-model'
import { insertEvents, migrate, openDatabase } from '@agentlens/storage'
import { harnessReport, missingSignals } from '@agentlens/query'
import { hexSeed } from './fixtures.ts'

const usage = (input: number): Usage => ({
  inputTokens: input,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  reasoningTokens: 0,
})

const ev = (agentId: string, sessionId: string, overrides: Partial<AgentEvent> = {}, seed?: string): AgentEvent =>
  hexSeed({ agentId, hostId: agentId, sessionId, ...overrides }, seed ?? `${agentId}:${sessionId}:${JSON.stringify(overrides)}`)

function seeded(events: AgentEvent[]): DatabaseSync {
  const db = openDatabase(':memory:')
  migrate(db)
  insertEvents(db, events)
  return db
}

const CLAUDE = 'claude-code'
const S1 = 'session-claude'

function claudeEvents(): AgentEvent[] {
  return [
    // Three turns: gaps 3000 then 6000.
    ev(CLAUDE, S1, { type: 'message.assistant', timestamp: 1_000, requestId: 'r1', usage: usage(100), model: { provider: 'anthropic', name: 'm-a' } }, 'c1'),
    ev(CLAUDE, S1, { type: 'message.assistant', timestamp: 4_000, requestId: 'r1', usage: usage(100), model: { provider: 'anthropic', name: 'm-a' } }, 'c2'),
    ev(CLAUDE, S1, { type: 'message.assistant', timestamp: 10_000, requestId: 'r2', usage: usage(300), model: { provider: 'anthropic', name: 'm-b' } }, 'c3'),
    // Tools: one ok with latency, one error with latency, one unknown status without.
    ev(CLAUDE, S1, { type: 'tool.result', timestamp: 1_500, capability: { type: 'tool', name: 'Read' }, durationMs: 100, status: 'ok' }, 'c4'),
    ev(CLAUDE, S1, { type: 'tool.result', timestamp: 5_000, capability: { type: 'tool', name: 'Bash' }, durationMs: 300, status: 'error' }, 'c5'),
    ev(CLAUDE, S1, { type: 'tool.result', timestamp: 6_000, capability: { type: 'tool', name: 'Grep' }, durationMs: null, status: 'unknown' }, 'c6'),
    ev(CLAUDE, S1, { type: 'error', subtype: 'api_error', timestamp: 7_000, status: 'error', metadata: { message: 'rate limit exceeded (429)' } }, 'c7'),
    ev(CLAUDE, S1, { type: 'context.compact', timestamp: 8_000 }, 'c8'),
    // Before the window used by the filter test.
    ev(CLAUDE, S1, { type: 'tool.result', timestamp: 10, capability: { type: 'tool', name: 'Old' }, durationMs: null, status: 'unknown' }, 'c9'),
  ]
}

function codexEvents(): AgentEvent[] {
  const S2 = 'session-codex'
  return [
    ev('codex', S2, { type: 'message.assistant', timestamp: 20_000 }, 'x1'),
    ev('codex', S2, { type: 'tool.result', timestamp: 21_000, capability: { type: 'tool', name: 'shell' }, durationMs: null, status: 'ok' }, 'x2'),
    ev('codex', S2, { type: 'error', subtype: 'turn_aborted', timestamp: 22_000, status: 'error', metadata: { message: 'user interrupted' } }, 'x3'),
  ]
}

function opencodeEvents(): AgentEvent[] {
  const S3 = 'session-opencode'
  return [
    ev('opencode', S3, { type: 'message.assistant', timestamp: 30_000 }, 'o1'),
    ev('opencode', S3, { type: 'session.end', timestamp: 31_000, status: 'ok' }, 'o2'),
    ev('opencode', S3, { type: 'hook.fire', timestamp: 30_500, capability: { type: 'hook', name: 'PreToolUse' }, status: 'error' }, 'o3'),
    ev('opencode', S3, { type: 'error', subtype: 'api_retry', timestamp: 30_600, status: 'error', metadata: { retry_count: 2 } }, 'o4'),
  ]
}

function piEvents(): AgentEvent[] {
  return [ev('pi', 'session-pi', { type: 'generation.end', timestamp: 40_000, usage: usage(50), usageSource: 'reported' }, 'p1')]
}

function fixture(): DatabaseSync {
  return seeded([...claudeEvents(), ...codexEvents(), ...opencodeEvents(), ...piEvents()])
}

const row = (db: DatabaseSync, agentId: string) => {
  const r = harnessReport(db).rows.find((x) => x.agentId === agentId)
  if (!r) throw new Error(`no row for ${agentId}`)
  return r
}

describe('harness performance metrics', () => {
  it('counts turns, gaps and latency, and folds tokens per request', () => {
    const db = fixture()
    const c = row(db, CLAUDE)
    expect(c.turns).toBe(3)
    expect(c.turnsPerSession).toBe(3)
    // 400 tokens after the §18 fold (r1's two copies of 100 count once, plus r2's 300).
    expect(c.tokensPerTurn).toBeCloseTo(400 / 3)
    expect(c.turnGapMedianMs).toBe(4_500) // [3000, 6000]
    expect(c.turnGapP95Ms).toBe(6_000)
    expect(c.toolLatencyMedianMs).toBe(200) // [100, 300]
    expect(c.toolLatencyP95Ms).toBe(300)
    expect(c.toolCallsPerTurn).toBeCloseTo(4 / 3) // 3 in-window tools + the pre-window one
    expect(c.sessionMsMedian).toBe(9_990) // 10_000 - the pre-window event at 10; 9_000 once filtered
  })


  it('keeps absent token usage unknown but preserves an explicitly reported zero', () => {
    const db = seeded([
      ev('missing', 'a', { type: 'message.assistant' }),
      ev('zero', 'b', { type: 'message.assistant', usage: usage(0) }),
    ])
    expect(row(db, 'missing').tokensPerTurn).toBeNull()
    expect(row(db, 'zero').tokensPerTurn).toBe(0)
    db.close()
  })

  it('leaves a percentile null when there are no samples, never 0', () => {
    const db = fixture()
    const x = row(db, 'codex')
    expect(x.turns).toBe(1)
    expect(x.toolLatencyMedianMs).toBeNull()
    expect(x.toolLatencyP95Ms).toBeNull()
    expect(x.turnGapMedianMs).toBeNull()
  })
})

describe('harness reliability metrics', () => {
  it('splits tool errors over known statuses only', () => {
    const c = row(fixture(), CLAUDE)
    expect(c.failedToolCalls).toBe(1)
    expect(c.toolErrorRate).toBe(0.5) // 1 error / (1 ok + 1 error); the unknown is excluded
  })

  it('reports a null error rate when no tool carries a status', () => {
    const p = row(fixture(), 'pi')
    expect(p.toolCalls).toBe(0)
    expect(p.toolErrorRate).toBeNull()
    expect(p.failedToolCalls).toBeNull()
  })

  it('counts aborts, endings, retries, hooks and compactions from source markers', () => {
    const db = fixture()
    const x = row(db, 'codex')
    expect(x.abortedSessions).toBe(1)
    expect(x.endedCleanly).toBe(0) // an explicit abort is ending-classification evidence
    expect(x.endedAbnormally).toBe(1)
    expect(x.openSessions).toBe(0)
    expect(x.coverage.sessionEnd).toBe('measured')

    const o = row(db, 'opencode')
    expect(o.endedCleanly).toBe(1)
    expect(o.endedAbnormally).toBe(0)
    expect(o.openSessions).toBe(0)
    expect(o.hookFailures).toBe(1)
    expect(o.retries).toBe(1)

    const c = row(db, CLAUDE)
    expect(c.compactions).toBe(1)
    expect(c.modelSwitches).toBe(1)
    expect(c.rateLimitEvents).toBe(1)
  })


  it('partitions sessions once and distinguishes explicit abort markers from other end errors', () => {
    const a = 'mixed'
    const abort = (session: string, timestamp = 1_000) =>
      ev(a, session, { type: 'error', subtype: 'turn_aborted', status: 'error', timestamp })
    const end = (session: string, status: AgentEvent['status'] = 'ok') =>
      ev(a, session, { type: 'session.end', status, timestamp: 2_000 })
    const db = seeded([
      abort('abort-only'),
      abort('abort-then-ok'), end('abort-then-ok'),
      abort('abort-and-error'), abort('abort-and-error', 1_500), end('abort-and-error', 'error'),
      end('error-only', 'error'),
      end('clean'),
      end('unknown-status', 'unknown'),
      ev(a, 'no-marker', { type: 'message.assistant' }),
    ])
    const r = row(db, a)
    expect(r.sessions).toBe(7)
    expect(r.abortedSessions).toBe(3)
    expect(r.endedCleanly).toBe(1)
    expect(r.endedAbnormally).toBe(4)
    expect(r.openSessions).toBe(2)
    expect(r.endedCleanly! + r.endedAbnormally! + r.openSessions!).toBe(r.sessions)
    expect(r.coverage.sessionEnd).toBe('measured')
    expect(r.coverage.aborts).toBe('measured')
    db.close()
  })

  it('does not infer an abort from a generic end error or classify a marker-free adapter', () => {
    const db = seeded([
      ev('a', 'failed', { type: 'session.end', status: 'error' }),
      ev('b', 'unobserved', { type: 'message.assistant' }),
    ])
    const a = row(db, 'a')
    expect(a.abortedSessions).toBeNull()
    expect(a.coverage.aborts).toBe('no-data')
    expect(a.endedAbnormally).toBe(1)
    expect(a.openSessions).toBe(0)
    const b = row(db, 'b')
    expect(b.endedCleanly).toBeNull()
    expect(b.endedAbnormally).toBeNull()
    expect(b.openSessions).toBeNull()
    expect(b.coverage.sessionEnd).toBe('no-data')
    db.close()
  })

  it('recognizes the Pi assistant abort marker, but not a cancelled tool result', () => {
    const db = seeded([
      ev('pi', 'aborted', { type: 'message.assistant', subtype: 'aborted', status: 'error' }),
      ev('pi', 'tool-only', { type: 'tool.result', subtype: 'cancelled', status: 'error', capability: { type: 'tool', name: 'read' } }),
    ])
    const r = row(db, 'pi')
    expect(r.abortedSessions).toBe(1)
    expect(r.endedAbnormally).toBe(1)
    expect(r.openSessions).toBe(1)
    db.close()
  })

  it('counts completed tool outcomes once rather than treating starts as successful results', () => {
    const tool = { type: 'tool' as const, name: 'shell' }
    const db = seeded([
      ev('a', 's', { type: 'tool.start', capability: tool, status: 'ok', timestamp: 1_000 }),
      ev('a', 's', { type: 'tool.result', capability: tool, status: 'error', timestamp: 2_000, durationMs: 1_000 }),
      ev('a', 's', { type: 'tool.start', capability: tool, status: 'ok', timestamp: 3_000 }),
      ev('a', 's', { type: 'tool.end', capability: tool, status: 'unknown', timestamp: 4_000, durationMs: 500 }),
      ev('b', 's2', { type: 'tool.start', capability: tool, status: 'ok' }),
    ])
    const a = row(db, 'a')
    expect(a.toolCalls).toBe(2)
    expect(a.failedToolCalls).toBe(1)
    expect(a.toolErrorRate).toBe(1)
    expect(a.toolLatencyP95Ms).toBe(1_000)
    const b = row(db, 'b')
    expect(b.toolCalls).toBe(0)
    expect(b.toolErrorRate).toBeNull()
    expect(b.coverage.toolStatus).toBe('no-data')
    db.close()
  })

  it('marks absent signals no-data in the coverage map', () => {
    const db = fixture()
    expect(missingSignals(row(db, 'pi'))).toEqual(
      expect.arrayContaining(['turns', 'tool-latency', 'tool-status', 'session-end', 'hooks']),
    )
    expect(missingSignals(row(db, CLAUDE))).toEqual(expect.arrayContaining(['session-end', 'hooks', 'retries']))
    expect(row(db, 'opencode').coverage.sessionEnd).toBe('measured')
    expect(row(db, 'opencode').coverage.hooks).toBe('measured')
    expect(row(db, 'codex').coverage.toolLatency).toBe('no-data')
  })
})

describe('harness filters', () => {

  it('uses the same relative window for event and folded-token counts', () => {
    const db = seeded([
      ev('a', 's', { type: 'message.assistant', timestamp: 39_000, usage: usage(900) }),
      ev('a', 's', { type: 'message.assistant', timestamp: 41_000, usage: usage(100) }),
    ])
    const report = harnessReport(db, { since: '1m' }, { now: 100_000 })
    expect(report.rows[0]!.turns).toBe(1)
    expect(report.rows[0]!.tokensPerTurn).toBe(100)
    db.close()
  })

  it('applies since and agent like the rest of the CLI', () => {
    const db = fixture()
    const rep = harnessReport(db, { since: 1_000, agent: [CLAUDE] })
    expect(rep.rows.map((r) => r.agentId)).toEqual([CLAUDE])
    // The pre-window tool (timestamp 10) is gone: 3 in-window tool calls, not 4.
    expect(rep.rows[0]!.toolLatencyP95Ms).toBe(300)
    expect(rep.rows[0]!.toolCalls).toBe(3)
    expect(rep.rows[0]!.sessionMsMedian).toBe(9_000) // 10_000 - 1_000
  })
})
