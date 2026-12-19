import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@agentlens/event-model': r('./packages/event-model/src/index.ts'),
      '@agentlens/storage': r('./packages/storage/src/index.ts'),
      '@agentlens/collector': r('./packages/collector/src/index.ts'),
      '@agentlens/pricing': r('./packages/pricing/src/index.ts'),
      '@agentlens/query': r('./packages/query/src/index.ts'),
      '@agentlens/i18n': r('./packages/i18n/src/index.ts'),
      '@agentlens/adapter-claude-code': r('./adapters/claude-code/src/index.ts'),
      '@agentlens/adapter-codex': r('./adapters/codex/src/index.ts'),
      '@agentlens/adapter-qoder': r('./adapters/qoder/src/index.ts'),
      '@agentlens/adapter-opencode': r('./adapters/opencode/src/index.ts'),
      '@agentlens/adapter-workbuddy': r('./adapters/workbuddy/src/index.ts'),
      '@agentlens/adapter-pi': r('./adapters/pi/src/index.ts'),
      '@agentlens/adapter-zcode': r('./adapters/zcode/src/index.ts'),
      '@agentlens/cli': r('./apps/cli/src/index.ts'),
      '@agentlens/server': r('./packages/server/src/index.ts'),
      '@agentlens/web': r('./apps/web/src/lib/index.ts'),
    },
  },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'adapters/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'],
    pool: 'forks',
    env: { AGENTLENS_TEST_ALLOW_LIVE_LOGS: '0' },
  },
})
