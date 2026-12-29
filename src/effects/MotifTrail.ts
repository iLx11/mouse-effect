import { Batch } from '../engine/Batch'
import { Ribbon, type StripProfile } from '../engine/Ribbon'
import { crosses, type Sample } from '../engine/InputManager'
import type { Pipeline, Frame, Effect } from '../engine/Pipeline'
import { lifetime } from '../settings'
import vert from '../glsl/motif.vert?raw'
import weave from '../glsl/weave.glsl?raw'

export const tau = Math.PI * 2
// Distance-locked variation: a facet or a wing retains its identity even if
// the frame rate changes, input wraps, or the quality controller switches down.
export function rand(n: number) {
  let x = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
export const ease = (u: number) => 1 - (1 - Math.min(1, u)) ** 3
const density = [0.28, 0.52, 0.82, 1.12]

// One continuous strip + one bounded instanced draw. No texture atlas or
// per-particle allocations. Recent anchors take priority on very long strokes.
export abstract class MotifTrail implements Effect {
  readonly customParticles = true
  abstract readonly releaseDuration: number
  private batch: Batch
  protected mesh
  private ribbon: Ribbon
  protected constructor(
    private p: Pipeline,
    shader: string,
    private spacing: number,
    strip: string = weave,
    profile: StripProfile = {},
    capacity = 1152,
  ) {
    this.batch = new Batch(capacity, ['place', 'style'])
    this.mesh = p.mesh(p.material(shader, vert, true), this.batch.geo)
    this.ribbon = new Ribbon(p, strip, profile)
  }
  protected put(
    x: number,
    y: number,
    w: number,
    h: number,
    angle: number,
    light: number,
    seed: number,
    kind = 0,
  ) {
    const b = this.batch
    if (b.count >= b.max || light < 0.004 || w < 0.28 || h < 0.28) return
    const k = b.count++ * 8,
      d = b.data
    d[k] = x
    d[k + 1] = y
    d[k + 2] = w
    d[k + 3] = h
    d[k + 4] = angle
    d[k + 5] = light
    d[k + 6] = seed
    d[k + 7] = kind
    this.p.region.add(x, y, Math.sqrt(w * w + h * h) + 2)
  }
  private draw() {
    if (!this.batch.count) return
    this.batch.upload()
    this.p.draw(this.mesh)
    this.batch.count = 0
  }
  protected head(_f: Frame, _a: Sample, _age: number) {}
  protected abstract anchor(f: Frame, a: Sample, age: number, seed: number): void
  protected abstract scatter(f: Frame, a: Sample, age: number, seed: number): void
  protected abstract blossom(f: Frame, x: number, y: number, u: number): void
  render(f: Frame) {
    this.ribbon.render(f)
    const { s, time, input } = f,
      limit = lifetime(s),
      first = input.start(time, limit)
    if (first >= input.count) return
    const last = input.at(input.count - 1)
    this.head(f, last, Math.max(0, (time - last.t) / limit))
    const rate = density[f.q] * s.particles
    for (let i = input.count - 1; i >= first && this.batch.count < this.batch.max; i--) {
      const a = input.at(i),
        id = a.index + 17
      const age = Math.max(0, (time - a.t) / limit)
      if (crosses(a, this.spacing)) this.anchor(f, a, age, rand(id * 233))
      if (rate > 0 && crosses(a, 4)) {
        const chance = rate * (0.12 + 0.37 * a.power + 0.42 * a.burst)
        if (rand(id * 67) < chance) this.scatter(f, a, age, rand(id * 127))
        if (chance > 1 && rand(id * 13) < chance - 1) this.scatter(f, a, age, rand(id * 157))
      }
    }
    this.draw()
  }
  burst(f: Frame, x: number, y: number, u: number) {
    this.blossom(f, x, y, u)
    this.draw()
  }
  reset() {
    this.batch.count = 0
    this.ribbon.reset()
  }
  dispose() {
    this.batch.dispose()
    this.ribbon.dispose()
  }
}
