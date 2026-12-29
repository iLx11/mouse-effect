import { invoke, isTauri } from '@tauri-apps/api/core'
import { emit, listen, emitTo } from '@tauri-apps/api/event'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import type { RenderEngine } from './engine/RenderEngine'
import type { Settings } from './settings'
import { graphics } from './Graphics'
export const openGraphics = () => invoke('graphics_settings')
export const graphicsAdapters = () => invoke<string[]>('graphics_adapters')
export const requestMeters = () => emit('request-meter')
const config = (prefs: Settings) => ({ ...prefs, clickFeedback: graphics().clickFeedback })
export const native = isTauri()
export type Status = {
  paused: boolean
  enabled: boolean
  shortcut: boolean
  prefs: Settings | null
  monitors: number
}
export const status = () => invoke<Status>('desktop_state')
export const getBench = () => (native ? invoke<boolean>('benchmark_mode') : Promise.resolve(false))
export const toggleDesktop = (enabled: boolean, prefs: Settings) =>
  invoke<Status>('desktop_mode', { enabled, prefs: config(prefs) })
export const toTray = () => invoke('to_tray')
export const startupSetting = (enabled: boolean | null = null) =>
  invoke<boolean>('startup_setting', { enabled })
export const onStartupChange = (cb: (value: boolean | null) => void) =>
  listen<boolean | null>('startup-change', (ev) => cb(ev.payload), { target: 'main' })
export const takeLoginLaunch = () => invoke<boolean>('take_login_launch')
export const onPanelHidden = (cb: () => void) => listen('panel-hidden', cb)
export const revealPanel = () => invoke('reveal_panel')
export type Meter = {
  screen: string
  owner: boolean
  idle: boolean
  fps: number
  quality: number
  gpu: string
  size: string
}
export const onMeter = (notify: (m: Meter) => void) =>
  listen<Meter>('layer-meter', (ev) => notify(ev.payload), { target: 'main' })
export const onPause = (handler: (v: boolean) => void) =>
  listen<boolean>('pause', (e) => handler(e.payload))
export const pauseAll = (stop: boolean) => invoke('pause', { stop })
let syncTimer = 0
export function configureNow(prefs: Settings) {
  clearTimeout(syncTimer)
  return invoke('configure', { prefs: config(prefs) })
}
export function sync(prefs: Settings) {
  if (native) {
    clearTimeout(syncTimer)
    syncTimer = window.setTimeout(() => void invoke('configure', { prefs: config(prefs) }), 45)
  }
}
export async function overlay(e: RenderEngine) {
  const bench = await getBench()
  const layer = getCurrentWebviewWindow()
  const screen = layer.label
  let owner = false
  const telemetry = () => ({
    screen,
    owner,
    gpu: e.pipe.gpu,
    size: `${e.canvas.width} × ${e.canvas.height}`,
  })
  const reportMeter = () =>
    void emitTo('main', 'layer-meter', {
      fps: e.stats.fps,
      idle: e.idle,
      quality: e.stats.quality,
      ...telemetry(),
    })
  let offset = Infinity,
    live = false
  e.onStats = () => {
    if (e.idle && !live) return
    live = !e.idle
    reportMeter()
  }
  // A global listen() accepts targeted events too. Bind input to this window
  // only; the channel name also keeps idle WebViews out of the dispatch path.
  type Batch = { points: [number, number, number][]; released: boolean }
  await layer.listen<Batch | null>(`input-${screen}`, ({ payload }) => {
    if (!payload) {
      owner = live = false
      offset = Infinity
      e.retire()
      reportMeter()
      if (bench)
        void emitTo('main', 'layer-exit', {
          ...telemetry(),
          frames: e.frames,
          samples: e.input.count,
          idle: e.idle,
        })
      return
    }
    const samples = payload.points,
      last = samples[samples.length - 1],
      now = performance.now() * 0.001,
      lag = now - last[2],
      w = innerWidth,
      h = innerHeight
    offset = Math.min(offset, lag)
    if (lag - offset > 0.12) {
      offset = lag
      e.input.break()
    }
    if (!owner) {
      owner = true
      reportMeter()
    }
    for (const [x, y, t] of samples) e.push(x * w, y * h, t + offset)
    if (payload.released) {
      // Visual only: the physical release has already been observed by Windows.
      e.release(last[0] * w, last[1] * h)
      if (bench)
        requestAnimationFrame(
          () =>
            void emitTo('main', 'layer-release', {
              screen,
              effect: e.s.effect,
              at: Date.now(),
              frames: e.frames,
            }),
        )
    }
  })
  await listen('request-meter', reportMeter)
  await listen<Settings>('settings', (ev) => {
    const options = graphics()
    if (options.power !== e.graphics.power) {
      location.reload()
      return
    }
    const resize = options.resolution !== e.graphics.resolution
    e.graphics = options
    e.change(ev.payload)
    if (resize) requestAnimationFrame(reportMeter)
  })
  await onPause((v) => e.pause(v))
  if (bench) {
    const report = () =>
      emitTo('main', 'layer-test', {
        samples: e.input.count,
        effect: e.s.effect,
        frames: e.frames,
        css: [innerWidth, innerHeight],
        dpr: devicePixelRatio,
        idle: e.idle,
        ...telemetry(),
        fps: e.stats.fps,
      })
    for (const ms of [1200, 3900, 7100, 9600]) setTimeout(report, ms)
  }
  const initial = await status()
  if (initial.prefs) e.change(initial.prefs)
  e.pause(initial.paused)
  requestAnimationFrame(reportMeter)
}
