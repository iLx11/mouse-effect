import { Batch } from './Batch'
import { Footprint } from './Region'
import { lifetime } from '../settings'
import type { Frame, Pipeline, Target } from './Pipeline'
import v from '../glsl/impulse.vert?raw'
import frag from '../glsl/impulse.frag?raw'
export class FluidSimulation {
  private p: Pipeline
  private a: Target
  private b: Target
  private ink: Target
  private batch = new Batch(2048, ['impulse', 'velocity'])
  private stamp
  private integrate
  private dirty = true
  private domain = new Footprint()
  private lag = 0
  private lastDrop = -999
  private dropTime = -1
  private dropStroke = -1
  private transfer
  constructor(p: Pipeline, sim: string) {
    this.p = p
    ;[this.a, this.b, this.ink] = p.fields
    p.uniforms({ inject: null, kick: 0, waveCoeff: 0.36 })
    this.transfer = p.mesh(p.material('void main(){gl_FragColor=texture2D(field,vUv);}'))
    this.stamp = p.mesh(p.material(frag, v, true), this.batch.geo)
    this.integrate = p.mesh(p.material(sim))
  }
  reset() {
    this.dirty = true
    this.lag = 0
    this.lastDrop = -999
    this.dropTime = -1
    this.dropStroke = -1
  }
  render(f: Frame) {
    const { p, batch, ink } = this,
      { q, w, h, s, input } = f
    const wave = s.effect === 2 || s.effect === 3,
      ripple = s.effect === 3
    const scale = [0.29, 0.39, 0.52, 0.68][q],
      nx = Math.ceil(w * scale),
      ny = Math.ceil(h * scale)
    if (this.a.width !== nx || this.a.height !== ny) {
      // Rescale a live field across adaptive quality transitions rather than erasing the wake.
      this.b.scissorTest = false
      this.b.setSize(nx, ny)
      ink.setSize(nx, ny)
      if (!this.dirty) {
        p.u.field.value = this.a.texture
        p.draw(this.transfer, this.b)
      }
      this.a.scissorTest = false
      this.a.setSize(nx, ny)
      p.clear(this.a)
      const swap = this.a
      this.a = this.b
      this.b = swap
    }
    if (this.dirty) {
      // All field effects are mutually exclusive. Reuse the same targets and clear both histories on ownership changes.
      this.a.scissorTest = this.b.scissorTest = false
      p.clear(this.a)
      p.clear(this.b)
      this.dirty = false
      this.domain.clear()
    }
    const radius = (ripple ? 12 : wave ? 17 : s.effect === 4 ? 48 : 33) * s.width
    for (let i = f.first; i < input.count; i++) {
      const a = input.at(i)
      this.domain.stamp(
        Math.min(f.time, a.t),
        a.x,
        a.y,
        Math.max(6, radius * (0.42 + 0.85 * a.power)) + 18,
      )
    }
    this.domain.update(f.time, lifetime(s), s.effect)
    this.domain.pixels(w, h, nx, ny, 0, this.a.scissor)
    this.b.scissor.copy(this.a.scissor)
    this.a.scissorTest = this.b.scissorTest = true
    const u = p.u
    u.cell.value.set(1 / nx, 1 / ny)
    u.inject.value = ink.texture
    u.waveCoeff.value = Math.min(0.47, (((ripple ? 139 : 151) * scale) / 120) ** 2)
    const step = wave ? 1 / 120 : 1 / 90
    this.lag += f.dt
    const ticks = Math.floor(this.lag / step),
      steps = Math.min(9, ticks)
    this.lag -= ticks * step
    // Split a coalesced input packet by simulation time. The newest samples
    // always reach this frame, including frames shorter than one fixed tick.
    let cursor = f.first
    for (let i = 0; i < steps || (i === 0 && cursor < input.count); i++) {
      const until = i + 1 >= steps ? Infinity : f.time - this.lag - (steps - i - 1) * step
      batch.count = 0
      while (cursor < input.count && input.at(cursor).t <= until) {
        const a = input.at(cursor++),
          ds = a.d - a.from
        if (ripple) {
          if (
            a.stroke === this.dropStroke &&
            a.d - this.lastDrop < 55 + (1 - a.power) * 28 &&
            a.t - this.dropTime < 0.27
          )
            continue
          this.dropStroke = a.stroke
          this.dropTime = a.t
          this.lastDrop = a.d
        } else if (!ds) continue
        const rad = Math.max(6, radius * (0.42 + 0.85 * a.power))
        // Integrate over the traversed interval, not just its endpoint. Two
        // midpoint stamps prevent scalloping on thin, fast wakes; conserve energy.
        const n = !ripple && ds > 0.5 * rad ? 2 : 1
        const prev = ripple ? a : input.at(cursor - 2)
        const energy =
          (ripple ? 2.05 : Math.min(1, ds / rad) * (wave ? 1.14 : 1.67)) * (0.43 + 0.81 * a.power)
        for (let j = 0; j < n; j++) {
          const u = (j + 0.5) / n,
            k = batch.count++ * 8,
            d = batch.data
          d[k] = a.x + (prev.x - a.x) * u
          d[k + 1] = h - a.y - (prev.y - a.y) * u
          d[k + 2] = rad
          d[k + 3] = 0
          d[k + 4] = -a.dx * a.power
          d[k + 5] = a.dy * a.power
          d[k + 6] = energy / n
          d[k + 7] = a.burst
        }
      }
      if (batch.count) {
        p.clear(ink)
        batch.upload()
        p.draw(this.stamp, ink)
      }
      u.stepTime.value = steps ? step : 0
      u.kick.value = batch.count ? 1 : 0
      u.field.value = this.a.texture
      if (!steps) u.waveCoeff.value = 0
      // A region can now shrink and move. Clear the destination before writing
      // the next step so that re-entering retired cells cannot revive old trails.
      this.b.scissorTest = false
      p.clear(this.b)
      this.b.scissorTest = true
      p.draw(this.integrate, this.b)
      const swap = this.a
      this.a = this.b
      this.b = swap
    }
    u.field.value = this.a.texture
    u.stepTime.value = f.dt
    const { left, top, right, bottom } = this.domain
    if (right > left) {
      p.region.add((left + right) / 2, (top + bottom) / 2, (right - left) / 2, (bottom - top) / 2)
    }
    this.domain.pixels(w, h, p.hdrTarget.width, p.hdrTarget.height, 0, p.hdrTarget.scissor)
  }
  dispose() {
    this.batch.dispose()
  }
}
