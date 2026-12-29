import { listen } from '@tauri-apps/api/event'
import { invoke } from '@tauri-apps/api/core'
import { defaults, effects } from './settings'
import type { RenderEngine } from './engine/RenderEngine'
import { toggleDesktop, status, onPause, graphicsAdapters, configureNow } from './DesktopOverlay'
const write = (row: object) => invoke('record', { data: { ...row, at: Date.now() } })
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
function move(e: RenderEngine, t: number, start: number) {
  const u = t - start,
    w = e.canvas.clientWidth,
    h = e.canvas.clientHeight
  // 1 s crawl, acceleration into rapid loops, triangular reversals, then diagonal sweeps.
  if (u < 1) e.push((0.1 + u * 0.086) * w, 0.44 * h, t)
  else if (u < 3.4)
    e.push((0.5 - 0.314 * Math.cos((u - 1) * 8)) * w, (0.44 + 0.31 * Math.sin((u - 1) * 8)) * h, t)
  else if (u < 5.4)
    e.push((0.1 + 0.8 * Math.abs(((u * 3.8) % 2) - 1)) * w, (0.5 + 0.28 * Math.cos(u * 7)) * h, t)
  else e.push(w * (0.5 + 0.385 * Math.sin(u * 3.34)), h * (0.5 + 0.31 * Math.sin(u * 6.68)), t)
}
export async function run(e: RenderEngine) {
  await write({
    stage: 'device',
    adapters: await graphicsAdapters().catch(() => null),
    gpu: e.pipe.gpu,
    webview: navigator.userAgent,
    dpr: devicePixelRatio,
    css: [innerWidth, innerHeight],
    shortcut: (await status()).shortcut,
  })
  await onPause((stop) => {
    e.pause(stop)
    void write({ stage: 'pause', stop })
  })
  if (!(await invoke<boolean>('overlay_only'))) {
    for (let i = 0; i < effects.length; i++) {
      e.change({ ...defaults(i), auto: false })
      let start = performance.now() * 0.001
      e.demo = (t) => move(e, t, start)
      e.wake()
      await sleep(1150)
      const before = e.frames
      const dt: number[] = []
      start = performance.now() * 0.001
      let last = 0
      await write({ stage: 'begin', effect: effects[i] })
      await new Promise<void>((done) => {
        function tick(t: number) {
          if (last) dt.push(t - last)
          last = t
          if (t * 0.001 - start < 8) requestAnimationFrame(tick)
          else done()
        }
        requestAnimationFrame(tick)
      })
      const sum = dt.reduce((a, b) => a + b, 0),
        tail = dt
          .slice()
          .sort((a, b) => b - a)
          .slice(0, Math.ceil(dt.length * 0.01))
      await write({
        stage: 'result',
        effect: effects[i],
        n: dt.length,
        rendered: e.frames - before,
        meanMs: sum / dt.length,
        fps: (1000 * dt.length) / sum,
        low: (1000 * tail.length) / tail.reduce((a, b) => a + b, 0),
        worst: Math.max(...dt),
        size: [e.canvas.width, e.canvas.height],
        q: e.stats.quality,
        memory: e.pipe.r.info.memory,
        calls: e.pipe.r.info.render.calls,
      })
    }
    let switches = 0
    await write({ stage: 'switch' })
    await new Promise<void>((done) => {
      function next() {
        e.change(defaults(switches++ % effects.length))
        if (switches < 120) requestAnimationFrame(next)
        else done()
      }
      next()
    })
    e.demo = null
    await sleep(2800)
    await write({ stage: 'idle', switches, idle: e.idle, memory: e.pipe.r.info.memory })
    await sleep(8000)
  }
  const routeTest = await invoke<boolean>('route_test')
  let index = routeTest ? 9 : 0
  await listen('layer-exit', (ev) => {
    void write({ stage: 'layer-exit', details: ev.payload })
    if (routeTest && index < effects.length - 1) void configureNow(defaults(++index))
  })
  await listen('layer-release', (ev) => void write({ stage: 'layer-release', details: ev.payload }))
  await listen('layer-test', (ev) => void write({ stage: 'layer-test', details: ev.payload }))
  await write({ stage: 'overlay_start' })
  const st = await toggleDesktop(true, defaults(index))
  await write({ stage: 'overlay', monitors: st.monitors })
  e.canvas.onpointerdown = () => void write({ stage: 'down_received' })
  e.canvas.onpointerup = () => void write({ stage: 'up_received' })
  e.canvas.onclick = () => void write({ stage: 'click_received' })
  await sleep(10000)
  await toggleDesktop(false, defaults())
  await write({ stage: 'finished' })
}
