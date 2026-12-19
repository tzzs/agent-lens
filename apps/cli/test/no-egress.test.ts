/**
 * README's privacy paragraph is a promise, not a description: "no telemetry, no network
 * calls", with `agl export --push` named as the one sender. That sentence is false as
 * written — `agl pricing update` fetches the litellm and OpenRouter snapshots — and a
 * promise nobody can check is how a tool quietly starts phoning home.
 *
 * So the promise is made executable here: outbound I/O may exist in exactly the places
 * README names, the browser client may only call same-origin paths, and no telemetry SDK
 * may enter the dependency tree. Adding a call anywhere else fails this test, which is
 * the point: the doc then only has to name what the allowlist already enforces.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

/** Files allowed to reach the network, each one user-initiated and named in README. */
const EGRESS_ALLOWED = new Set([
  'packages/pricing/src/update.ts', // `agl pricing update` — the price snapshots
  'apps/cli/src/commands/export.ts', // `agl export --push` — the one explicit sender
  'apps/web/src/lib/api.ts', // browser -> same-origin /api on the loopback server
])

const CALL = /\b(fetch\s*\(|globalThis\.fetch\b|XMLHttpRequest|new WebSocket\s*\(|https?\.request\s*\(|net\.connect\s*\()|from '(node:http|node:https|node:net|node:tls|node:dns)'/

function sources(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'test' || entry.name === 'fixtures' || entry.name === 'node_modules') continue
      sources(full, acc)
    } else if (/\.(ts|svelte|js)$/.test(entry.name)) acc.push(full)
  }
  return acc
}

describe('the only network egress is the one README names', () => {
  const files = ['packages', 'adapters', 'apps'].flatMap((dir) =>
    readdirSync(join(ROOT, dir)).flatMap((pkg) => {
      const src = join(ROOT, dir, pkg, 'src')
      try {
        return sources(src)
      } catch {
        return []
      }
    }),
  )

  it('finds a call site only in the three user-initiated places', () => {
    const offenders = files
      .filter((file) => CALL.test(readFileSync(file, 'utf8')))
      .map((file) => relative(ROOT, file).split(sep).join('/'))
      .filter((file) => !EGRESS_ALLOWED.has(file))
    expect(offenders).toEqual([])
  })

  it('keeps the browser client on same-origin paths', () => {
    const api = readFileSync(join(ROOT, 'apps/web/src/lib/api.ts'), 'utf8')
    // Every fetch argument must be a relative path or the value of one; an absolute
    // URL here is how a "local only" dashboard starts reporting somewhere.
    for (const match of api.matchAll(/fetch\(([^,)]+)/g)) {
      expect(match[1]!.trim()).toMatch(/^(path|url|`\/|'\/)/)
    }
    expect(api).not.toMatch(/https?:\/\//)
  })

  it('has no telemetry SDK in the dependency tree', () => {
    const manifests = ['package.json', ...['packages', 'adapters', 'apps'].flatMap((dir) =>
      readdirSync(join(ROOT, dir)).map((pkg) => join(dir, pkg, 'package.json')).filter((p) => p.endsWith('.json')),
    )]
    const banned = /sentry|segment|posthog|mixpanel|amplitude|datadog|newrelic|opentelemetry/i
    const hits: string[] = []
    for (const manifest of manifests) {
      let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }
      try {
        pkg = JSON.parse(readFileSync(join(ROOT, manifest), 'utf8'))
      } catch {
        continue
      }
      for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
        if (banned.test(name)) hits.push(`${manifest}: ${name}`)
      }
    }
    expect(hits).toEqual([])
  })
})
