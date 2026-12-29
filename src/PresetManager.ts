import { defaults, effects, type Settings } from './settings'
function read<T>(key: string, fallback: T) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export class PresetManager {
  slots: Settings[] = Array.from({ length: effects.length }, (_, i) => ({
    ...defaults(i),
    ...read('flux.fx.' + i, {}),
    effect: i,
  }))
  active = Math.max(0, Math.min(effects.length - 1, Math.trunc(Number(read('flux.active', 0))) || 0))
  presets: Record<string, Settings> = read('flux.presets', {})
  get current() {
    return this.slots[this.active]
  }
  select(i: number) {
    const { quality, auto, background } = this.current
    this.active = i
    Object.assign(this.current, { quality, auto, background })
    this.store()
  }
  store() {
    localStorage.setItem('flux.fx.' + this.active, JSON.stringify(this.current))
    localStorage.setItem('flux.active', String(this.active))
  }
  reset() {
    this.slots[this.active] = defaults(this.active)
    this.store()
  }
  save(name: string) {
    if (!name || name in Object.prototype) return false
    this.presets[name] = { ...this.current }
    localStorage.setItem('flux.presets', JSON.stringify(this.presets))
    return true
  }
  load(name: string) {
    const pref = this.presets[name]
    if (!Number.isInteger(pref.effect) || !this.slots[pref.effect]) return
    this.active = pref.effect
    this.slots[this.active] = { ...pref }
    this.store()
  }
  delete(name: string) {
    delete this.presets[name]
    localStorage.setItem('flux.presets', JSON.stringify(this.presets))
  }
}
