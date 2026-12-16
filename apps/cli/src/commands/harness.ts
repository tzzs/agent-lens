/**
 * `harness` (§9): per-agent performance and reliability from the stored sessions.
 *
 * The analysis itself lives in packages/query (`harnessReport`) so the terminal and
 * the dashboard's /api/harness cannot drift. This shell only formats it, and it
 * keeps the report's honesty rule visible: a signal the adapter never records is
 * printed as `n/a` and named in the coverage column, never as a zero.
 */
import type { DatabaseSync } from 'node:sqlite'
import { harnessReport, missingSignals, type HarnessRow } from '@agentlens/query'
import type { FlagView } from '../args.ts'
import type { Ctx } from '../context.ts'
import { queryDeps } from '../context.ts'
import { formatMs, formatTokens, table, type Align } from '../render.ts'
import { filter } from './shared.ts'

const P = (v: number | null | undefined, f: (n: number) => string = String): string =>
  v === null || v === undefined ? 'n/a' : f(v)

const ratio = (v: number | null | undefined, digits = 2): string =>
  v === null || v === undefined ? 'n/a' : String(Number(v.toFixed(digits)))

const pct = (v: number | null | undefined): string =>
  v === null || v === undefined ? 'n/a' : `${(v * 100).toFixed(1)}%`

const pair = (p50: number | null, p95: number | null): string =>
  p50 === null && p95 === null ? 'n/a' : `${P(p50, formatMs)}/${P(p95, formatMs)}`

const endings = (r: HarnessRow): string =>
  r.endedCleanly === null ? 'n/a' : `${r.endedCleanly}/${r.endedAbnormally ?? 0}/${r.openSessions ?? 0}`

export function cmdHarness(db: DatabaseSync, flags: FlagView, ctx: Ctx, dbPath: string): number {
  const report = harnessReport(db, filter(db, ctx, flags), { now: ctx.now(), deps: queryDeps(db, dbPath, ctx) })
  if (report.rows.length === 0) {
    ctx.out('no events match this filter')
    return 0
  }

  ctx.out('Performance')
  ctx.out(table(
    ['Agent', 'Sessions', 'Turns', 'Turn/sess', 'Tok/turn', 'Tools/turn', 'Sess p50', 'Turn gap p50/p95', 'Tool ms p50/p95'],
    report.rows.map((r) => [
      r.agentId,
      r.sessions,
      P(r.turns, String),
      ratio(r.turnsPerSession),
      P(r.tokensPerTurn, formatTokens),
      ratio(r.toolCallsPerTurn),
      P(r.sessionMsMedian, formatMs),
      pair(r.turnGapMedianMs, r.turnGapP95Ms),
      pair(r.toolLatencyMedianMs, r.toolLatencyP95Ms),
    ]),
    ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right'] as Align[],
  ))

  ctx.out('')
  ctx.out('Reliability')
  ctx.out(table(
    ['Agent', 'Tool err', 'Failed', 'Retries', '429/timeout', 'Aborted', 'End ok/err/open', 'Switches', 'Compact', 'Hook fail', 'Coverage'],
    report.rows.map((r) => {
      const missing = missingSignals(r)
      return [
        r.agentId,
        pct(r.toolErrorRate),
        P(r.failedToolCalls, String),
        P(r.retries, String),
        P(r.rateLimitEvents, String),
        P(r.abortedSessions, String),
        endings(r),
        P(r.modelSwitches, String),
        P(r.compactions, String),
        P(r.hookFailures, String),
        missing.length === 0 ? 'full' : missing.join(','),
      ]
    }),
  ))

  ctx.out('')
  ctx.out('Coverage lists the signals this window has no data for (the adapter\'s logs carry no record of them);')
  ctx.out('every other column is measured, so a 0 there is a real 0. Tool err = failed / (ok + failed), unknown statuses excluded.')
  ctx.out('Turn = one message.assistant event; tokens come from the §7 cube, so the §18 request fold applies.')
  return 0
}
