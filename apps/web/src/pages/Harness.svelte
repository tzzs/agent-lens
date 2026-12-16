<script lang="ts">
  // GET /api/harness: per-agent performance and reliability from the stored events.
  // Every cell is either measured or n/a; the Coverage column names the signals the
  // adapter's logs carry no record of, so a gap never reads as a zero.
  import { api, type HarnessRow } from '../lib/api.ts'
  import { loader } from '../lib/pagestate.svelte.js'
  import { range, filterParams, rangeKey } from '../lib/filter.svelte.js'
  import { live } from '../lib/live.svelte.js'
  import { formatCompact, formatInt, formatMs } from '../lib/format.ts'
  import { t } from '../lib/lang.js'
  import Surface from '../components/ui/Surface.svelte'
  import PageHeader from '../components/ui/PageHeader.svelte'
  import DataTable, { type Column } from '../components/ui/DataTable.svelte'
  import StatePanel from '../components/StatePanel.svelte'

  const q = loader(() => api.harness(filterParams()))
  $effect(() => {
    void rangeKey()
    void range.agent
    void range.host
    void live.lastTick
    q.run()
  })
  const d = $derived(q.state.data)

  const nil = (v: number | null | undefined, f: (n: number) => string = (n) => String(n)): string =>
    v === null || v === undefined ? $t('harness.noData') : f(v)
  const ratio = (v: number | null | undefined): string => (v === null || v === undefined ? $t('harness.noData') : v.toFixed(2))
  const pct = (v: number | null | undefined): string => (v === null || v === undefined ? $t('harness.noData') : `${(v * 100).toFixed(1)}%`)
  const pair = (p50: number | null, p95: number | null): string =>
    p50 === null && p95 === null ? $t('harness.noData') : `${nil(p50, formatMs)}/${nil(p95, formatMs)}`
  const endings = (r: HarnessRow): string =>
    r.endedCleanly === null ? $t('harness.noData') : `${r.endedCleanly}/${r.endedAbnormally ?? 0}/${r.openSessions ?? 0}`
  const missing = (r: HarnessRow): string[] => Object.entries(r.coverage).filter(([, s]) => s === 'no-data').map(([k]) => k)

  const perfColumns: Column[] = [
    { key: 'agent', label: $t('harness.colAgent') },
    { key: 'sessions', label: $t('harness.colSessions'), align: 'right' },
    { key: 'turns', label: $t('harness.colTurns'), align: 'right' },
    { key: 'tps', label: $t('harness.colTurnsPerSession'), align: 'right' },
    { key: 'tok', label: $t('harness.colTokensPerTurn'), align: 'right' },
    { key: 'tools', label: $t('harness.colToolsPerTurn'), align: 'right' },
    { key: 'sess', label: $t('harness.colSessionP50'), align: 'right' },
    { key: 'gap', label: $t('harness.colTurnGap'), align: 'right' },
    { key: 'lat', label: $t('harness.colToolLatency'), align: 'right' },
  ]
  const relColumns: Column[] = [
    { key: 'agent', label: $t('harness.colAgent') },
    { key: 'err', label: $t('harness.colToolErr'), align: 'right' },
    { key: 'failed', label: $t('harness.colFailed'), align: 'right' },
    { key: 'retries', label: $t('harness.colRetries'), align: 'right' },
    { key: 'rate', label: $t('harness.colRateLimits'), align: 'right' },
    { key: 'aborted', label: $t('harness.colAborted'), align: 'right' },
    { key: 'endings', label: $t('harness.colEndings'), align: 'right', info: $t('harness.endingsInfo') },
    { key: 'switches', label: $t('harness.colSwitches'), align: 'right' },
    { key: 'compact', label: $t('harness.colCompactions'), align: 'right' },
    { key: 'hooks', label: $t('harness.colHooks'), align: 'right' },
    { key: 'coverage', label: $t('harness.colCoverage'), info: $t('harness.coverageInfo') },
  ]
</script>

<PageHeader
  title={$t('harness.title')}
  description={$t('harness.pageDesc')}
  info={$t('harness.pageInfo')}
  refreshing={q.state.refreshing}
/>

{#if !d}
  <StatePanel status={q.state.status} error={q.state.error} kind={q.state.kind} since={q.state.since} loadingText={$t('harness.loading')} />
{:else}
  <div class="space-y-4">
    <Surface title={$t('harness.performance')} padded={false}>
      <DataTable columns={perfColumns} rows={d.rows} key={(r: HarnessRow) => r.agentId} caption={$t('harness.performance')} empty={$t('harness.noRows')}>
        {#snippet row(r: HarnessRow)}
          <td class="font-medium">{r.agentId}</td>
          <td class="nums text-right">{formatInt(r.sessions)}</td>
          <td class="nums text-right">{nil(r.turns, formatInt)}</td>
          <td class="nums text-right">{ratio(r.turnsPerSession)}</td>
          <td class="nums text-right">{nil(r.tokensPerTurn, formatCompact)}</td>
          <td class="nums text-right">{ratio(r.toolCallsPerTurn)}</td>
          <td class="nums text-right">{nil(r.sessionMsMedian, formatMs)}</td>
          <td class="nums text-right">{pair(r.turnGapMedianMs, r.turnGapP95Ms)}</td>
          <td class="nums text-right">{pair(r.toolLatencyMedianMs, r.toolLatencyP95Ms)}</td>
        {/snippet}
      </DataTable>
    </Surface>

    <Surface title={$t('harness.reliability')} padded={false}>
      <DataTable columns={relColumns} rows={d.rows} key={(r: HarnessRow) => r.agentId} caption={$t('harness.reliability')} empty={$t('harness.noRows')}>
        {#snippet row(r: HarnessRow)}
          {@const miss = missing(r)}
          <td class="font-medium">{r.agentId}</td>
          <td class="nums text-right">{pct(r.toolErrorRate)}</td>
          <td class="nums text-right">{nil(r.failedToolCalls, formatInt)}</td>
          <td class="nums text-right">{nil(r.retries, formatInt)}</td>
          <td class="nums text-right">{nil(r.rateLimitEvents, formatInt)}</td>
          <td class="nums text-right">{nil(r.abortedSessions, formatInt)}</td>
          <td class="nums text-right">{endings(r)}</td>
          <td class="nums text-right">{nil(r.modelSwitches, formatInt)}</td>
          <td class="nums text-right">{nil(r.compactions, formatInt)}</td>
          <td class="nums text-right">{nil(r.hookFailures, formatInt)}</td>
          <td class="text-xs text-ink-3" title={miss.length ? miss.join(', ') : undefined}>
            {miss.length === 0 ? $t('harness.coverageFull') : miss.join(', ')}
          </td>
        {/snippet}
      </DataTable>
    </Surface>
  </div>
{/if}
