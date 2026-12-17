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
  r.endedCleanly === null ? 'n/a' : `${r.endedCleanly}/${P(r.endedAbnormally)}/${P(r.openSessions)}`

export function cmdHarness(db: DatabaseSync, flags: FlagView, ctx: Ctx, dbPath: string): number {
  const report = harnessReport(db, filter(db, ctx, flags), { now: ctx.now(), deps: queryDeps(db, dbPath, ctx) })
  if (report.rows.length === 0) {
    ctx.out('no events match this filter')
    return 0
  }

  ctx.out('Performance')
  ctx.out(table(
    ['Agent', 'Sessions', 'Asst events', 'Asst/sess', 'Tok/asst', 'Tools/asst', 'Span p50', 'Asst gap p50/p95', 'Tool ms p50/p95'],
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
    ['Agent', 'Tool err', 'Failed', 'Retries', '429/timeout', 'Abort marker', 'End ok/err/unknown', 'Switches', 'Compact', 'Hook fail', 'Coverage'],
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
  ctx.out('Coverage lists signals with no evidence in this window; missing evidence is not a measured zero or proof of adapter incapability.')
  ctx.out('Tool err = failed / (ok + failed) completed tool outcomes (tool.result/tool.end), unknown statuses excluded.')
  ctx.out('End ok/err/unknown = observed ending classification: abort/error wins; unknown is not necessarily running. An abort can be a recovered turn.')
  ctx.out('Asst = one message.assistant event, not a user turn. Tokens are request-folded. Event spans, ratios and marker counts are adapter-specific, not a cross-agent benchmark.')
  return 0
}
