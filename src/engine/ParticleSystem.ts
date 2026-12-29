import { Batch } from './Batch'
import type { Pipeline, Frame } from './Pipeline'
import vert from '../glsl/particle.vert?raw'
import frag from '../glsl/particle.frag?raw'
export class ParticleSystem {
  b = new Batch(2048, ['birth', 'travel'])
  p: Pipeline
  mesh
  private debt = 0
  private seed = 162
  constructor(p: Pipeline) {
    this.p = p
    this.mesh = p.mesh(p.material(frag, vert, true), this.b.geo)
  }
  rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  render(f: Frame) {
    const { input, s, time } = f,
      m = s.effect,
      b = this.b,
      d = b.data
    if (s.particles === 0) {
      this.reset()
      return
    }
    let n = 0
    for (let j = 0; j < b.count; j++) {
      const k = j * 8
      if (time - d[k + 2] < d[k + 7] * s.decay) {
        if (j !== n) d.copyWithin(n * 8, k, k + 8)
        n++
      }
    }
    b.count = n
    for (let i = f.first; i < input.count && b.count < b.max; i++) {
      const a = input.at(i),
        ds = Math.min(8, a.d - a.from)
      this.debt +=
        ds *
        [0.21, 0.17, 0.2, 0.008, 0.057, 0.14][m] *
        s.particles *
        (0.45 + a.power * 0.68 + a.burst * 0.72) *
        [0.3, 0.56, 0.85, 1.3][f.q]
      while (this.debt >= 1 && b.count < b.max) {
        this.debt--
        const k = b.count++ * 8,
          r = this.rand(),
          side = this.rand() > 0.5 ? 1 : -1,
          jet = (90 + this.rand() * 270) * (a.power + a.burst * 0.7),
          normal = side * jet * (m === 1 ? 1.51 : 0.66)
        d[k] = a.x
        d[k + 1] = a.y
        d[k + 2] = a.t
        d[k + 3] = r
        d[k + 4] = -a.dy * normal - a.dx * jet * 0.28 + (this.rand() - 0.5) * jet
        d[k + 5] = a.dx * normal - a.dy * jet * 0.34 - (m === 0 ? jet * 0.61 : m === 2 ? jet * 0.44 : 0)
        d[k + 6] = (0.55 + 1.58 * r * r) * (m === 2 ? 1.38 : m === 5 ? 1.08 : 0.8)
        d[k + 7] = (0.35 + this.rand() * 0.65) * [1.15, 0.43, 0.68, 0.37, 0.9, 0.46][m]
      }
    }
    if (b.count) {
      // Bound the analytic ballistic trajectory used in particle.vert, including
      // wobble and streak length. Keep the simulation itself on the GPU.
      const drag = m === 2 ? 1.2 : 2.7,
        gravity = m === 0 ? -105 : m === 2 ? 820 : m === 4 ? 0 : 208
      for (let k = 0; k < b.count * 8; k += 8) {
        const t = Math.max(0, time - d[k + 2]),
          step = (1 - Math.exp(-drag * t)) / drag
        this.p.region.add(
          d[k] + d[k + 4] * step,
          d[k + 1] + d[k + 5] * step + 0.5 * gravity * t * t,
          26 + t * 16,
          26,
        )
      }
      b.upload()
      this.p.draw(this.mesh)
    }
  }
  reset() {
    this.b.count = 0
    this.debt = 0
  }
  dispose() {
    this.b.dispose()
  }
}
