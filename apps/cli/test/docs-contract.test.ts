/**
 * README is the only root-level text an agent reads before touching this repo, and
 * `docs/plan-v2.md` is the only design text it is pointed at. Both restate facts that
 * already live in code: the adapter roster, the command surface, the port, the version
 * floors, the closed enums. Prose cannot be compiled, so those restatements rot — this
 * file asserts every one of them against the thing that owns the fact.
 *
 * The rule for this file is the same one `rule-homes.test.ts` applies to the two
 * surfaces: a fact that appears in more than one place needs an owner, and the copy has
 * to be checked. A README claim that is not asserted here is a claim nobody can keep
 * honest — either assert it or delete it.
 *
 * The checks are deliberately syntactic (read the file, compare token sets). A false
 * alarm costs one line; a stale README costs every agent that reads it.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { claudeCodeAdapter } from '@agentlens/adapter-claude-code'
import { codexAdapter } from '@agentlens/adapter-codex'
import { openCodeAdapter } from '@agentlens/adapter-opencode'
import { piAdapter } from '@agentlens/adapter-pi'
import { qoderAdapter } from '@agentlens/adapter-qoder'
import { workbuddyAdapter } from '@agentlens/adapter-workbuddy'
import { zcodeAdapter } from '@agentlens/adapter-zcode'
import { DEFAULT_HOST, DEFAULT_PORT } from '@agentlens/server'
import { defaultDbPath } from '@agentlens/storage'
import { resolveSince } from '@agentlens/query'
import { CLI_FLAG_SCHEMA, parseArgs } from '../src/args.ts'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8')
const README = read('README.md')
const PLAN = read('docs/plan-v2.md')
const ADAPTERS = [claudeCodeAdapter, codexAdapter, qoderAdapter, openCodeAdapter, workbuddyAdapter, piAdapter, zcodeAdapter]

/** `agl <word>` — the command word only, so flags and positionals do not matter. */
function documentedCommands(): string[] {
  const words = new Set<string>()
  for (const match of README.matchAll(/^agl\s+([a-z-]+)/gm)) {
    if (match[1]) words.add(match[1])
  }
  // `agl tools | skills | mcp | …` documents several commands on one line.
  const pipeline = /^agl\s+([a-z-]+(?:\s*\|\s*[a-z-]+)+)$/m.exec(README)
  if (pipeline?.[1]) for (const word of pipeline[1].split('|')) if (word.trim()) words.add(word.trim())
  return [...words].sort()
}

/** The commands `dispatch` answers, plus the capability words it delegates. */
function implementedCommands(): string[] {
  const index = read('apps/cli/src/index.ts')
  const body = index.slice(index.indexOf('function dispatch'))
  const cases = [...body.matchAll(/case '([a-z-]+)':/g)].map((m) => m[1]!)
  const capabilities = read('apps/cli/src/commands/capabilities.ts')
  const table = capabilities.slice(capabilities.indexOf('const CAP_COMMANDS'))
  const words = [...table.matchAll(/^ {2}([a-z-]+): '[a-z]+',$/gm)].map((m) => m[1]!)
  return [...new Set([...cases, ...words])].sort()
}

const unionOf = (source: string, name: string): string[] => {
  const m = new RegExp(`export type ${name} =([^\\n]+)`).exec(source)
  return [...(m?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1]!).sort()
}

const PLAN_HEADINGS = [...PLAN.matchAll(/^#{2,3} (\d+(?:\.\d+)?)/gm)].map((m) => m[1]!)
const planSections = new Set(PLAN_HEADINGS)

describe('README claims', () => {
  it('names exactly the adapters that exist', () => {
    const listed = /## Detected today\n\n([^\n]+)/.exec(README)?.[1]?.split('·').map((s) => s.trim())
    expect(listed?.filter(Boolean).sort()).toEqual(ADAPTERS.map((a) => a.displayName).sort())
  })

  it('documents exactly the commands that exist', () => {
    expect(documentedCommands()).toEqual(implementedCommands())
  })

  it('quotes the port and bind address the server defaults to', () => {
    expect(README).toContain(`http://localhost:${DEFAULT_PORT}`)
    expect(DEFAULT_HOST).toBe('127.0.0.1') // README says "binds loopback"
  })

  it('quotes the Node and pnpm floors package.json enforces', () => {
    const pkg = JSON.parse(read('package.json')) as { engines: { node: string }; packageManager: string }
    const node = /Node ≥ (\d+\.\d+)/.exec(README)?.[1]
    expect(node).toBe(/\d+\.\d+/.exec(pkg.engines.node)?.[0])
    const pnpm = /pnpm (\d+)/.exec(README)?.[1]
    expect(pnpm).toBe(pkg.packageManager.split('@')[1]!.split('.')[0])
  })

  it('quotes the database path the storage layer defaults to', () => {
    const quoted = /`~\/\.agentlens\/([^`]+)`/.exec(README)?.[1]
    expect(quoted).toBeDefined()
    expect(defaultDbPath('/home/agent')).toBe(join('/home/agent', '.agentlens', quoted!))
  })

  it('only shows --since/--until forms the parser accepts', () => {
    const sentence = /`--since`\/`--until` accept\n([^\n]+)/.exec(README)?.[1] ?? ''
    const forms = [...sentence.matchAll(/`([^`]+)`/g)].map((m) => m[1]!)
      .filter((s) => /^\d+[dhm]$|^\d{4}-\d{2}-\d{2}$|^\d{8}$|^\d+$/.test(s))
    expect(forms.length).toBeGreaterThanOrEqual(3)
    for (const form of forms) expect(() => resolveSince(form, 1_760_000_000_000)).not.toThrow()
  })

  it('keeps the content layer opt-in, as the flag schema says', () => {
    const flags = parseArgs([], CLI_FLAG_SCHEMA).flags
    expect(flags.bool('content')).toBe(false)
    expect(README).toMatch(/Opt in with `--content`/)
  })
})

describe('docs/plan-v2.md claims', () => {
  it('lists exactly the billing modes the pricing type allows', () => {
    const modes = [...PLAN.matchAll(/^\| `([a-z]+)` \| .* \| .* \|$/gm)]
      .map((m) => m[1]!)
      .filter((m) => ['api', 'subscription', 'local'].includes(m))
      .sort()
    expect(modes).toEqual(unionOf(read('packages/pricing/src/price-types.ts'), 'BillingMode'))
  })

  it('lists exactly the aggregation modes the adapter contract allows', () => {
    const quoted = [...new Set([...PLAN.matchAll(/'(request_max|per_record_sum|last_call_sum)'/g)].map((m) => m[1]!))].sort()
    expect(quoted).toEqual(unionOf(read('packages/event-model/src/types.ts'), 'AggregationMode'))
  })

  it('only cross-references sections that exist', () => {
    // `docs/research/x.md §2.4` points into another document; only bare §refs are ours.
    const missing = [...PLAN.matchAll(/§(\d+(?:\.\d+)?)/g)]
      .filter((m) => !/docs\//.test(PLAN.slice(Math.max(0, m.index - 80), m.index)))
      .map((m) => m[1]!)
      .filter((n) => !planSections.has(n))
      .filter((n) => n !== '1.5' || planSections.has('1.5')) // §1.5 is a heading of its own
    expect([...new Set(missing)]).toEqual([])
  })
})

/** Escape a glob segment for RegExp, then let `*` mean "any run of non-separator chars". */
function globToRegExp(segment: string): RegExp {
  const escaped = segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped.replace(/\\\*/g, '[^/]*')}$`)
}

describe('references point at files that exist', () => {
  /** A tiny glob: `*` in any segment, and `**` meaning "this directory and below". */
  const resolves = (path: string): boolean => {
    if (path.includes('node_modules')) return true // gitignored tooling, absent in a fresh clone
    if (path.endsWith('/**')) return existsSync(join(ROOT, path.slice(0, -3)))
    const segments = path.split('/')
    let current = [ROOT]
    for (const segment of segments) {
      if (segment === '') continue
      const next: string[] = []
      for (const dir of current) {
        if (!existsSync(dir) || !statSync(dir).isDirectory()) continue
        if (!segment.includes('*')) {
          next.push(join(dir, segment))
        } else {
          const pattern = globToRegExp(segment)
          for (const entry of readdirSync(dir)) if (pattern.test(entry)) next.push(join(dir, entry))
        }
      }
      current = next
      if (current.length === 0) return false
    }
    return current.some((p) => existsSync(p))
  }

  const markdown = [
    'README.md',
    ...readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`),
    ...readdirSync(join(ROOT, 'docs/research')).filter((f) => f.endsWith('.md')).map((f) => `docs/research/${f}`),
  ]

  it('every repo path cited in agent-facing markdown exists', () => {
    const missing: string[] = []
    for (const file of markdown) {
      for (const match of read(file).matchAll(/`((?:packages|apps|adapters|docs)\/[\w./*-]+)`/g)) {
        const cited = match[1]!.replace(/:\d+$/, '')
        if (!resolves(cited)) missing.push(`${file}: ${cited}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('every doc a source comment cites still exists', () => {
    const missing: string[] = []
    const roots = ['packages', 'adapters', 'apps'].flatMap((dir) =>
      readdirSync(join(ROOT, dir)).map((pkg) => join(dir, pkg, 'src')),
    )
    for (const root of roots) {
      if (!existsSync(join(ROOT, root))) continue
      for (const file of readdirSync(join(ROOT, root), { recursive: true }) as string[]) {
        if (!file.endsWith('.ts')) continue
        for (const match of read(`${root}/${file}`).matchAll(/docs\/[\w./-]+\.md/g)) {
          if (!existsSync(join(ROOT, match[0]))) missing.push(`${root}/${file}: ${match[0]}`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})
