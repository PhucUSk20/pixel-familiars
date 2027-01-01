import * as vscode from 'vscode'
import {PhonePanel} from './phone-panel'
import { readFile, stat } from 'node:fs/promises'
import { watch, type FSWatcher } from 'node:fs'
import { homedir } from 'node:os'
import { join, isAbsolute, resolve, relative } from 'node:path'
import { randomBytes } from 'node:crypto'
import { readTheme } from '../../plugins/pixel-pet/hooks/theme'
import { CodexQuotaReader, discoverSessions, SessionTail, TailShelf, type Session } from './sessions'
import { emptySnapshot, object, combineActivity, type Preferences, type Usage } from './protocol'
import { bridgeRoot, eventPath, atomicJson, storedTheme, saveTheme, readJson } from './bridge'
import { installBridge, disableBridge } from './install'
import { bundledTheme, meadowTheme, upgradeMeadow } from './scene-theme'
import { ProjectMonitor } from './project'
import { WorkMoods, onlyBell, quietMood, type WorkMood } from './work-mood'
import { RESPONSIVE_CSS } from './layout'
import { SubagentObserver } from './subagents'
import { Legendary } from './legendary'
import { Groudon } from './groudon'
import { Arena } from './arena'
import { Kyogre } from './kyogre'
import { Deoxys } from './deoxys'
import { TurnWatch } from './turns'
import { ClaudeReducer, describeAssistant, discoverClaudeSessions } from './claude'
import { ClaudeLimits } from './claude-usage'
import type { ContextDetail } from './context-detail'
import { arenaHudState, type ArenaUsage } from './arena-hud'

const config = () => vscode.workspace.getConfiguration('pixelPet')
const home = () => config().get<string>('codexHome') || process.env.CODEX_HOME || join(homedir(), '.codex')
const claudeHome = () => config().get<string>('claudeHome') || process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')
type AssistantChoice = 'auto' | 'codex' | 'claude'
const assistantChoice = (): AssistantChoice => { const value = config().get<string>('assistant', 'auto'); return value === 'codex' || value === 'claude' ? value : 'auto' }
const kindName = (session?: Session) => session?.kind === 'claude' ? 'Claude Code' : 'Codex'
const codexExecutable = () => {
  const extension = vscode.extensions.getExtension('openai.chatgpt')
  const platform = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux'
  const architecture = process.arch === 'arm64' ? 'aarch64' : 'x86_64'
  return extension ? join(extension.extensionPath, 'bin', `${platform}-${architecture}`, process.platform === 'win32' ? 'codex.exe' : 'codex') : 'codex'
}
const preferences = (): Preferences => ({ speed: config().get('speed', 'normal'), sleepAfter: config().get('sleepAfter', 60), hud: config().get('showHud', true), targets: config().get('showTargets', false), minis: config().get('showMinis', true), statusLine: config().get('showStatusLine', true) })

class Companion implements vscode.WebviewViewProvider, vscode.Disposable {
  private view?: vscode.WebviewView
  private arenaVisible=false
  private phoneConnected=false
  private get sharingUsage(){return this.arenaVisible||this.phoneConnected}
  phoneUsage(){return this.observedUsage}
  phoneBusy(){return this.moods.current().busy}
  /** The phone has an island of its own, with its own switches. */
  phoneWork():WorkMood{return {...this.moods.current(),sessions:this.turns.lights}}
  setPhoneConnected(value:boolean){
    if(this.phoneConnected===value)return
    this.phoneConnected=value
    this.nextScan=0
    if(!this.sharingUsage)this.clearArenaUsage()
    if(!this.listens)this.turns.lights=[]
    this.updateVisibility()
  }
  private observedUsage = arenaHudState(undefined)
  private usageListeners = new Set<(usage: ArenaUsage) => void>()
  private arenaClaude?: Session
  private arenaCodex: Session[] = []
  private arenaCodexQuota = new CodexQuotaReader()

  observeUsage(listener: (usage: ArenaUsage) => void): vscode.Disposable {
    this.usageListeners.add(listener)
    listener(this.observedUsage)
    return { dispose: () => this.usageListeners.delete(listener) }
  }

  private moods = new WorkMoods()
  private turns = new TurnWatch(id=>eventPath(home(),id))
  private everySession: Session[] = []
  private moodListeners = new Set<(mood: WorkMood) => void>()
  private lastMood = ''
  /** Tells Spark whether an assistant works, checks run, and how they ended. */
  observeWork(listener: (mood: WorkMood) => void): vscode.Disposable {
    this.moodListeners.add(listener)
    listener(this.mood())
    return { dispose: () => this.moodListeners.delete(listener) }
  }
  /** A visible 3D island always hears when a turn starts or ends, for its bell. */
  private get islandListens(): boolean { return this.arenaVisible && config().get('spark3d', false) }
  /** The island on a connected phone rings as well, also while this one is hidden. */
  private get listens(): boolean { return this.islandListens || this.phoneConnected }
  private mood(): WorkMood { return this.reacts ? {...this.moods.current(),sessions:this.turns.lights} : this.islandListens ? onlyBell(this.moods.current()) : quietMood() }
  /** Only a visible 3D island that may react needs the results of checks. */
  private get reacts(): boolean { return this.islandListens && config().get('spark3dReactions', true) }
  private shareMood(): void {
    const mood = this.mood(), key = JSON.stringify(mood)
    if (key === this.lastMood) return
    this.lastMood = key
    for (const listener of this.moodListeners) listener(mood)
  }

  setArenaVisible(visible: boolean): void {
    if (this.arenaVisible === visible) return
    this.arenaVisible = visible
    this.nextScan = 0
    if (!visible) { if(!this.sharingUsage)this.clearArenaUsage(); if(!this.listens)this.turns.lights=[] }
    this.updateVisibility()
  }

  private clearArenaUsage(): void {
    this.arenaClaude = undefined
    this.arenaCodex = []
    this.arenaCodexQuota = new CodexQuotaReader()
    this.observedUsage = arenaHudState(undefined)
    for (const listener of this.usageListeners) listener(this.observedUsage)
  }

  private async updateArenaUsage(active: Usage, context?: ContextDetail): Promise<void> {
    if (!this.sharingUsage || this.disposed) return
    const claudeEnabled = config().get('claudeRateLimits', false)
    const claude = claudeEnabled ? this.claudeLimits.current() : {}
    let codex: Usage = {}
    const sessions = this.arenaCodex
    if (sessions.length) {
      try {
        const usage = await this.arenaCodexQuota.poll(sessions)
        if (this.arenaCodex === sessions) codex = usage
      } catch (error) {
        if (object(error).code !== 'ENOENT') this.reportOnce('Spark could not read the latest Codex usage.')
      }
    }
    if (!this.sharingUsage || this.disposed) return
    let claudeHp:number|undefined
    const other=this.arenaClaude
    let claudeContext:ContextDetail|undefined
    if(this.followed?.kind==='claude'){claudeHp=active.hp;claudeContext=context}
    else if(other){
      try{
        const snapshot=await this.claudeTail(other.path).poll()
        if(this.arenaClaude===other){claudeHp=snapshot.usage.hp;claudeContext=snapshot.assistant?.context}
      }catch(error){
        if(object(error).code!=='ENOENT')this.reportOnce('Spark could not read Claude context.')
      }
    }
    if(!this.sharingUsage||this.disposed)return
    const codexHp=this.followed?.kind==='codex'?active.hp??codex.hp:codex.hp
    const usage = arenaHudState({ active, codex:{...codex,hp:codexHp}, claude:{...claude,hp:claudeHp}, claudeEnabled, detail:{claude:claudeContext,codex:sessions.length?this.arenaCodexQuota.context:undefined} })
    this.observedUsage = usage
    for (const listener of this.usageListeners) listener(usage)
  }

  private sessions: Session[] = []
  private followed?: Session
  private shelf = new TailShelf()
  private tail?: SessionTail
  private hookTail?: SessionTail
  private subagents = new SubagentObserver()
  private claudeLimits = new ClaudeLimits(claudeHome, message => this.reportOnce(message))
  private lastReport = ''
  private bridgeWatcher?: FSWatcher
  private eventsWatcher?: FSWatcher
  private wakeTimer?: ReturnType<typeof setTimeout>
  private observedHome = ''
  private savedRevision = ''
  private lastActiveTheme = ''
  private pinned?: string
  private theme: unknown
  private busy = false
  private disposed = false
  private nextScan = 0
  private demo = false
  private error = ''
  private themeError = ''
  private timer?: ReturnType<typeof setInterval>
  private project?: ProjectMonitor
  private bridgeGeneration = 0
  get observing(): boolean { return Boolean(this.timer) }
  constructor(private context: vscode.ExtensionContext, private output: vscode.OutputChannel) {}

  private updateVisibility(): void {
    if (this.disposed) return
    if (this.view?.visible || this.reacts || this.phoneConnected) {
      this.project ??= new ProjectMonitor(state => {
        this.moods.project(state); this.shareMood()
        void this.view?.webview.postMessage({ type: 'project', state })
      }, error => this.report(error))
    } else {
      this.project?.dispose(); this.project = undefined; this.moods.clear()
    }
    this.shareMood()
    if (this.view?.visible || this.sharingUsage) {
      if (this.timer) return
      this.nextScan = 0
      this.timer = setInterval(() => { void this.poll() }, 250)
      void this.prepareBridge().then(() => this.poll()).catch(e => this.report(e))
    } else this.stopObserving()
  }

  private stopObserving(): void {
    ++this.bridgeGeneration
    clearInterval(this.timer); this.timer = undefined
    clearTimeout(this.wakeTimer); this.wakeTimer = undefined
    this.bridgeWatcher?.close(); this.bridgeWatcher = undefined
    this.eventsWatcher?.close(); this.eventsWatcher = undefined
    this.project?.dispose(); this.project = undefined
  }

  private async prepareBridge(): Promise<void> {
    if (!this.timer || this.disposed) return
    const generation = ++this.bridgeGeneration
    const observedHome = home()
    const directory = bridgeRoot(observedHome)
    const current = () => !this.disposed && Boolean(this.timer) && generation === this.bridgeGeneration
    await atomicJson(join(directory, 'preferences.json'), { targets: preferences().targets })
    if (!current()) return
    this.bridgeWatcher?.close(); this.eventsWatcher?.close()
    this.observedHome = observedHome
    const wake = () => {
      if (!current()) return
      clearTimeout(this.wakeTimer)
      this.wakeTimer = setTimeout(() => { if (current()) void this.syncSavedTheme().then(() => this.poll()).catch(e => this.report(e)) }, 25)
    }
    this.bridgeWatcher = watch(directory, (_event, name) => { if (name === 'theme.json') wake() })
    this.bridgeWatcher.on('error', e => this.report(e))
    // The events directory is created once; no transcript or recursive filesystem watch is needed.
    await atomicJson(join(directory, 'events', '.ready.json'), {})
    if (!current()) return
    this.eventsWatcher = watch(join(directory, 'events'), (_event, name) => { if (name?.endsWith('.jsonl')) wake() })
    this.eventsWatcher.on('error', e => this.report(e))
    await this.syncSavedTheme()
  }

  private async syncSavedTheme(): Promise<void> {
    const saved = await storedTheme(home())
    if (!saved || saved.revision === this.savedRevision) return
    this.savedRevision = saved.revision
    await this.context.globalState.update('theme', saved.theme === null ? undefined : saved.theme)
    const applied = this.context.workspaceState.get<string>('appliedRevision')
    if (applied !== saved.revision) {
      if (config().get<string>('themeFile', '')) await config().update('themeFile', '', vscode.ConfigurationTarget.Workspace)
      await this.context.workspaceState.update('appliedRevision', saved.revision)
    }
    await this.reloadTheme()
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view
    this.updateVisibility()
    view.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'dist')] }
    const script = view.webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview.js'))
    const nonce = randomBytes(16).toString('hex')
    const installedVersion: unknown = this.context.extension.packageJSON.version
    const version = typeof installedVersion === 'string' && /^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/.test(installedVersion) ? installedVersion : 'unknown'
    view.webview.html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}';"><style nonce="${nonce}">
      body{font-family:var(--vscode-font-family,system-ui,sans-serif);color:var(--vscode-foreground,#ddd);background:var(--vscode-editor-background,#1e1e1e);padding:16px;margin:0}header{display:flex;align-items:center;gap:10px;flex-wrap:wrap}h2{font-size:14px;margin:0;flex:1}button{background:var(--vscode-button-secondaryBackground,#333);color:var(--vscode-button-secondaryForeground,#eee);border:0;padding:6px 10px;cursor:pointer;border-radius:4px}button:focus-visible{outline:2px solid var(--vscode-focusBorder,#5aa9ff)}#stage{width:100%;height:130px;image-rendering:pixelated}#status{font-size:13px;min-height:20px}#connection,#activity{font-size:11px;opacity:.7;margin:8px 0;overflow-wrap:anywhere}#hud{border:2px solid #5aa9ff;padding:4px 10px;max-width:520px}.bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:7px 0}.bar label{min-width:48px;white-space:pre;font-family:monospace}.bar canvas{image-rendering:pixelated}.bar span{font-size:12px}footer{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
      #task-minis{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;font-size:11px}.task-badge{border:1px solid #555;border-radius:4px;padding:3px 6px;overflow-wrap:anywhere}.task-badge[data-state=running]{color:#9fd7ff}.task-badge[data-state=finished]{color:#8add97}.task-badge[data-state=failed]{color:#ff8585}#scene-stage{position:relative;overflow:hidden}#stage{display:block}#mini-stage{position:absolute;touch-action:none;cursor:grab;border-radius:4px}#mini-stage:active{cursor:grabbing}#mini-stage:focus-visible{outline:2px solid var(--vscode-focusBorder,#5aa9ff);background:#5aa9ff18}#mini-pet{margin-top:12px;border-top:1px solid var(--vscode-panel-border,#444);padding-top:10px}#mini-pet summary{cursor:pointer;font-size:12px}#mini-bubble{font-size:12px;min-height:32px;margin:8px 0;overflow-wrap:anywhere}#mini-review{max-width:100%;text-align:left;overflow-wrap:anywhere}#extension-version{font-size:11px;opacity:.65;margin-top:14px;overflow-wrap:anywhere}.mini-actions{display:flex;gap:8px;flex-wrap:wrap}${RESPONSIVE_CSS}</style></head><body><header><h2>Pixel Pet · AI</h2><button id="session">Session</button></header><div id="connection" role="status">Connecting…</div><main id="overview"><div id="scene-stage"><canvas id="stage" aria-label="AI pixel pet with your Mini companion"></canvas><div id="mini-stage" tabindex="0" role="button" title="Mini project: click or drag" aria-label="Mini project: click to inspect results, drag or use arrow keys to move"></div></div><div id="status"></div><div id="activity" role="status"></div><div id="task-minis" aria-label="Observed tool minis"></div><div id="hud" role="group" aria-label="Context and usage quotas"></div></main><section id="worker-result" hidden aria-live="polite"><strong id="worker-result-title"></strong><p id="worker-result-text"></p><button id="worker-result-problems">Open project problems</button> <button id="worker-result-close">Close</button></section><details id="mini-pet" open><summary>Mini project · Local</summary><button id="mini-review" title="Inspect project problems or checks"><span id="mini-project">Watching project automatically</span></button><div id="mini-bubble" role="status">Mini watches project results automatically. Click to inspect.</div><div class="mini-actions"><button id="mini-feed">Feed</button><button id="mini-play">Play</button><button id="mini-sleep">Rest</button></div></details><footer><button id="pet">Pet</button><button id="scene">Scene</button><button id="theme">Import theme</button><button id="preview">Preview</button><button id="reset">Reset</button><button id="demo">Demo</button></footer><div id="extension-version" role="note">Pixel Pet · Extension v${version}</div><script nonce="${nonce}" src="${script}"></script></body></html>`
    this.context.subscriptions.push(view.webview.onDidReceiveMessage((message: unknown) => {
      const action = object(message).type
      if (action === 'ready') {
        if (this.project) void view.webview.postMessage({ type: 'project', state: this.project.state() })
        void this.reloadTheme().then(() => this.poll(true)).catch(e => this.report(e))
      }
      if (action === 'projectInspect') void this.project?.inspect().catch(e => this.report(e))
      if (action === 'session') void vscode.commands.executeCommand('pixelPet.selectSession')
      if (action === 'theme') void vscode.commands.executeCommand('pixelPet.importTheme')
      if (action === 'pet') void this.selectPet()
      if (action === 'scene') void this.selectScene()
      if (action === 'reset') void this.resetTheme().catch(e => this.report(e))
      if (action === 'demo') this.toggleDemo()
      if (action === 'preview') void this.openPreview()
    }))
    this.context.subscriptions.push(view.onDidChangeVisibility(() => this.updateVisibility()), view.onDidDispose(() => {
      if (this.view === view) { this.view = undefined; this.updateVisibility() }
    }))
  }

  async reloadTheme(): Promise<void> {
    try {
      const configured = config().get<string>('themeFile', '')
      const imported = this.context.globalState.get<unknown>('theme')
      const path = configured ? isAbsolute(configured) ? configured : join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '', configured) : undefined
      if (path && (await stat(path)).size > 1024 * 1024) throw new Error('Theme exceeds 1 MB.')
      const data = path ? JSON.parse(await readFile(path, 'utf8')) : upgradeMeadow(imported ?? bundledTheme(JSON.parse(await readFile(vscode.Uri.joinPath(this.context.extensionUri, 'plugins/pixel-pet/assets/slime.json').fsPath, 'utf8'))))
      const result = readTheme(data)
      if (result.errors) throw new Error(result.errors.join(' '))
      this.theme = result.theme
      this.themeError = ''
      const signature = JSON.stringify([this.savedRevision, this.theme])
      if (signature !== this.lastActiveTheme) {
        this.lastActiveTheme = signature
        await atomicJson(join(bridgeRoot(home()), 'active-theme.json'), { theme: this.theme, revision: this.savedRevision, updatedAt: Date.now() })
      }
      if (result.notes.length) this.output.appendLine(`Theme repairs: ${result.notes.join('; ')}`)
      await this.view?.webview.postMessage({ type: 'theme', theme: this.theme, preferences: preferences() })
    } catch (error) {
      this.themeError = `Theme could not load: ${error instanceof Error ? error.message : String(error)}`
      this.report(error)
      // Keep the last valid theme, or use the bundled slime on first load.
      if (!this.theme) {
        this.theme = bundledTheme(JSON.parse(await readFile(vscode.Uri.joinPath(this.context.extensionUri, 'plugins/pixel-pet/assets/slime.json').fsPath, 'utf8')))
      }
      await this.view?.webview.postMessage({ type: 'theme', theme: this.theme, preferences: preferences() })
    }
  }

  private async scan(): Promise<void> {
    const roots = vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) ?? []
    const choice = assistantChoice()
    const includeCli = config().get('includeCli', false)
    let codex: Session[] = []
    if (roots.length && (choice !== 'claude' || this.sharingUsage)) {
      try { codex = (await discoverSessions(home(), roots, includeCli || this.listens)).map(session => ({ ...session, kind: 'codex' as const })) }
      // In auto mode a machine without Codex still follows Claude Code.
      catch (error) {
        if (choice !== 'claude' && (choice === 'codex' || object(error).code !== 'ENOENT')) throw error
        if (choice === 'claude' && object(error).code !== 'ENOENT') this.reportOnce('Spark could not find Codex usage logs.')
      }
    }
    const all = codex
    if (!includeCli) codex = codex.filter(session => !session.cli)
    if (this.sharingUsage) this.arenaCodex = codex
    let availableClaude: Session[]=[]
    if(roots.length&&(choice!=='codex'||this.sharingUsage)){
      try{availableClaude=await discoverClaudeSessions(claudeHome(),roots,includeCli||this.listens)}
      catch(error){
        if(choice!=='codex')throw error
        if(object(error).code!=='ENOENT')this.reportOnce('Spark could not find Claude context logs.')
      }
    }
    // The bell of the island rings for every session, also for those in a terminal.
    this.everySession = [...all, ...availableClaude]
    if (!includeCli) availableClaude = availableClaude.filter(session => !session.cli)
    if(this.sharingUsage)this.arenaClaude=availableClaude[0]
    const claude=choice==='codex'?[]:availableClaude
    this.sessions = [...(choice === 'claude' ? [] : codex), ...claude].sort((a, b) => b.modified - a.modified)
    const selected = this.pinned ? this.sessions.find(s => s.path === this.pinned) : this.sessions[0]
    // A pinned older session remains selected even if it falls outside the discovery window.
    if (selected && (this.tail?.path !== selected.path || this.followed?.id !== selected.id)) this.follow(selected)
    if (!selected && !this.pinned) { this.tail = undefined; this.hookTail = undefined; this.followed = undefined }
  }

  private claudeTail(path: string): SessionTail { return this.shelf.open(path, () => new ClaudeReducer(config().get<number>('claudeContextWindow', 0))) }
  private follow(session: Session): void {
    this.followed = session
    if (session.kind === 'claude') {
      this.tail = this.claudeTail(session.path)
      this.hookTail = undefined // The transcript already carries tool, subagent and turn lifecycles.
    } else {
      this.tail = this.shelf.open(session.path)
      this.hookTail = this.shelf.open(eventPath(home(), session.id))
    }
  }

  async poll(force = false): Promise<void> {
    if (this.busy || this.disposed || !vscode.workspace.isTrusted) return
    if (!this.view?.visible && !this.sharingUsage) return
    this.busy = true
    let arenaActive: Usage = {}, arenaContext: ContextDetail | undefined
    try {
      if (Date.now() >= this.nextScan || force) {
        try { await this.scan() } catch (error) { this.turns.lights=[]; this.shareMood(); throw error }
        this.nextScan = Date.now() + 2000
        if (this.listens) {
          try { const news = await this.turns.poll(this.everySession); this.moods.finish(news.finished); this.moods.ask(news.asked) }
          catch { this.reportOnce('Spark could not see when a turn of Claude or Codex starts or ends.') }
          this.shareMood()
        }
      }
      const logged = this.tail ? await this.tail.poll() : emptySnapshot()
      this.project?.observe(logged)
      let snapshot = logged
      const claude = this.followed?.kind === 'claude'
      let source = claude ? 'Transcript' : 'Log fallback'
      if (this.hookTail) {
        try {
          const hooked = await this.hookTail.poll()
          const sameTurn = !logged.turnId || !hooked.turnId || logged.turnId === hooked.turnId
          const explicitTurn = Boolean(logged.turnId && hooked.turnId && logged.turnId === hooked.turnId)
          if (hooked.hookAt && hooked.sessionId === logged.sessionId && sameTurn && (explicitTurn || hooked.hookAt >= (logged.activityAt ?? 0) - 15000)) {
            snapshot = combineActivity(logged, hooked); source = 'Direct hooks'
          }
        } catch (error) { if (object(error).code !== 'ENOENT') this.report(error) }
      }
      if (!claude) snapshot = await this.subagents.poll(home(), vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) ?? [], snapshot)
      this.error = ''
      // Transcripts carry no 5-hour or weekly limits; the opt-in reader supplies MP and ST.
      if (claude && config().get('claudeRateLimits', false)) snapshot.usage = { ...snapshot.usage, ...this.claudeLimits.current() }
      const summary = describeAssistant(snapshot.assistant)
      arenaContext = snapshot.assistant?.context
      arenaActive = { hp: snapshot.usage.hp, label: this.tail ? summary || kindName(this.followed) : undefined }
      if (!preferences().targets) snapshot.target = ''
      if (!preferences().targets) snapshot.toolStates = snapshot.toolStates?.map(tool => ({ ...tool, target: '' }))
      this.moods.assistant(snapshot.working && !snapshot.awaitingApproval); this.shareMood()
      // Command directories stay in the host; the UI receives only project outcomes.
      snapshot.checkStates = undefined
      await this.view?.webview.postMessage({ type: 'activity', snapshot, demo: this.demo, preferences: preferences(), connection: this.themeError || (this.tail ? `${this.pinned ? 'Pinned' : 'Following latest'} ${kindName(this.followed)} session · ${(snapshot.sessionId ?? this.followed?.id)?.slice(0, 8) ?? ''} · ${source}${summary ? ` · ${summary.split(' · ').slice(1).join(' · ')}` : ''}` : 'No local Codex or Claude Code session in this workspace. Start a turn, or select Demo.') })
    } catch (error) {
      const code = object(error).code
      const message = code === 'ENOENT' ? 'Codex sessions not found. Check Pixel Pet: Codex Home in Settings, or set Pixel Pet: Assistant to auto or claude.' : `Session observer: ${error instanceof Error ? error.message : String(error)}`
      if (message !== this.error) { this.output.appendLine(message); this.error = message }
      await this.view?.webview.postMessage({ type: 'activity', snapshot: emptySnapshot(), demo: this.demo, preferences: preferences(), connection: message })
    } finally {
      try { await this.updateArenaUsage(arenaActive, arenaContext) }
      finally { this.busy = false }
    }
  }

  async selectSession(): Promise<void> {
    try {
      await this.scan()
      const picked = await vscode.window.showQuickPick([{ label: 'Auto: latest session in this workspace', path: undefined }, ...this.sessions.map(s => ({ label: `${kindName(s)} · ${s.id.slice(0, 8)}`, description: new Date(s.modified).toLocaleString(), detail: s.cwd, path: s.path }))], { title: 'Pixel Pet: AI session (Codex or Claude Code)' })
      if (!picked) return
      this.pinned = picked.path
      const selected = this.sessions.find(s => s.path === this.pinned)
      if (selected) this.follow(selected)
      else { this.tail = undefined; this.hookTail = undefined; this.followed = undefined }
      await this.poll(true)
    } catch (error) { this.report(error); await vscode.window.showErrorMessage('Could not list AI sessions. See the Pixel Pet output channel.') }
  }

  async importTheme(): Promise<void> {
    const files = await vscode.window.showOpenDialog({ canSelectMany: false, filters: { 'Pixel Pet theme': ['json'] } })
    if (!files?.[0]) return
    try {
      const raw = await vscode.workspace.fs.readFile(files[0])
      if (raw.length > 1024 * 1024) throw new Error('Theme exceeds 1 MB.')
      const result = readTheme(JSON.parse(Buffer.from(raw).toString('utf8')))
      if (result.errors) throw new Error(result.errors.join(' '))
      await saveTheme(home(), result.theme)
      await this.syncSavedTheme()
    } catch (error) { await vscode.window.showErrorMessage(`Pixel Pet: ${error instanceof Error ? error.message : String(error)}`) }
  }
  async resetTheme(): Promise<void> {
    await saveTheme(home(), null)
    await this.syncSavedTheme()
  }
  async selectPet(): Promise<void> {
    const picked = await vscode.window.showQuickPick([
      { label: 'Slime', description: 'Blue slime in a meadow', asset: 'slime' },
      { label: 'Duck', description: 'Rubber duck in a meadow', asset: 'duck' },
      { label: 'Alien', description: 'Alien with its original space scene, props and HUD', asset: 'alien' },
    ], { title: 'Pixel Pet: Choose a bundled theme (replaces the current theme)' })
    if (!picked) return
    try {
      const value = JSON.parse(await readFile(vscode.Uri.joinPath(this.context.extensionUri, 'plugins/pixel-pet/assets', `${picked.asset}.json`).fsPath, 'utf8'))
      await saveTheme(home(), bundledTheme(value))
      await this.syncSavedTheme()
    } catch (error) { this.report(error); await vscode.window.showErrorMessage('Could not select the pet theme. See the Pixel Pet output channel.') }
  }
  async selectScene(): Promise<void> {
    const picked = await vscode.window.showQuickPick([
      { label: 'Meadow', description: 'Grass, sun, rocks, flowers and drifting clouds', scene: 'meadow' },
      { label: 'No scene', description: 'Keep the pet, props and HUD; remove the background', scene: 'none' },
    ], { title: 'Pixel Pet: Choose a scene' })
    if (!picked) return
    try {
      if (!this.theme) await this.reloadTheme()
      const value = picked.scene === 'meadow' ? meadowTheme(this.theme) : { ...object(this.theme), scene: null }
      await saveTheme(home(), value)
      await this.syncSavedTheme()
    } catch (error) { this.report(error); await vscode.window.showErrorMessage('Could not select the scene. See the Pixel Pet output channel.') }
  }
  async openPreview(): Promise<void> {
    try {
      const data = object(await readJson(join(bridgeRoot(home()), 'latest-preview.json')))
      if (typeof data.path !== 'string') { await vscode.window.showInformationMessage('Ask Codex to preview your theme using pixel-pet preview_theme first.'); return }
      const base = resolve(bridgeRoot(home()), 'previews')
      const target = resolve(data.path)
      const path = relative(base, target)
      if (path.startsWith('..') || isAbsolute(path) || !target.endsWith('.html')) throw new Error('Preview path is outside Pixel Pet previews.')
      await vscode.env.openExternal(vscode.Uri.file(target))
    } catch (error) { this.report(error); await vscode.window.showErrorMessage('Could not open the Pixel Pet preview. See the output channel.') }
  }
  toggleDemo(): void { this.demo = !this.demo; void this.poll(true) }
  settingsChanged(resetProject = false): void {
    this.nextScan = 0
    this.shelf.clear() // The settings decide how a log is read.
    const homeChanged = this.observedHome !== home()
    // Assistant, Claude home or context-window settings can change which transcript applies and how it reads.
    if (homeChanged || !this.pinned) { this.tail = undefined; this.hookTail = undefined; this.followed = undefined }
    this.clearArenaUsage()
    this.claudeLimits.reset() // A new Claude home or a switched-off reader must not keep old limits.
    if (homeChanged || resetProject) this.turns=new TurnWatch(id=>eventPath(home(),id))
    if (homeChanged) { this.pinned = undefined; this.savedRevision = '' }
    else if (this.followed) this.follow(this.followed)
    this.updateVisibility() // Reactions of the 3D island may have been switched on or off.
    if (!this.timer) return
    void this.project?.refresh(resetProject)
    if (homeChanged) void this.prepareBridge().catch(e => this.report(e))
    else void atomicJson(join(bridgeRoot(home()), 'preferences.json'), { targets: preferences().targets }).catch(e => this.report(e))
    void this.reloadTheme().then(() => this.poll(true)).catch(e => this.report(e))
  }
  async setup(): Promise<void> {
    try {
      const result = await installBridge(home(), this.context.extensionUri.fsPath, codexExecutable())
      this.output.appendLine(`Installed hook bridge and MCP. Hooks: ${result.hooks}${result.backup ? `; backup: ${result.backup}` : ''}`)
      await this.prepareBridge()
      await vscode.window.showInformationMessage('Pixel Pet hooks + MCP installed. Review the Pixel Pet observer entries with /hooks in Codex CLI, then start a new Codex session. Hook trust was not changed.')
    } catch (error) { this.report(error); await vscode.window.showErrorMessage('Pixel Pet setup failed. See the Pixel Pet output channel.') }
  }
  async disableNative(): Promise<void> {
    try {
      await disableBridge(home(), codexExecutable())
      await vscode.window.showInformationMessage('Pixel Pet native hooks and MCP registration removed. Reload all VS Code windows and restart Codex sessions to stop existing MCP processes. Panel activity continues using Log fallback.')
    } catch (error) { this.report(error); await vscode.window.showErrorMessage('Could not disable Pixel Pet native integration. See the Pixel Pet output channel.') }
  }
  reviewHooks(): void {
    const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? this.context.extensionUri.fsPath
    const terminal = vscode.window.createTerminal({ name: 'Pixel Pet · hook review', cwd, env: { CODEX_HOME: home() }, ...(process.platform === 'win32' ? { shellPath: 'powershell.exe' } : {}) })
    const quote = (value: string) => process.platform === 'win32' ? `'${value.replaceAll("'", "''")}'` : `'${value.replaceAll("'", "'\\''")}'`
    terminal.show()
    terminal.sendText(`${process.platform === 'win32' ? '& ' : ''}${quote(codexExecutable())} -C ${quote(cwd)}`)
    void vscode.window.showInformationMessage('In the Codex terminal, enter /hooks and review/trust only the Pixel Pet observer entries. Then reload VS Code and start a new Codex session.')
  }
  report(error: unknown): void { this.output.appendLine(error instanceof Error ? error.message : String(error)) }
  /** A failing poll repeats its message every few minutes; log each distinct message once. */
  private reportOnce(message: string): void { if (message !== this.lastReport) { this.lastReport = message; this.output.appendLine(message) } }
  dispose(): void { this.disposed = true; this.usageListeners.clear(); this.moodListeners.clear(); this.stopObserving() }
}

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel('Pixel Pet')
  const companion = new Companion(context, output)
  const spark=new Arena(context,{subscribe:listener=>companion.observeUsage(listener),visible:value=>companion.setArenaVisible(value),work:listener=>companion.observeWork(listener)})
  const phone=new PhonePanel(context,{usage:()=>companion.phoneUsage(),busy:()=>companion.phoneBusy(),work:()=>companion.phoneWork(),connected:on=>companion.setPhoneConnected(on),load:()=>spark.phoneLoad()})
  context.subscriptions.push(output, companion, phone,
    vscode.commands.registerCommand('pixelPet.mobileUsage',()=>phone.pair()),
    vscode.commands.registerCommand('pixelPet.forgetMobileUsage',()=>phone.forget()),
    vscode.window.registerWebviewViewProvider('pixelPet.companion', companion),
    vscode.window.registerWebviewViewProvider('pixelPet.legendary', new Legendary(context)),
    vscode.window.registerWebviewViewProvider('pixelPet.groudon', new Groudon(context)),
    vscode.window.registerWebviewViewProvider('pixelPet.deoxys', new Deoxys(context)),
    vscode.commands.registerCommand('pixelPet.openDeoxys', () => vscode.commands.executeCommand('pixelPet.deoxys.focus')),
    vscode.window.registerWebviewViewProvider('pixelPet.kyogre', new Kyogre(context)),
    vscode.commands.registerCommand('pixelPet.openKyogre', () => vscode.commands.executeCommand('pixelPet.kyogre.focus')),
    spark,
    vscode.window.registerWebviewViewProvider('pixelPet.arena',spark),
    vscode.commands.registerCommand('pixelPet.hideSpark',()=>spark.hide()),
    vscode.commands.registerCommand('pixelPet.pinSpark',()=>spark.pin()),
    vscode.commands.registerCommand('pixelPet.exportSparkCollection',()=>spark.collection('export')),
    vscode.commands.registerCommand('pixelPet.restoreSparkCollection',()=>spark.collection('restore')),
    vscode.commands.registerCommand('pixelPet.importSparkModel', () => spark.chooseModel()),
    vscode.commands.registerCommand('pixelPet.importSparkCry', () => spark.chooseCry()),
    vscode.commands.registerCommand('pixelPet.previewSparkFeast', () => spark.previewFeast()),
    vscode.commands.registerCommand('pixelPet.callSparkDisaster', () => spark.callDisaster()),
    vscode.commands.registerCommand('pixelPet.raiseSparkRuin', () => spark.raiseRuin()),
    vscode.commands.registerCommand('pixelPet.callSparkSign', () => spark.callSign()),
    vscode.commands.registerCommand('pixelPet.resetSparkModel', () => spark.chooseModel(true)),
    vscode.commands.registerCommand('pixelPet.openArena', () => spark.open()),
    vscode.commands.registerCommand('pixelPet.openGroudon', () => vscode.commands.executeCommand('pixelPet.groudon.focus')),
    vscode.commands.registerCommand('pixelPet.openLegendary', () => vscode.commands.executeCommand('pixelPet.legendary.focus')),
    vscode.commands.registerCommand('pixelPet.open', () => vscode.commands.executeCommand('pixelPet.companion.focus')),
    vscode.commands.registerCommand('pixelPet.selectSession', () => companion.selectSession()),
    vscode.commands.registerCommand('pixelPet.importTheme', () => companion.importTheme()),
    vscode.commands.registerCommand('pixelPet.selectPet', () => companion.selectPet()),
    vscode.commands.registerCommand('pixelPet.selectScene', () => companion.selectScene()),
    vscode.commands.registerCommand('pixelPet.resetTheme', () => companion.resetTheme()),
    vscode.commands.registerCommand('pixelPet.setup', () => companion.setup()),
    vscode.commands.registerCommand('pixelPet.disableNative', () => companion.disableNative()),
    vscode.commands.registerCommand('pixelPet.preview', () => companion.openPreview()),
    vscode.commands.registerCommand('pixelPet.reviewHooks', () => companion.reviewHooks()),
    vscode.commands.registerCommand('pixelPet.demo', async () => { await vscode.commands.executeCommand('pixelPet.companion.focus'); companion.toggleDemo() }),
    vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('pixelPet')) companion.settingsChanged() }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => companion.settingsChanged(true)),
    vscode.workspace.onDidSaveTextDocument(doc => {
      const themeFile = config().get<string>('themeFile', '')
      if (companion.observing && themeFile && doc.uri.fsPath === (isAbsolute(themeFile) ? themeFile : join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '', themeFile))) void companion.reloadTheme().catch(e => companion.report(e))
    }),
  )
}
