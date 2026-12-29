import { ParticleSystem } from './ParticleSystem'
import { Pipeline, type Effect, type Frame } from './Pipeline'
import { InputManager } from './InputManager'
import { PerformanceManager } from './PerformanceManager'
import { PostProcessing } from './PostProcessing'
import { lifetime, type Settings } from '../settings'
import { buildEffects } from '../effects'
import { Vector3 } from 'three'
import { graphics, renderScale } from '../Graphics'
import releaseVert from '../glsl/release.vert?raw'
import releaseFrag from '../glsl/release.glsl?raw'
export class RenderEngine {
  particles: ParticleSystem
  input = new InputManager()
  stats = new PerformanceManager()
  pipe: Pipeline
  post: PostProcessing
  fx: Effect[]
  s: Settings
  canvas: HTMLCanvasElement
  graphics = graphics()
  private mark = new Vector3(0, 0, -Infinity)
  private pulse
  private last = 0
  private cursor = 0
  private raf = 0
  private prev = -1
  private resized = true
  private resize: ResizeObserver
  private overlay: boolean
  frames = 0
  paused = false
  idle = true
  onStats = () => {}
  demo: ((time: number) => void) | null = null
  constructor(canvas: HTMLCanvasElement, s: Settings, overlay = false) {
    this.s = s
    this.overlay = overlay
    this.canvas = canvas
    this.pipe = new Pipeline(canvas, this.graphics.power)
    this.pipe.uniforms({ releaseMark: this.mark })
    this.pulse = this.pipe.mesh(this.pipe.material(releaseFrag, releaseVert, true))
    this.post = new PostProcessing(this.pipe, overlay)
    this.particles = new ParticleSystem(this.pipe)
    this.fx = buildEffects(this.pipe)
    this.stats.quality = s.quality
    this.resize = new ResizeObserver(() => {
      this.resized = true
      this.wake()
    })
    this.resize.observe(canvas)
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.pause(true)
    })
    canvas.addEventListener('webglcontextrestored', () => location.reload())
  }
  push(x: number, y: number, t = performance.now() * 0.001) {
    if (this.paused) return
    this.pipe.u.pointer.value.set(x, y)
    this.input.sensitivity = this.s.sensitivity
    this.input.push(x, y, t)
    this.wake()
  }
  release(x: number, y: number) {
    if (this.paused || !this.graphics.clickFeedback) return
    this.mark.set(x, y, performance.now() * 0.001)
    this.pipe.u.pointer.value.set(x, y)
    this.wake()
  }
  wake() {
    if (!this.raf && !this.paused) this.raf = requestAnimationFrame(this.render)
  }
  reset() {
    this.mark.z = -Infinity
    this.particles.reset()
    this.input.clear()
    this.cursor = 0
    this.last = 0
    this.stats.reset()
    this.fx[this.prev]?.reset()
    this.idle = true
  }
  // Display handoff cancels the old layer without changing the global pause state.
  retire() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.reset()
    this.pipe.clear(null)
  }
  pause(stop: boolean) {
    this.paused = stop
    if (stop) {
      this.retire()
      if (!this.overlay) this.frame(performance.now() * 0.001)
      this.onStats()
    } else this.wake()
  }
  change(s: Settings) {
    if (s.effect !== this.prev) {
      this.reset()
      this.prev = s.effect
    }
    if (s.quality !== this.s.quality || !s.auto) this.stats.quality = s.quality
    this.s = s
    this.wake()
  }
  render = (ms: number) => {
    this.raf = 0
    const t = Math.max(ms, performance.now()) * 0.001
    // Let motion and click feedback run at display refresh. Throttle only the
    // late decaying tail; a new sample bypasses this gate on the very next frame.
    if (
      this.overlay &&
      !this.idle &&
      !this.resized &&
      t - this.mark.z > (this.fx[this.s.effect].releaseDuration ?? 0.3) &&
      this.input.rest(t) > 0.24 &&
      t - this.last < (this.input.rest(t) > 0.8 ? 0.031 : 0.015)
    ) {
      this.wake()
      return
    }
    this.demo?.(t)
    this.frame(t)
    if (!this.idle || this.demo) this.wake()
  }
  frame(t: number) {
    const { pipe: p, input, s, stats, canvas } = this
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    if (this.prev < 0) this.prev = s.effect
    const dt = this.last ? Math.max(0.0001, t - this.last) : 1 / 90
    this.last = t
    const effect = this.fx[s.effect],
      trail = input.rest(t) <= lifetime(s),
      progress = Math.max(0, (t - this.mark.z) / (effect.releaseDuration ?? 0.285)),
      pulse = this.graphics.clickFeedback && progress < 1
    const empty = !trail && !pulse
    if (!empty && (!this.overlay || input.rest(t) < 0.24) && stats.tick(dt, s.quality, s.auto))
      this.onStats()
    const q = stats.quality,
      nativeRatio = Math.min(devicePixelRatio, [1, 1.25, 1.75, 2.5][q]) * [0.68, 0.83, 1, 1][q],
      ratio = this.overlay ? renderScale(w, h, nativeRatio, this.graphics.resolution) : nativeRatio
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    if (this.resized || canvas.width !== width || canvas.height !== height) {
      p.r.setSize(width, height, false)
      if (p.hdrTarget.width !== width || p.hdrTarget.height !== height)
        p.hdrTarget.depthBuffer = !!effect.needsDepth
      p.hdrTarget.setSize(width, height)
      this.resized = false
    }
    const f: Frame = {
      w,
      h,
      time: t,
      dt: Math.min(0.08, dt),
      s,
      q,
      input,
      first: Math.max(this.cursor, input.count - 1024),
    }
    p.update(f)
    if (!empty) {
      p.clear(p.hdrTarget, effect.needsDepth)
      this.frames++
      const resumed = this.idle
      this.idle = false
      if (resumed) this.onStats()
      if (trail) {
        effect.render(f)
        if (!effect.customParticles) this.particles.render(f)
      } else if (this.input.count) {
        this.fx[s.effect].reset()
        this.particles.reset()
        this.input.clear()
      }
      if (pulse && effect.burst) effect.burst(f, this.mark.x, this.mark.y, progress)
      else if (pulse) {
        p.region.add(this.mark.x, this.mark.y, 64)
        p.draw(this.pulse)
      }
      this.cursor = input.count
    } else {
      if (!this.idle) {
        this.particles.reset()
        this.input.clear()
        this.cursor = 0
      }
      this.fx[s.effect].reset()
      this.last = 0
      this.idle = true
      stats.reset()
      this.onStats()
    }
    this.post.draw(f, empty)
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.resize.disconnect()
    this.post.dispose()
    this.particles.dispose()
    this.fx.forEach((e) => e.dispose())
    this.pipe.dispose()
  }
}
