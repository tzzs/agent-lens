import defaultConfig from './vitest.config.ts'

export default {
  ...defaultConfig,
  test: {
    ...defaultConfig.test,
    include: ['apps/cli/test/reconcile-ccusage.live.ts', 'apps/cli/test/reconcile-zcode.test.ts'],
    env: { AGENTLENS_TEST_ALLOW_LIVE_LOGS: '1' },
    passWithNoTests: false,
  },
}
