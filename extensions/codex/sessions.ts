import { open, readdir, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { join, resolve } from 'node:path'
import { SessionReducer, codexUsage, object, type Snapshot } from './protocol'
import type { ArenaLimits } from './arena-hud'
import { codexContext, type ContextDetail } from './context-detail'

export type Session = { path: string; id: string; cwd: string; modified: number; kind?: 'codex' | 'claude'; /** It runs in a terminal, not in an editor. */ cli?: true }
/** Turns transcript records into a Snapshot. SessionReducer reads Codex; ClaudeReducer reads Claude Code. */
export type TranscriptReducer = { apply(record: unknown): void; current(): Snapshot }
const normalize = (path: string) => {
  const windows = /^[a-z]:[\\/]/i.test(path)
  const normal = path.replace(/\\/g, '/').replace(/\/+$/, '')
  return windows ? normal.toLowerCase() : normal
}
export function matchesWorkspace(cwd: string, roots: string[]): boolean {
  const folder = normalize(cwd)
  return roots.some(root => {
    const workspace = normalize(root)
    return folder === workspace || folder.startsWith(workspace + '/')
  })
}

async function metadata(path: string): Promise<Record<string, unknown>> {
  const handle = await open(path, 'r')
  try {
    const buffer = Buffer.alloc(256 * 1024)
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
    const first = buffer.subarray(0, bytesRead).toString('utf8').split('\n')[0]
    const row = object(JSON.parse(first))
    return row.type === 'session_meta' ? object(row.payload) : {}
  } finally { await handle.close() }
}

/** Scan recent date folders, rather than repeatedly walking every historical transcript. */
export async function discoverSessions(home: string, roots: string[], includeCli = false, parentId?: string): Promise<Session[]> {
  const base = join(home, 'sessions')
  const directories: string[] = []
  const years = (await readdir(base, { withFileTypes: true })).filter(d => d.isDirectory() && /^\d{4}$/.test(d.name)).sort((a, b) => b.name.localeCompare(a.name))
  outer: for (const year of years) {
    const yearPath = join(base, year.name)
    const months = (await readdir(yearPath, { withFileTypes: true })).filter(d => d.isDirectory()).sort((a, b) => b.name.localeCompare(a.name))
    for (const month of months) {
      const monthPath = join(yearPath, month.name)
      const days = (await readdir(monthPath, { withFileTypes: true })).filter(d => d.isDirectory()).sort((a, b) => b.name.localeCompare(a.name))
      for (const day of days) {
        directories.push(join(monthPath, day.name))
        if (directories.length >= 14) break outer
      }
    }
  }
  const candidates: { path: string; modified: number }[] = []
  for (const directory of directories) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue
      const path = join(directory, entry.name)
      try { candidates.push({ path, modified: (await stat(path)).mtimeMs }) }
      catch (error) { if (object(error).code !== 'ENOENT') throw error }
    }
  }
  const sessions: Session[] = []
  for (const candidate of candidates.sort((a, b) => b.modified - a.modified).slice(0, 200)) {
    try {
      const meta = await metadata(candidate.path)
      const source = meta.source
      const vscode = source === 'vscode' || meta.originator === 'codex_vscode'
      const parent = object(object(object(source).subagent).thread_spawn).parent_thread_id
      if (parentId ? parent !== parentId : !vscode && !(includeCli && source === 'cli')) continue
      if (typeof meta.cwd !== 'string' || !matchesWorkspace(meta.cwd, roots)) continue
      sessions.push({ ...candidate, id: String(meta.id ?? meta.session_id ?? ''), cwd: meta.cwd, ...(!parentId && !vscode && { cli: true as const }) })
    } catch (error) {
      if (object(error).code === 'ENOENT' || error instanceof SyntaxError) continue
      throw error
    }
  }
  return sessions
}

/** Incremental, bounded JSONL reader. A split UTF-8 sequence stays buffered until its newline. */
export class SessionTail {
  private position = 0
  private pending = Buffer.alloc(0)
  private discarding = false
  private reducer: TranscriptReducer
  private lastSize = -1
  private lastModified = -1
  malformed = 0
  caughtUp = false
  constructor(readonly path: string, private create: () => TranscriptReducer = () => new SessionReducer()) { this.reducer = create() }

  async poll(): Promise<Snapshot> {
    const handle = await open(this.path, 'r')
    try {
      const info = await handle.stat()
      if (info.size < this.position || (info.size === this.lastSize && info.mtimeMs !== this.lastModified)) {
        this.position = 0; this.pending = Buffer.alloc(0); this.discarding = false; this.reducer = this.create()
      }
      this.lastSize = info.size; this.lastModified = info.mtimeMs
      // Replay at most 4 MB per tick so a large history never blocks the extension host.
      const end = Math.min(info.size, this.position + 4 * 1024 * 1024)
      while (this.position < end) {
        const buffer = Buffer.alloc(Math.min(64 * 1024, end - this.position))
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, this.position)
        if (!bytesRead) break
        this.position += bytesRead
        this.consume(buffer.subarray(0, bytesRead))
      }
      this.caughtUp = this.position >= info.size && this.pending.length === 0 && !this.discarding
      return this.reducer.current()
    } finally { await handle.close() }
  }

  private consume(chunk: Buffer): void {
    let buffer = Buffer.concat([this.pending, chunk])
    this.pending = Buffer.alloc(0)
    let newline: number
    while ((newline = buffer.indexOf(10)) >= 0) {
      const line = buffer.subarray(0, newline)
      buffer = buffer.subarray(newline + 1)
      if (this.discarding) { this.discarding = false; continue }
      if (!line.length) continue
      try { this.reducer.apply(JSON.parse(line.toString('utf8'))) } catch { this.malformed++ }
    }
    // Prompts may be huge. Skip oversized records, including their remainder, without retaining them.
    if (buffer.length > 2 * 1024 * 1024) { this.discarding = true; this.malformed++ }
    else if (!this.discarding) this.pending = Buffer.from(buffer)
  }
}

/** Reads only the end of a Codex log to find the most recent account quota report. */
export class CodexQuotaTail {
  private nextReadAt = 0
  private last?: { size: number; modified: number; inode: number; device: number; usage: ArenaLimits }
  /** When Codex wrote the quota and context in the last result, from the records rather than the file time. */
  limitsAt?: number
  contextAt?: number
  /** What filled the context then. */
  context?: ContextDetail

  constructor(readonly path: string) {}

  async poll(now = Date.now()): Promise<ArenaLimits> {
    if (this.last && now < this.nextReadAt) return this.last.usage
    const handle = await open(this.path, 'r')
    try {
      const { size, mtimeMs: modified, ino: inode, dev: device } = await handle.stat()
      this.nextReadAt = now + 1000
      const previous = this.last
      const sameFile = previous?.inode === inode && previous.device === device
      if (sameFile && previous.size === size && previous.modified === modified) return previous.usage

      const start = Math.max(0, size - 2 * 1024 * 1024)
      const buffer = Buffer.alloc(size - start)
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, start)
      const appended = sameFile && size > previous.size
      let usage = appended ? previous.usage : {}
      if (!appended) { this.limitsAt = undefined; this.contextAt = undefined; this.context = undefined }
      const bytes = buffer.subarray(0, bytesRead)
      let context:number|undefined, foundLimits=false
      for (let end = bytes.lastIndexOf(10); end > 0;) {
        const before = bytes.lastIndexOf(10, end - 1)
        if (before < 0 && start > 0) break
        const row = bytes.subarray(before + 1, end)
        end = before
        if (!row.includes('\"token_count\"')) continue
        try {
          const record = object(JSON.parse(row.toString('utf8')))
          const payload = object(record.payload)
          if (record.type !== 'event_msg' || payload.type !== 'token_count') continue
          const { hp, mp, st, mpReset, stReset } = codexUsage(payload)
          const written = Date.parse(String(record.timestamp))
          const reportedAt = Number.isNaN(written) ? modified : written
          if (context === undefined && hp !== undefined) { context = hp; this.contextAt = reportedAt; this.context = codexContext(payload) }
          if (!foundLimits && (mp !== undefined || st !== undefined)) {
            usage = { hp: usage.hp, mp, st, mpReset, stReset }
            foundLimits = true
            this.limitsAt = reportedAt
          }
          if (foundLimits && context !== undefined) break
        } catch { /* Ignore a malformed transcript line. */ }
      }
      if (context !== undefined) usage = { ...usage, hp:context }
      this.last = { size, modified, inode, device, usage }
      return usage
    } finally { await handle.close() }
  }
}

// Codex leaves an empty transcript behind for each unused chat, so look well past the first few.
const QUOTA_SESSIONS = 20

/**
 * Finds the latest quota across recent sessions. File times cannot pick the session: Windows may not
 * update them while Codex holds a transcript open, and a new chat has no quota until its first reply.
 */
export class CodexQuotaReader {
  private tails = new Map<string, CodexQuotaTail>()
  /** What fills the context of the conversation that was used last. */
  context?: ContextDetail

  async poll(sessions: readonly Pick<Session, 'path'>[], now = Date.now()): Promise<ArenaLimits> {
    const recent = sessions.slice(0, QUOTA_SESSIONS)
    this.tails = new Map(recent.map(({ path }) => [path, this.tails.get(path) ?? new CodexQuotaTail(path)]))
    let limits: { at: number; usage: ArenaLimits } | undefined
    let context: { at: number; usage: ArenaLimits; detail?: ContextDetail } | undefined
    let failure: unknown
    for (const tail of this.tails.values()) {
      try {
        const usage = await tail.poll(now)
        if (tail.limitsAt !== undefined && (!limits || tail.limitsAt > limits.at)) limits = { at: tail.limitsAt, usage }
        if (tail.contextAt !== undefined && (!context || tail.contextAt > context.at)) context = { at: tail.contextAt, usage, detail: tail.context }
      } catch (error) {
        if (object(error).code !== 'ENOENT') failure ??= error
      }
    }
    this.context = context?.detail
    const found = limits ?? context
    if (!found && failure) throw failure
    return found ? { ...found.usage, hp: context?.usage.hp } : {}
  }
}

/** Read-only diagnostic used in development, returning aggregates only. */
export async function inspectSession(path: string): Promise<Snapshot> {
  const reader = createInterface({ input: createReadStream(resolve(path)), crlfDelay: Infinity })
  const reducer = new SessionReducer()
  for await (const line of reader) {
    try { reducer.apply(JSON.parse(line)) } catch { /* Ignore an incomplete final write. */ }
  }
  return reducer.current()
}
