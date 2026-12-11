import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ClaudeLimits, USAGE_URL, claudeAccessToken, limitsFrom } from '../claude-usage'

const SAMPLE = {
  five_hour: { utilization: 21, utilization_precise: 20.6, resets_at: '2026-12-09T17:20:00.911485+00:00' },
  seven_day: { utilization: 3, utilization_precise: 2.8, resets_at: '2026-12-11T07:00:00.911503+00:00' },
  seven_day_opus: null,
}

async function withHome(credentials: unknown, run: (home: string) => Promise<void>) {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-claude-usage-'))
  try {
    if (credentials !== undefined) await writeFile(join(home, '.credentials.json'), JSON.stringify(credentials))
    await run(home)
  } finally { await rm(home, { recursive: true, force: true }) }
}

test('limits are the share left, rounded, with Unix-second resets', () => {
  assert.deepEqual(limitsFrom(SAMPLE), { mp: 79, mpReset: Math.round(Date.parse('2026-12-09T17:20:00.911Z') / 1000), st: 97, stReset: Math.round(Date.parse('2026-12-11T07:00:00.912Z') / 1000) })
  assert.deepEqual(limitsFrom({ five_hour: null, seven_day: { utilization: 140 } }), { st: 0 })
  assert.deepEqual(limitsFrom('nonsense'), {})
})

test('the token is used only while unexpired and present', async () => {
  await withHome({ claudeAiOauth: { accessToken: 'tok', expiresAt: 2000 } }, async home => {
    assert.equal(await claudeAccessToken(home, 1000), 'tok')
    assert.equal(await claudeAccessToken(home, 3000), undefined)
  })
  await withHome(undefined, async home => assert.equal(await claudeAccessToken(home), undefined))
  await withHome({ other: true }, async home => assert.equal(await claudeAccessToken(home), undefined))
})

test('the reader caches, waits a minute between requests, and sends the token only to the usage URL', async () => {
  await withHome({ claudeAiOauth: { accessToken: 'secret-token', expiresAt: Number.MAX_SAFE_INTEGER } }, async home => {
    let now = 1_000_000
    const calls: { url: string; auth: string }[] = []
    const fetcher = async (url: string, init: { headers: Record<string, string> }) => {
      calls.push({ url, auth: init.headers.Authorization })
      return { ok: true, status: 200, json: async () => SAMPLE }
    }
    const reader = new ClaudeLimits(() => home, () => {}, fetcher, () => now)
    assert.deepEqual(reader.current(), {})
    assert.equal((await reader.settled()).mp, 79)
    reader.current(); await reader.settled()
    assert.equal(calls.length, 1)
    now += 61_000
    reader.current(); await reader.settled()
    assert.equal(calls.length, 2)
    assert.deepEqual(calls[0], { url: USAGE_URL, auth: 'Bearer secret-token' })
  })
})

test('failures keep the last reading, back off, and never report the token', async () => {
  await withHome({ claudeAiOauth: { accessToken: 'secret-token' } }, async home => {
    let now = 0, fail = false, calls = 0
    const messages: string[] = []
    const fetcher = async () => { calls++; return fail ? { ok: false, status: 401, json: async () => ({ token: 'secret-token' }) } : { ok: true, status: 200, json: async () => SAMPLE } }
    const reader = new ClaudeLimits(() => home, message => messages.push(message), fetcher, () => now)
    reader.current(); await reader.settled()
    fail = true; now += 61_000
    reader.current(); await reader.settled()
    assert.equal(reader.current().st, 97)
    now += 61_000; reader.current(); await reader.settled()
    assert.equal(calls, 2, 'backs off five minutes after a failure')
    assert.deepEqual(messages, ['Claude usage limits unavailable: HTTP 401'])
    assert.equal(messages.some(message => message.includes('secret')), false)
    reader.reset()
    assert.deepEqual(reader.current(), {})
  })
})
