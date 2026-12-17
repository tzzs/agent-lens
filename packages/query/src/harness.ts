/**
 * Per-harness (per agent) performance and reliability, derived from the normalized
 * events already in the store. One implementation shared by `agl harness` and
 * `/api/harness`, the same way every other read path is (§7).
 *
 * HONESTY RULE (§14): an adapter that never records a signal must not read as a
 * measured zero. Every signal is either `measured` (the underlying events or fields
 * are present, so a 0 is a real 0) or `no-data` (nothing to measure it from), and the
 * `coverage` map travels with each row instead of being folded into the number.
 *
 * Definitions, all over the same filtered window:
 *  - session duration: last - first event timestamp for a session with >= 2 events
 *    (a one-event session has an unknown duration, not a zero one).
 *  - turn: one `message.assistant` event (an adapter-specific proxy, NOT a
 *    comparable user turn or model request). Gaps are between these events;
 *    tokens per turn come from the §7 cube, so the §18 request fold applies.
 *  - completed tool outcomes: `tool.result` / `tool.end` with capability_type
 *    'tool', not starts; only outcomes carrying duration feed latency.
 *  - tool error rate: failed / known-status completed tool outcomes. Unknown
 *    is excluded, never counted as ok.
 *  - observed session classification: any explicit abort marker or error end
 *    takes precedence over an ok end; otherwise the ending is unknown. A turn
 *    abort may be recovered from, and an archive is not a successful task.
 *  - retries / rate limits / hooks / compactions / aborts are counted only from
 *    markers the sources themselves write, never inferred.
 */
import type { DatabaseSync } from 'node:sqlite'
import type { QueryFilter } from './spec.ts'
import { resolveSince } from './time.ts'
import { query, type QueryDeps } from './engine.ts'

/** Every signal the report can show, so a surface can render coverage generically. */
export const HARNESS_SIGNALS = [
  'turns',
  'turnGaps',
  'toolLatency',
  'toolStatus',
  'sessionEnd',
  'aborts',
  'retries',
  'rateLimits',
  'modelSwitches',
  'compactions',
  'hooks',
] as const
export type HarnessSignal = (typeof HARNESS_SIGNALS)[number]

/** `measured`: the data carries it (a 0 is a real 0). `no-data`: nothing to measure it from. */
export type Support = 'measured' | 'no-data'

export interface HarnessRow {
  agentId: string
  sessions: number
  events: number
  /** Assistant event count (adapter-specific proxy); null without such events. */
  turns: number | null
  turnsPerSession: number | null
  tokensPerTurn: number | null
  toolCallsPerTurn: number | null
  sessionMsMedian: number | null
  sessionMsP95: number | null
  turnGapMedianMs: number | null
  turnGapP95Ms: number | null
  toolLatencyMedianMs: number | null
  toolLatencyP95Ms: number | null
  /** Observed completed tool outcome records (excludes starts). */
  toolCalls: number
  /** Failed completed tool outcomes; null when no outcome carries a known status. */
  failedToolCalls: number | null
  /** failed / (ok + failed), null with no known status. */
  toolErrorRate: number | null
  retries: number | null
  rateLimitEvents: number | null
  /** Sessions with an explicit abort marker; null without such evidence. */
  abortedSessions: number | null
  /** Sessions with an ok `session.end` and no error-end/abort marker in the window. */
  endedCleanly: number | null
  /** Sessions with an explicit abort marker or an error-status `session.end`. */
  endedAbnormally: number | null
  /** No conclusive end or abort marker in the window; not necessarily still running. */
  openSessions: number | null
  /** Sessions that used more than one model. */
  modelSwitches: number | null
  compactions: number | null
  hookFailures: number | null
  /** Per-signal support in this window; `no-data` entries are what the coverage column prints. */
  coverage: Record<HarnessSignal, Support>
}

export interface HarnessReport {
  rows: HarnessRow[]
  /** The resolved filter echoed back, as every other page does. */
  filter: QueryFilter
  generatedAt: number
}

function rows(db: DatabaseSync, sql: string, ...params: unknown[]): Record<string, unknown>[] {
  const stmt = db.prepare(sql)
  return (params.length ? stmt.all(...(params as never[])) : stmt.all()).map((r) => ({ ...r })) as Record<string, unknown>[]
}

/**
 * The event WHERE clause, the same rules the cube applies (engine.ts `buildWhere`):
 * parameterised values only, `e.` alias, models joined for model/provider filters.
 */
function whereClause(filter: QueryFilter | undefined, now: number): { sql: string; params: unknown[] } {
  const parts: string[] = []
  const params: unknown[] = []
  const inList = (col: string, values: string[] | undefined): void => {
    if (!values || values.length === 0) return
    parts.push(`${col} IN (${values.map(() => '?').join(', ')})`)
    params.push(...values)
  }
  if (filter?.since !== undefined) {
    parts.push('e.timestamp >= ?')
    params.push(resolveSince(filter.since, now))
  }
  if (filter?.until !== undefined) {
    parts.push('e.timestamp <= ?')
    params.push(resolveSince(filter.until, now))
  }
  inList('e.agent_id', filter?.agent)
  inList('e.host_id', filter?.host)
  inList('e.project_id', filter?.project)
  inList('e.session_id', filter?.session)
  inList('m.name', filter?.model)
  inList('m.provider', filter?.provider)
  inList('e.capability_type', filter?.capabilityType)
  inList('e.capability_name', filter?.capabilityName)
  inList('e.status', filter?.status)
  inList('e.type', filter?.type)
  if (filter?.includeSubagentThreads === false) {
    parts.push("json_extract(e.metadata, '$.subagentThread') IS NOT 1")
  }
  // Always anchored: callers append `AND <predicate>`, which would otherwise land
  // inside the models JOIN's ON clause when the filter is empty.
  return { sql: `WHERE 1=1${parts.map((x) => ` AND ${x}`).join('')}`, params }
}

/** Nearest-rank percentile over a non-empty sorted array (p in [0,100]). */
function percentile(sorted: number[], p: number): number {
  const rank = Math.ceil((p / 100) * sorted.length) - 1
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))]!
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

function stats(values: number[]): { median: number | null; p95: number | null } {
  if (values.length === 0) return { median: null, p95: null }
  const sorted = [...values].sort((a, b) => a - b)
  return { median: median(sorted), p95: percentile(sorted, 95) }
}

interface Accum {
  agentId: string
  events: number
  sessions: number
  usageSeen: boolean
  turns: number
  tools: number
  toolErr: number
  toolStatusKnown: number
  toolDurations: number[]
  sessionDurations: number[]
  turnGaps: number[]
  sessionEnds: Set<string>
  sessionEndOk: Set<string>
  sessionEndErrors: Set<string>
  aborts: Set<string>
  retries: number
  retryMarked: number
  rateLimits: number
  errorTextRows: number
  modelSessions: Map<string, Set<string>>
  compactions: number
  hooks: number
  hookFailures: number
}

const RATE_LIMIT_PATTERNS = ['%rate limit%', '%rate-limit%', '%429%', '%too many requests%', '%overloaded%', '%timeout%', '%timed out%']

export function harnessReport(
  db: DatabaseSync,
  filter: QueryFilter = {},
  opts: { now?: number; deps?: QueryDeps } = {},
): HarnessReport {
  const now = opts.now ?? opts.deps?.now?.() ?? Date.now()
  const where = whereClause(filter, now)
  const base = `FROM events e LEFT JOIN models m ON m.rowid = e.model_rowid ${where.sql}`
  const p = where.params
  const acc = new Map<string, Accum>()
  const get = (agentId: unknown): Accum => {
    const id = String(agentId ?? '')
    let a = acc.get(id)
    if (!a) {
      a = {
        agentId: id, events: 0, sessions: 0, usageSeen: false, turns: 0, tools: 0, toolErr: 0, toolStatusKnown: 0,
        toolDurations: [], sessionDurations: [], turnGaps: [], sessionEnds: new Set(), sessionEndOk: new Set(), sessionEndErrors: new Set(),
        aborts: new Set(), retries: 0, retryMarked: 0, rateLimits: 0, errorTextRows: 0,
        modelSessions: new Map(), compactions: 0, hooks: 0, hookFailures: 0,
      }
      acc.set(id, a)
    }
    return a
  }

  for (const r of rows(db, `SELECT COALESCE(e.agent_id, '') AS agent, COUNT(*) AS events, COUNT(DISTINCT e.session_id) AS sessions, MAX(CASE WHEN e.input_tokens IS NOT NULL OR e.output_tokens IS NOT NULL OR e.cache_read_tokens IS NOT NULL OR e.cache_write_tokens IS NOT NULL OR e.reasoning_tokens IS NOT NULL THEN 1 ELSE 0 END) AS usage_seen ${base} GROUP BY 1`, ...p)) {
    const a = get(r.agent)
    a.events = Number(r.events ?? 0)
    a.sessions = Number(r.sessions ?? 0)
    a.usageSeen = Number(r.usage_seen ?? 0) > 0
  }

  // Turns: the assistant-message marker, plus the gaps between consecutive turns in a session.
  const turnRows = rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, e.session_id AS session, e.timestamp AS ts ${base} AND e.type = 'message.assistant' ORDER BY agent, session, ts`,
    ...p,
  )
  const lastTurn = new Map<string, number>()
  for (const r of turnRows) {
    const a = get(r.agent)
    a.turns += 1
    const key = `${String(r.agent)}\u0000${String(r.session)}`
    const ts = Number(r.ts)
    const prev = lastTurn.get(key)
    if (prev !== undefined && ts > prev) a.turnGaps.push(ts - prev)
    lastTurn.set(key, ts)
  }

  // Tool outcomes: starts may have an ok status even when the call later fails.
  // Adapters emit one terminal record (tool.result or tool.end) per observed outcome.
  const toolOutcome = "e.capability_type = 'tool' AND e.type IN ('tool.result', 'tool.end')"
  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, e.status AS status, COUNT(*) AS n ${base} AND ${toolOutcome} GROUP BY 1, 2`,
    ...p,
  )) {
    const a = get(r.agent)
    const n = Number(r.n ?? 0)
    a.tools += n
    if (r.status === 'error') { a.toolErr += n; a.toolStatusKnown += n }
    else if (r.status === 'ok') { a.toolStatusKnown += n }
  }
  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, e.duration_ms AS d ${base} AND ${toolOutcome} AND e.duration_ms IS NOT NULL`,
    ...p,
  )) {
    get(r.agent).toolDurations.push(Number(r.d))
  }

  // Session duration: bounded by the first and last event the window kept for that session.
  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, e.session_id AS session, MIN(e.timestamp) AS first, MAX(e.timestamp) AS last, COUNT(*) AS n ${base} AND e.session_id IS NOT NULL GROUP BY 1, 2`,
    ...p,
  )) {
    const a = get(r.agent)
    const span = Number(r.last) - Number(r.first)
    if (Number(r.n) >= 2 && span > 0) a.sessionDurations.push(span)
  }

  // Classify observed evidence, not a live session state. Any abort or error end
  // takes precedence over ok, so repeated markers and recovered turns never double count.
  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, e.session_id AS session, e.status AS status, e.subtype AS subtype ${base} AND e.type = 'session.end' AND e.session_id IS NOT NULL`,
    ...p,
  )) {
    const a = get(r.agent)
    const s = String(r.session)
    a.sessionEnds.add(s)
    if (r.status === 'error') a.sessionEndErrors.add(s)
    else if (r.status === 'ok') a.sessionEndOk.add(s)
  }
  for (const r of rows(
    db,
    `SELECT DISTINCT COALESCE(e.agent_id, '') AS agent, e.session_id AS session ${base} AND e.session_id IS NOT NULL AND (
      (e.type IN ('error', 'session.end') AND (lower(COALESCE(e.subtype, '')) LIKE '%abort%' OR lower(COALESCE(e.subtype, '')) LIKE '%interrupt%' OR lower(COALESCE(e.subtype, '')) LIKE '%cancel%'))
      OR (e.agent_id = 'pi' AND e.type = 'message.assistant' AND e.subtype = 'aborted' AND e.status = 'error')
    )`,
    ...p,
  )) {
    get(r.agent).aborts.add(String(r.session))
  }

  // Model switches: a session that saw more than one model row.
  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, e.session_id AS session, e.model_rowid AS model ${base} AND e.model_rowid IS NOT NULL GROUP BY 1, 2, 3`,
    ...p,
  )) {
    const a = get(r.agent)
    const s = String(r.session)
    const set = a.modelSessions.get(s) ?? new Set<string>()
    set.add(String(r.model))
    a.modelSessions.set(s, set)
  }

  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, COUNT(*) AS n ${base} AND e.type = 'context.compact' GROUP BY 1`,
    ...p,
  )) get(r.agent).compactions += Number(r.n ?? 0)

  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, COUNT(*) AS n, SUM(CASE WHEN e.status = 'error' THEN 1 ELSE 0 END) AS err ${base} AND e.type = 'hook.fire' GROUP BY 1`,
    ...p,
  )) {
    const a = get(r.agent)
    a.hooks += Number(r.n ?? 0)
    a.hookFailures += Number(r.err ?? 0)
  }

  // Retries and rate limits come only from markers the source wrote.
  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent, COUNT(*) AS n ${base} AND (lower(COALESCE(e.subtype, '')) LIKE '%retry%' OR COALESCE(json_extract(e.metadata, '$.retry_count'), 0) > 0) GROUP BY 1`,
    ...p,
  )) {
    const a = get(r.agent)
    a.retries += Number(r.n ?? 0)
    a.retryMarked += Number(r.n ?? 0)
  }
  for (const r of rows(
    db,
    `SELECT COALESCE(e.agent_id, '') AS agent,
       SUM(CASE WHEN ${RATE_LIMIT_PATTERNS.map((pat) => `lower(COALESCE(json_extract(e.metadata, '$.message'), '')) LIKE '${pat}'`).join(' OR ')} THEN 1 ELSE 0 END) AS hits,
       SUM(CASE WHEN json_extract(e.metadata, '$.message') IS NOT NULL THEN 1 ELSE 0 END) AS with_text
     ${base} AND e.type = 'error' GROUP BY 1`,
    ...p,
  )) {
    const a = get(r.agent)
    a.rateLimits += Number(r.hits ?? 0)
    a.errorTextRows += Number(r.with_text ?? 0)
  }

  // Tokens per turn come from the §7 cube so the §18 fold applies exactly once.
  const tokens = new Map(
    query(db, { metrics: ['tokens_total'], dims: ['agent'], filter, totals: false }, { ...opts.deps, now: () => now }).rows.map((r) => [
      String(r.agent),
      r.tokens_total === null || r.tokens_total === undefined ? null : Number(r.tokens_total),
    ]),
  )

  const support = (ok: boolean): Support => (ok ? 'measured' : 'no-data')
  const out: HarnessRow[] = []
  for (const a of [...acc.values()].sort((x, y) => x.agentId.localeCompare(y.agentId))) {
    const gap = stats(a.turnGaps)
    const lat = stats(a.toolDurations)
    const sess = stats(a.sessionDurations)
    // The cube coalesces missing token fields to zero; that is not observed usage.
    const tok = a.usageSeen ? tokens.get(a.agentId) ?? null : null
    const turns = a.turns > 0 ? a.turns : null
    const switches = [...a.modelSessions.values()].filter((s) => s.size > 1).length
    const modelSeen = a.modelSessions.size > 0
    const abnormal = new Set([...a.aborts, ...a.sessionEndErrors])
    const clean = [...a.sessionEndOk].filter((s) => !abnormal.has(s)).length
    const endingSeen = a.sessionEnds.size > 0 || a.aborts.size > 0
    out.push({
      agentId: a.agentId,
      sessions: a.sessions,
      events: a.events,
      turns,
      turnsPerSession: turns !== null && a.sessions > 0 ? turns / a.sessions : null,
      tokensPerTurn: turns !== null && tok !== null ? tok / turns : null,
      toolCallsPerTurn: turns !== null ? a.tools / turns : null,
      sessionMsMedian: sess.median,
      sessionMsP95: sess.p95,
      turnGapMedianMs: gap.median,
      turnGapP95Ms: gap.p95,
      toolLatencyMedianMs: lat.median,
      toolLatencyP95Ms: lat.p95,
      toolCalls: a.tools,
      failedToolCalls: a.toolStatusKnown > 0 ? a.toolErr : null,
      toolErrorRate: a.toolStatusKnown > 0 ? a.toolErr / a.toolStatusKnown : null,
      retries: a.retryMarked > 0 ? a.retries : null,
      rateLimitEvents: a.errorTextRows > 0 ? a.rateLimits : null,
      abortedSessions: a.aborts.size > 0 ? a.aborts.size : null,
      endedCleanly: endingSeen ? clean : null,
      endedAbnormally: endingSeen ? abnormal.size : null,
      openSessions: endingSeen ? a.sessions - clean - abnormal.size : null,
      modelSwitches: modelSeen ? switches : null,
      compactions: a.compactions > 0 ? a.compactions : null,
      hookFailures: a.hooks > 0 ? a.hookFailures : null,
      coverage: {
        turns: support(a.turns > 0),
        turnGaps: support(a.turnGaps.length > 0),
        toolLatency: support(a.toolDurations.length > 0),
        toolStatus: support(a.toolStatusKnown > 0),
        sessionEnd: support(endingSeen),
        aborts: support(a.aborts.size > 0),
        retries: support(a.retryMarked > 0),
        rateLimits: support(a.errorTextRows > 0),
        modelSwitches: support(modelSeen),
        compactions: support(a.compactions > 0),
        hooks: support(a.hooks > 0),
      },
    })
  }
  return { rows: out, filter, generatedAt: now }
}

/** Short labels for the coverage column; shared by the CLI and the web page. */
export const SIGNAL_LABELS: Record<HarnessSignal, string> = {
  turns: 'turns',
  turnGaps: 'turn-gaps',
  toolLatency: 'tool-latency',
  toolStatus: 'tool-status',
  sessionEnd: 'session-end',
  aborts: 'aborts',
  retries: 'retries',
  rateLimits: 'rate-limits',
  modelSwitches: 'model-switches',
  compactions: 'compactions',
  hooks: 'hooks',
}

/** The signals a row has no data for, in label form. */
export function missingSignals(row: HarnessRow): string[] {
  return HARNESS_SIGNALS.filter((s) => row.coverage[s] === 'no-data').map((s) => SIGNAL_LABELS[s])
}
