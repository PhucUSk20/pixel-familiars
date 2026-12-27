import type { ProjectState } from './project-state'

/** What Spark hears about the project: a few facts and three counters, never names, commands or text.
    `finished` counts the turns that Claude or Codex completed, and `rung` says that the last one is news.
    `asked` counts the prompts that the user sent, and `sent` says that the last one is news. */
export type WorkMood = { sessions?: import('./session-state').SessionLight[]; busy: boolean; running: boolean; failing: boolean; passed: number; fresh: boolean; finished: number; rung: boolean; asked: number; sent: boolean }
/** Clouds leave after this time even if nobody runs the checks again. */
export const GRUDGE_MS = 10 * 60_000
/** A success is only celebrated while it is news. */
export const FRESH_MS = 15_000

/** Turns the state of the checks into moments: something failed, or everything that ran has passed. */
export class WorkMoods {
  private last = new Map<string, string>()
  private busy = false
  private running = false
  private failedAt = -Infinity
  private passedAt = -Infinity
  private passed = 0
  private finished = 0
  private finishedAt = -Infinity
  private asked = 0
  private askedAt = -Infinity
  /** Something passed, but other checks are still running. */
  private pending = false
  assistant(busy: boolean): void { this.busy = busy }
  /** So many turns of any session have just been completed. */
  finish(turns: number, now = Date.now()): void { if (turns > 0) { this.finished += turns; this.finishedAt = now } }
  /** So many prompts have just been sent, in any session. */
  ask(prompts: number, now = Date.now()): void { if (prompts > 0) { this.asked += prompts; this.askedAt = now } }
  project(state: Pick<ProjectState, 'checks'>, now = Date.now()): void {
    const turned = state.checks.filter(check => this.last.get(check.name) !== check.status)
    this.last = new Map(state.checks.map(check => [check.name, check.status]))
    this.running = state.checks.some(check => check.status === 'running')
    const failed = state.checks.some(check => check.status === 'failed')
    if (turned.some(check => check.status === 'failed')) this.failedAt = now
    if (turned.some(check => check.status === 'passed')) this.pending = true
    if (failed) this.pending = false
    if (this.pending && !this.running) {
      this.pending = false; this.failedAt = -Infinity; this.passedAt = now; this.passed++
    }
  }
  /** The workspace changed or nobody watches any more. The counter stays, so an old success is not shown again. */
  clear(): void { this.last.clear(); this.busy = this.running = this.pending = false; this.failedAt = -Infinity }
  current(now = Date.now()): WorkMood {
    return { busy: this.busy, running: this.running, failing: now - this.failedAt < GRUDGE_MS, passed: this.passed, fresh: now - this.passedAt < FRESH_MS, finished: this.finished, rung: now - this.finishedAt < FRESH_MS, asked: this.asked, sent: now - this.askedAt < FRESH_MS }
  }
}
/** Preserve visual bell events. The listener decides which strokes are audible. */
export const onlyBell = ({ finished, rung, asked, sent }: WorkMood): WorkMood => ({ ...quietMood(), finished, rung, asked, sent })
export const quietMood = (): WorkMood => ({ busy: false, running: false, failing: false, passed: 0, fresh: false, finished: 0, rung: false, asked: 0, sent: false })
