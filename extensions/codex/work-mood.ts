import type { ProjectState } from './project-state'

/** What Spark hears about the project: four facts and a counter, never names, commands or text. */
export type WorkMood = { busy: boolean; running: boolean; failing: boolean; passed: number; fresh: boolean }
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
  /** Something passed, but other checks are still running. */
  private pending = false
  assistant(busy: boolean): void { this.busy = busy }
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
    return { busy: this.busy, running: this.running, failing: now - this.failedAt < GRUDGE_MS, passed: this.passed, fresh: now - this.passedAt < FRESH_MS }
  }
}
export const quietMood = (): WorkMood => ({ busy: false, running: false, failing: false, passed: 0, fresh: false })
