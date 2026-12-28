import { open, readdir, stat } from 'node:fs/promises'
import { join, basename, resolve } from 'node:path'
import { commandCheck, type CommandCheck } from './checks'
import { toolMode, targetOf, type ToolMode } from '../../plugins/pixel-pet/hooks/status'
import { SessionReducer, object, type AssistantInfo, type Snapshot } from './protocol'
import { Heads, matchesWorkspace, type Session } from './sessions'
import { ContextMeter } from './context-detail'

/**
 * Claude Code (CLI or the VS Code extension) appends one JSONL transcript per session under
 * `<CLAUDE_CONFIG_DIR>/projects/<encoded cwd>/<session id>.jsonl`. This module observes those
 * transcripts read-only. Like the Codex observer it keeps tool kinds, short targets, token counts,
 * the model name and the session title; never prompts, replies, reasoning or tool output.
 */

const DEFAULT_WINDOW = 200_000
const LARGE_WINDOW = 1_000_000
const MAX_CANDIDATES = 100
const HEAD_BYTES = 256 * 1024
export const TURN_END = new Set(['end_turn', 'stop_sequence', 'max_tokens', 'refusal'])

/** Claude Code names a project folder after its cwd with every non-alphanumeric character replaced by `-`. */
export const encodeProjectPath = (path: string): string => path.replace(/[^a-zA-Z0-9]/g, '-')

const finite = (value: unknown): number => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0
const text = (value: unknown): string => typeof value === 'string' ? value : ''

/** The window HP is measured against. A configured value wins; otherwise a 1M hint or usage beyond 200k selects 1M. */
export function claudeContextWindow(model: string | undefined, used: number, configured = 0): number {
  if (configured > 0) return configured
  if (/\[1m\]/i.test(model ?? '') || /^claude-(?:opus|sonnet)-5/.test(model ?? '') || used > DEFAULT_WINDOW) return LARGE_WINDOW
  return DEFAULT_WINDOW
}

/** Tokens the last request sent: fresh input plus cache writes and reads. */
export function contextTokens(usage: unknown): number {
  const data = object(usage)
  return finite(data.input_tokens) + finite(data.cache_creation_input_tokens) + finite(data.cache_read_input_tokens)
}

const ideEntrypoint = (entrypoint: string) => /vscode|jetbrains|ide/i.test(entrypoint)

async function head(path: string): Promise<{ id: string; cwd: string; entrypoint: string } | undefined> {
  const handle = await open(path, 'r')
  try {
    const buffer = Buffer.alloc(HEAD_BYTES)
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
    for (const line of buffer.subarray(0, bytesRead).toString('utf8').split('\n')) {
      let row: Record<string, unknown>
      try { row = object(JSON.parse(line)) } catch { continue } // The last line may be cut by the head limit.
      if (typeof row.cwd === 'string' && row.cwd) {
        return { id: text(row.sessionId) || basename(path, '.jsonl'), cwd: row.cwd, entrypoint: text(row.entrypoint) }
      }
    }
    return undefined
  } finally { await handle.close() }
}

const heads = new Heads(head)

/** Recent Claude Code sessions whose cwd is inside a workspace folder, newest first. */
export async function discoverClaudeSessions(home: string, roots: string[], includeCli = false): Promise<Session[]> {
  const base = join(home, 'projects')
  let folders: string[]
  try {
    folders = (await readdir(base, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name)
  } catch (error) {
    if (object(error).code === 'ENOENT') return []
    throw error
  }
  // The encoding is lossy (`a-b` and `a/b` collide), so the folder name only preselects; the cwd inside decides.
  const prefixes = roots.map(root => encodeProjectPath(root).toLowerCase())
  const matching = folders.filter(name => prefixes.some(prefix => name.toLowerCase() === prefix || name.toLowerCase().startsWith(prefix + '-')))
  const candidates: { path: string; modified: number; inode: number; size: number }[] = []
  for (const folder of matching) {
    const directory = join(base, folder)
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue
      const path = join(directory, entry.name)
      try { const { mtimeMs, ino, size } = await stat(path); candidates.push({ path, modified: mtimeMs, inode: ino, size }) }
      catch (error) { if (object(error).code !== 'ENOENT') throw error }
    }
  }
  const sessions: Session[] = []
  for (const candidate of candidates.sort((a, b) => b.modified - a.modified).slice(0, MAX_CANDIDATES)) {
    try {
      const { path, modified } = candidate, meta = await heads.of(path, candidate)
      if (!meta || !matchesWorkspace(meta.cwd, roots)) continue
      if (!includeCli && meta.entrypoint && !ideEntrypoint(meta.entrypoint)) continue
      sessions.push({ path, modified, id: meta.id, cwd: meta.cwd, kind: 'claude', ...(meta.entrypoint && !ideEntrypoint(meta.entrypoint) && { cli: true as const }) })
    } catch (error) {
      if (object(error).code === 'ENOENT') continue
      throw error
    }
  }
  return sessions
}

const contentBlocks = (message: unknown): Record<string, unknown>[] => {
  const content = object(message).content
  return Array.isArray(content) ? content.map(object) : []
}
const messageText = (message: unknown): string => {
  const content = object(message).content
  if (typeof content === 'string') return content
  return contentBlocks(message).filter(block => block.type === 'text').map(block => text(block.text)).join('\n')
}
const classify = (name: string, input: unknown): { mode: ToolMode; target: string } => ({
  mode: toolMode(name),
  target: targetOf(name, object(input)).replace(/[\u0000-\u001f\u007f]/g, ''),
})

/**
 * Translates Claude Code transcript rows into the hook events SessionReducer already understands,
 * so tool workers, subagent minis, turns and errors behave exactly as they do for Codex hooks.
 */
export class ClaudeReducer {
  private inner = new SessionReducer()
  private agents = new Set<string>()
  private usageMessage = ''
  private meter = new ContextMeter()
  private checks = new Map<string, CommandCheck>()
  private info: AssistantInfo = { name: 'Claude Code', outputTokens: 0, turns: 0, toolCalls: 0 }
  constructor(private configuredWindow = 0) {}

  apply(record: unknown): void {
    const row = object(record)
    if (row.type === 'ai-title' && typeof row.aiTitle === 'string') { this.info.title = row.aiTitle.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 80); return }
    // Subagent turns are summarized by their parent's Agent tool call.
    if (row.isSidechain === true) return
    if (typeof row.timestamp !== 'string') return
    if (typeof row.version === 'string') this.info.version = row.version.slice(0, 32)
    if (typeof row.entrypoint === 'string') this.info.entrypoint = row.entrypoint.slice(0, 32)
    if (typeof row.sessionId === 'string' && !this.inner.snapshot.sessionId) this.inner.snapshot.sessionId = row.sessionId.slice(0, 256)
    if (row.type === 'attachment') { const queued = object(row.attachment); if (queued.type === 'queued_command') this.meter.prompt(queued.prompt) }
    if (row.type === 'assistant') this.assistant(row)
    else if (row.type === 'user') this.user(row)
    else if (row.type === 'system') this.system(row)
  }

  private emit(row: Record<string, unknown>, event: string, extra: Record<string, unknown> = {}): void {
    this.inner.apply({ type: 'pixel_pet_hook', timestamp: row.timestamp, payload: { event, ...extra } })
  }

  private assistant(row: Record<string, unknown>): void {
    const message = object(row.message)
    const model = text(message.model)
    if (model && model !== '<synthetic>') {
      this.info.model = model.slice(0, 64)
      const used = contextTokens(message.usage)
      // Every content block of one response is its own row carrying the same usage; count it once.
      const id = text(message.id)
      if (used > 0 && id !== this.usageMessage) {
        this.usageMessage = id
        const window = claudeContextWindow(model, used, this.configuredWindow)
        this.info.contextTokens = used
        this.info.contextWindow = window
        this.info.outputTokens += finite(object(message.usage).output_tokens)
        this.inner.snapshot.usage = { hp: Math.round(Math.max(0, Math.min(100, 100 - used / window * 100))) }
      }
    }
    if (model !== '<synthetic>') {
      const used = contextTokens(message.usage), detail = this.meter.message(text(message.id), contentBlocks(message), used, claudeContextWindow(model, used, this.configuredWindow), finite(object(message.usage).output_tokens))
      if (detail) this.info.context = { ...detail, model: modelLabel(model), cached: finite(object(message.usage).cache_read_input_tokens) }
    }
    let usedTool = false
    for (const block of contentBlocks(message)) {
      if (block.type !== 'tool_use' || typeof block.id !== 'string') continue
      usedTool = true
      const name = text(block.name)
      if (/^mcp__pixel[-_]pet__/.test(name)) continue
      const tool = classify(name, block.input)
      this.info.toolCalls++
      this.emit(row, 'PreToolUse', { callId: block.id.slice(0, 256), ...tool })
      this.startCheck(row, block.id.slice(0, 256), name, object(block.input))
      if (tool.mode === 'agent') { this.agents.add(block.id); this.emit(row, 'SubagentStart', { agentId: block.id.slice(0, 256) }) }
    }
    if (row.isApiErrorMessage === true) { this.inner.snapshot.errorAt = Date.parse(String(row.timestamp)) || Date.now(); this.emit(row, 'Stop'); return }
    if (!usedTool && TURN_END.has(text(message.stop_reason))) { this.emit(row, 'Stop'); return }
    if (!usedTool) this.emit(row, 'SessionStart') // Text or thinking: activity without a lifecycle change.
  }

  private user(row: Record<string, unknown>): void {
    const results = contentBlocks(row.message).filter(block => block.type === 'tool_result' && typeof block.tool_use_id === 'string')
    for (const result of results) {
      const id = String(result.tool_use_id).slice(0, 256)
      const failed = result.is_error === true
      this.meter.result(String(result.tool_use_id), result.content)
      this.emit(row, 'PostToolUse', { callId: id, failed })
      this.endCheck(row, id, result, failed)
      if (this.agents.delete(id)) this.emit(row, 'SubagentStop', { agentId: id, failed })
    }
    if (!results.length) {
      const { content } = object(row.message)
      if (row.isCompactSummary === true) this.meter.summary(content)
      else if (row.isMeta === true) this.meter.hidden(content)
      else this.meter.prompt(content)
    }
    if (results.length || row.isMeta === true) return
    const prompt = messageText(row.message).trimStart()
    if (prompt.startsWith('[Request interrupted by user')) { this.emit(row, 'Interrupt'); return }
    // Local slash commands such as /compact or /model do not start a model turn.
    if (!prompt || prompt.startsWith('<command-') || prompt.startsWith('<local-command')) return
    this.info.turns++
    this.emit(row, 'UserPromptSubmit', typeof row.promptId === 'string' ? { turnId: row.promptId.slice(0, 256) } : {})
  }

  /** Remembers that a known check started: its short name and folder, never the command. */
  private startCheck(row: Record<string, unknown>, id: string, tool: string, input: Record<string, unknown>): void {
    if (tool !== 'Bash' && tool !== 'PowerShell' || input.run_in_background === true) return
    // Claude often enters a folder first: `cd app && npm test` still ends with the result of the check.
    const step = text(input.command).trim().match(/^cd\s+("[^"$`]+"|'[^']+'|[^\s;&|<>$`]+)\s*&&\s*([\s\S]+)$/)
    const name = commandCheck(step?.[2] ?? input.command), base = text(row.cwd)
    const cwd = step ? resolve(base, step[1].replace(/^(["'])(.*)\1$/, '$2')) : base
    const at = Date.parse(String(row.timestamp))
    if (!name || !base || cwd.length > 4096 || !Number.isFinite(at)) return
    this.checks.set(id, { id, name, cwd, startedAt: at })
    while (this.checks.size > 64) this.checks.delete(this.checks.keys().next().value!)
  }
  private endCheck(row: Record<string, unknown>, id: string, result: Record<string, unknown>, failed: boolean): void {
    const check = this.checks.get(id), at = Date.parse(String(row.timestamp))
    if (!check || !Number.isFinite(at)) return
    // Claude starts the result of a failed command with its exit code. Any other error means that it was refused or stopped.
    const content = typeof result.content === 'string' ? result.content : text(contentBlocks(result)[0]?.text)
    const exitCode = failed ? Number(content.match(/^(?:Error: )?Exit code (\d+)/)?.[1] ?? NaN) : 0
    const stopped = object(row.toolUseResult).interrupted === true || object(row.toolUseResult).backgroundTaskId !== undefined || Number.isNaN(exitCode)
    this.checks.set(id, { ...check, endedAt: at, ...(stopped ? { cancelled: true } : { exitCode, failed: exitCode !== 0 }) })
  }

  private system(row: Record<string, unknown>): void {
    if (row.subtype === 'api_error' && row.level === 'error') this.inner.snapshot.errorAt = Date.parse(String(row.timestamp)) || Date.now()
    if (row.subtype === 'compact_boundary') { this.usageMessage = ''; this.meter.compact(object(row.compactMetadata).preTokens); this.emit(row, 'PostCompact') }
  }

  current(): Snapshot {
    return { ...this.inner.current(), ...(this.checks.size && { checkStates: [...this.checks.values()].map(check => ({ ...check })) }), assistant: { ...this.info, ...(this.info.context && { context: { ...this.info.context, output: this.info.outputTokens, turns: this.info.turns, tools: this.info.toolCalls } }) } }
  }
}

const compact = (tokens: number): string => tokens >= 1_000_000 ? `${+(tokens / 1_000_000).toFixed(1)}M` : tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens)

/** `claude-opus-5-5` → `Opus 5.5`; unknown names pass through. */
export function modelLabel(model: string | undefined): string {
  const match = model?.match(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(\[1m\])?$/i)
  if (!match) return model ?? ''
  return `${match[1][0].toUpperCase()}${match[1].slice(1)} ${match[2]}${match[3] ? '.' + match[3] : ''}${match[4] ? ' 1M' : ''}`
}

/** A one-line summary for the Companion status and the Arena header. */
export function describeAssistant(info: AssistantInfo | undefined): string {
  if (!info) return ''
  const parts = [info.name]
  if (info.model) parts.push(modelLabel(info.model))
  if (info.contextTokens !== undefined && info.contextWindow) parts.push(`ctx ${compact(info.contextTokens)}/${compact(info.contextWindow)}`)
  if (info.outputTokens) parts.push(`out ${compact(info.outputTokens)}`)
  if (info.turns) parts.push(`${info.turns} turn${info.turns === 1 ? '' : 's'}`)
  if (info.toolCalls) parts.push(`${info.toolCalls} tool${info.toolCalls === 1 ? '' : 's'}`)
  return parts.join(' · ')
}
