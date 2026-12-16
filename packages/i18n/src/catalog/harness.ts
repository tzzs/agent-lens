/**
 * `harness` namespace: the per-agent performance/reliability page.
 *
 * Column labels are short because the tables are wide. The coverage sentence is
 * the page's honesty rule in words: a signal the adapter never records is named,
 * not drawn as a zero.
 */
import { matches } from '../index.ts'

const en = {
  title: 'Harness',
  pageDesc: 'How each coding agent performs, and how reliably, from its own logs.',
  pageInfo:
    'Everything is derived from the normalized events already in this store, over the same window and filters as the other pages. A signal an adapter never records is listed under Coverage and shown as n/a, never counted as zero. Tool error rate is failed / (ok + failed); unknown statuses are excluded. A turn is one assistant message, and tokens come from the query cube so each request is folded once.',
  loading: 'Loading harness metrics',

  performance: 'Performance',
  reliability: 'Reliability',
  noRows: 'No events match this filter',

  colAgent: 'Agent',
  colSessions: 'Sessions',
  colTurns: 'Turns',
  colTurnsPerSession: 'Turn/sess',
  colTokensPerTurn: 'Tok/turn',
  colToolsPerTurn: 'Tools/turn',
  colSessionP50: 'Sess p50',
  colTurnGap: 'Turn gap p50/p95',
  colToolLatency: 'Tool ms p50/p95',
  colToolErr: 'Tool err',
  colFailed: 'Failed',
  colRetries: 'Retries',
  colRateLimits: '429/timeout',
  colAborted: 'Aborted',
  colEndings: 'End ok/err/open',
  colSwitches: 'Switches',
  colCompactions: 'Compact',
  colHooks: 'Hook fail',
  colCoverage: 'Coverage',

  endingsInfo: 'Sessions that ended cleanly / with an error or abort marker / with no end record at all.',
  coverageFull: 'full',
  coverageInfo:
    'Named signals have no data in this window: the adapter\'s logs carry no record of them, so they are not zeros. `full` means every signal was measurable.',
  noData: 'n/a',
}

const zh = matches(en)({
  title: 'Harness',
  pageDesc: '每个编码 agent 自己的日志所反映的performance与可靠性。',
  pageInfo:
    '全部来自本库已归一化的事件，窗口与筛选和其他页面一致。适配器从不记录的信号会列在 Coverage 下并显示为 n/a，绝不当作 0。工具错误率 = 失败 /（成功 + 失败），未知状态不计入。一轮 = 一条 assistant 消息；token 来自查询立方体，因此每个请求只按 §18 折叠一次。',
  loading: '正在加载 harness 指标',

  performance: '性能',
  reliability: '可靠性',
  noRows: '没有事件匹配当前筛选',

  colAgent: 'Agent',
  colSessions: '会话',
  colTurns: '轮次',
  colTurnsPerSession: '轮/会话',
  colTokensPerTurn: 'Tok/轮',
  colToolsPerTurn: '工具/轮',
  colSessionP50: '会话 p50',
  colTurnGap: '轮间隔 p50/p95',
  colToolLatency: '工具耗时 p50/p95',
  colToolErr: '工具错误',
  colFailed: '失败数',
  colRetries: '重试',
  colRateLimits: '429/超时',
  colAborted: '中断',
  colEndings: '结束 正常/异常/无记录',
  colSwitches: '模型切换',
  colCompactions: '压缩',
  colHooks: 'Hook 失败',
  colCoverage: '覆盖',

  endingsInfo: '正常结束 / 带错误或中断标记 / 完全没有结束记录的会话数。',
  coverageFull: '完整',
  coverageInfo:
    '列出的信号在本窗口没有数据：适配器的日志里没有它们的记录，所以不是 0。`完整` 表示每个信号都可测量。',
  noData: 'n/a',
})

export default { en, zh }
