/**
 * GET /api/harness: the same per-agent performance/reliability report `agl harness`
 * prints, over the same filter vocabulary as every other route (§7). The analysis
 * lives in packages/query; this is only filter parsing plus the request clock.
 */
import { harnessReport, type HarnessReport } from '@agentlens/query'
import type { ServerCtx } from './types.ts'
import { parseFilter } from './request-spec.ts'

export function harness(ctx: ServerCtx, sp: URLSearchParams): HarnessReport {
  return harnessReport(ctx.db, parseFilter(sp, ctx.db), { now: ctx.now(), deps: ctx.cubeDeps })
}
