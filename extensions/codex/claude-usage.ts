import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { object, type Usage } from './protocol'

/**
 * Claude Code reports its 5-hour and weekly limits to its own panel over an internal channel,
 * and never writes them to a transcript. This optional reader asks the same usage endpoint the
 * Claude Code client uses, with the access token Claude Code stores in `.credentials.json`.
 *
 * The token is read per request, sent only to api.anthropic.com, and never logged, stored or
 * posted to a webview. It is never refreshed here, and the credentials file is never written:
 * an expired token simply skips the request until Claude Code refreshes it.
 */

export const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage'
const MIN_INTERVAL_MS = 60_000
const ERROR_BACKOFF_MS = 5 * 60_000
const TIMEOUT_MS = 10_000

export type Limits = Pick<Usage, 'mp' | 'st' | 'mpReset' | 'stReset'>
type Fetch = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

/** The stored access token while it is still valid, else undefined. */
export async function claudeAccessToken(home: string, now = Date.now()): Promise<string | undefined> {
  let raw: string
  try { raw = await readFile(join(home, '.credentials.json'), 'utf8') }
  catch (error) { if (object(error).code === 'ENOENT') return undefined; throw error }
  const oauth = object(object(JSON.parse(raw)).claudeAiOauth)
  const token = oauth.accessToken
  const expires = typeof oauth.expiresAt === 'number' ? oauth.expiresAt : Infinity
  return typeof token === 'string' && token.length > 0 && expires > now ? token : undefined
}

const window = (value: unknown): { left?: number; reset?: number } => {
  const data = object(value)
  const used = typeof data.utilization_precise === 'number' ? data.utilization_precise : data.utilization
  if (typeof used !== 'number' || !Number.isFinite(used)) return {}
  const reset = typeof data.resets_at === 'string' ? Date.parse(data.resets_at) : NaN
  return { left: Math.round(Math.max(0, Math.min(100, 100 - used))), reset: Number.isFinite(reset) ? Math.round(reset / 1000) : undefined }
}

/** MP is the 5-hour window left, ST the 7-day window left; resets are Unix seconds, as for Codex. */
export function limitsFrom(response: unknown): Limits {
  const data = object(response)
  const five = window(data.five_hour)
  const seven = window(data.seven_day)
  const limits: Limits = {}
  if (five.left !== undefined) { limits.mp = five.left; if (five.reset !== undefined) limits.mpReset = five.reset }
  if (seven.left !== undefined) { limits.st = seven.left; if (seven.reset !== undefined) limits.stReset = seven.reset }
  return limits
}

/** Cached, rate-limited reader. `current()` never waits on the network; it starts a refresh when due. */
export class ClaudeLimits {
  private cached: Limits = {}
  private nextAt = 0
  private pending?: Promise<void>
  private revision = 0
  // `fetch` is looked up per request, so a host without it can still activate the extension.
  constructor(private home: () => string, private report: (message: string) => void, private fetcher: Fetch = (url, init) => (globalThis.fetch as unknown as Fetch)(url, init), private clock: () => number = Date.now) {}

  current(): Limits {
    if (!this.pending && this.clock() >= this.nextAt) this.pending = this.refresh().finally(() => { this.pending = undefined })
    return { ...this.cached }
  }

  /** Waits for a refresh in progress; for tests and the first paint. */
  async settled(): Promise<Limits> { await this.pending; return { ...this.cached } }

  reset(): void { this.revision++; this.cached = {}; this.nextAt = 0 }

  private async refresh(): Promise<void> {
    const revision = this.revision
    this.nextAt = this.clock() + MIN_INTERVAL_MS
    try {
      const token = await claudeAccessToken(this.home(), this.clock())
      if (!token || revision !== this.revision) return
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
      try {
        const response = await this.fetcher(USAGE_URL, { headers: { Authorization: `Bearer ${token}`, 'anthropic-beta': 'oauth-2025-04-20', 'User-Agent': 'pixel-familiars' }, signal: controller.signal })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const limits = limitsFrom(await response.json())
        if (revision === this.revision) this.cached = limits
      } finally { clearTimeout(timer) }
    } catch (error) {
      if (revision !== this.revision) return
      // Keep the last reading; never include the token or the response body in a message.
      this.nextAt = this.clock() + ERROR_BACKOFF_MS
      const detail = error instanceof Error && error.name === 'AbortError' ? 'timed out' :
        error instanceof Error && /^HTTP [1-5][0-9]{2}$/.test(error.message) ? error.message : 'request failed'
      this.report('Claude usage limits unavailable: ' + detail)
    }
  }
}
