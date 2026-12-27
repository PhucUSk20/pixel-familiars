import type { Usage } from './protocol'
import { contextDetail, type ContextDetail } from './context-detail'

export type ArenaLimits = Pick<Usage, 'hp' | 'mp' | 'st' | 'mpReset' | 'stReset'>
export type ArenaUsage = {
  active: Pick<Usage, 'hp' | 'label'>
  codex: ArenaLimits
  claude: ArenaLimits
  claudeEnabled: boolean
  /** What fills the context of the latest conversations. */
  detail?: { claude?: ContextDetail; codex?: ContextDetail }
}

/** Only numeric usage metadata and a short assistant label cross into the Arena; no activity or transcript data. */
export function arenaUsage(value:unknown):Usage {
 const input=value&&typeof value==='object'?value as Record<string,unknown>:{}
 const result:Usage={}
 for(const key of ['hp','mp','st','mpReset','stReset'] as const){
  const v=input[key]
  if(typeof v==='number'&&Number.isFinite(v)&&v>=0)result[key]=key.endsWith('Reset')?v:Math.max(0,Math.min(100,v))
 }
 if(typeof input.label==='string')result.label=input.label.replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,120)
 return result
}
export function arenaReset(timestamp:number|undefined,now:number):string {
 if(timestamp===undefined)return 'reset —'
 const minutes=Math.max(0,Math.ceil((timestamp*1000-now)/60000))
 const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60),mins=minutes%60
 return 'reset '+(days?`${days}d ${hours}h`:hours?`${hours}h ${mins}m`:`${mins}m`)
}
export function arenaHudState(value: unknown): ArenaUsage {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const { hp, label } = arenaUsage(input.active)
  const limits = (value: unknown): ArenaLimits => {
    const { hp, mp, st, mpReset, stReset } = arenaUsage(value)
    return { hp, mp, st, mpReset, stReset }
  }
  const { claude, codex } = input.detail && typeof input.detail === 'object' ? input.detail as Record<string, unknown> : {}, detail = { claude: contextDetail(claude), codex: contextDetail(codex) }
  return { ...(detail.claude || detail.codex ? { detail } : {}), active: { hp, label }, codex: limits(input.codex), claude: limits(input.claude), claudeEnabled: input.claudeEnabled === true }
}

export function arenaUsageRows(usage: ArenaUsage, now: number) {
  const window = (provider: 'codex' | 'claude', key: 'mp' | 'st', label: string) => {
    const timestamp = usage[provider][key === 'mp' ? 'mpReset' : 'stReset']
    const value = timestamp !== undefined && timestamp * 1000 <= now ? undefined : usage[provider][key]
    return { provider, key, label, value, reset: value === undefined ? '' : arenaReset(timestamp, now) }
  }
  return [
    window('codex', 'mp', '5h'), window('codex', 'st', 'Week'),
    window('claude', 'mp', '5h'), window('claude', 'st', 'Week'),
    { provider: 'codex', key: 'hp', label: 'Context', value: usage.codex.hp, reset: '' },
    { provider: 'claude', key: 'hp', label: 'Context', value: usage.claude.hp, reset: '' },
  ] as const
}
