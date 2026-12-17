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
  pageDesc: 'Observed activity and reliability signals from each coding agent\'s own logs.',
  pageInfo:
    'Metrics use the filtered normalized events. Coverage lists signals without evidence in this window; this does not establish adapter support. Tool error rate is failed / (ok + failed) completed tool outcomes; unknown statuses are excluded. Asst is a message.assistant event, not a user turn. Tokens are request-folded. Event spans, ratios and marker counts depend on adapter logging and are not a cross-agent benchmark.',
  loading: 'Loading harness metrics',

  performance: 'Performance',
  reliability: 'Reliability',
  noRows: 'No events match this filter',

  colAgent: 'Agent',
  colSessions: 'Sessions',
  colTurns: 'Asst events',
  colTurnsPerSession: 'Asst/sess',
  colTokensPerTurn: 'Tok/asst',
  colToolsPerTurn: 'Tools/asst',
  colSessionP50: 'Span p50',
  colTurnGap: 'Asst gap p50/p95',
  colToolLatency: 'Tool ms p50/p95',
  colToolErr: 'Tool err',
  colFailed: 'Failed',
  colRetries: 'Retries',
  colRateLimits: '429/timeout',
  colAborted: 'Abort marker',
  colEndings: 'End ok/err/unknown',
  colSwitches: 'Switches',
  colCompactions: 'Compact',
  colHooks: 'Hook fail',
  colCoverage: 'Coverage',

  endingsInfo: 'Observed classification: ok end without abort/error / abort marker or error end / no conclusive evidence. Abort may be a recovered turn; unknown does not mean running, and an archived session is not proof of task success.',
  coverageFull: 'full',
  coverageInfo:
    'Named signals have no evidence in this window. `full` means every listed signal has some evidence, not that all sessions were observed or the adapters are comparable.',
  noData: 'n/a',
}

const zh = matches(en)({
  title: 'Harness',
  pageDesc: '各编码 Agent 日志中实际观察到的活动和可靠性信号。',
  pageInfo:
    '指标基于筛选后的归一化事件。覆盖列表示窗口内没有证据的信号，不代表适配器一定不支持。工具错误率 = 失败 /（成功 + 失败）的已完成工具结果，未知状态不计入。Asst 是一条 message.assistant 事件，并非用户轮次；token 按请求折叠。事件跨度、比率和标记数量受适配器记录方式影响，不能作为跨 Agent 性能排名。',
  loading: '正在加载 harness 指标',

  performance: '性能',
  reliability: '可靠性',
  noRows: '没有事件匹配当前筛选',

  colAgent: 'Agent',
  colSessions: '会话',
  colTurns: 'Asst 事件',
  colTurnsPerSession: 'Asst/会话',
  colTokensPerTurn: 'Tok/Asst',
  colToolsPerTurn: '工具/Asst',
  colSessionP50: '事件跨度 p50',
  colTurnGap: 'Asst 间隔 p50/p95',
  colToolLatency: '工具耗时 p50/p95',
  colToolErr: '工具错误',
  colFailed: '失败数',
  colRetries: '重试',
  colRateLimits: '429/超时',
  colAborted: '中断标记',
  colEndings: '结束 正常/异常/未知',
  colSwitches: '模型切换',
  colCompactions: '压缩',
  colHooks: 'Hook 失败',
  colCoverage: '覆盖',

  endingsInfo: '观察到的分类：无中断或异常标记的正常结束 / 中断标记或错误结束 / 无明确证据。中断可能仅是后来恢复的一轮；未知不表示正在运行，已归档也不代表任务成功。',
  coverageFull: '完整',
  coverageInfo:
    '列出的信号在本窗口没有证据，不能视为 0。`完整` 仅表示各信号均有部分证据，并非所有会话都已覆盖或不同适配器可比较。',
  noData: 'n/a',
})

export default { en, zh }
