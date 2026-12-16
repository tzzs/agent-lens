/**
 * GET /api/harness: the dashboard's half of the shared report. The fixture carries
 * turns, tools (one failed, one with latency), a hook failure, a compaction and a
 * session.end, so the route is checked for the same signals the CLI prints.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { harness, type Harness } from './helpers.ts'

describe('GET /api/harness', () => {
  let h: Harness
  beforeAll(() => {
    h = harness()
  })
  afterAll(() => h.close())

  it('returns per-agent rows from the stored events', async () => {
    const res = await h.get('/api/harness')
    expect(res.status).toBe(200)
    const row = res.body.rows.find((r: { agentId: string }) => r.agentId === 'claude-code')
    expect(row).toBeDefined()
    expect(row.turns).toBeGreaterThan(0)
    expect(row.toolErrorRate).toBeGreaterThan(0) // the fixture's tool.end is an error
    expect(row.toolLatencyP95Ms).toBe(10_000)
    expect(row.hookFailures).toBe(1)
    expect(row.compactions).toBe(1)
    expect(row.coverage.sessionEnd).toBe('measured')
  })

  it('applies the agent filter and echoes it back', async () => {
    const res = await h.get('/api/harness?agent=claude-code')
    expect(res.status).toBe(200)
    expect(res.body.filter.agent).toEqual(['claude-code'])
    expect(res.body.rows.every((r: { agentId: string }) => r.agentId === 'claude-code')).toBe(true)
  })

  it('rejects an unknown time value instead of silently ignoring it', async () => {
    const res = await h.get('/api/harness?since=not-a-time')
    expect(res.status).toBe(400)
  })
})
