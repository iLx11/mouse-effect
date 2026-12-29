import { MotifTrail, ease, rand, tau } from './MotifTrail'
import type { Frame, Pipeline } from '../engine/Pipeline'
import type { Sample } from '../engine/InputManager'
import storm from '../glsl/redstorm.glsl?raw'
import cinder from '../glsl/cinder.glsl?raw'

// Both the fan and isolated fingers carry moving, split discharges. They
// share the field, but the latter live on freely moving oriented quads.
export class RedStorm extends MotifTrail {
  readonly releaseDuration = 0.72
  constructor(p: Pipeline) {
    super(
      p,
      storm + cinder,
      104,
      storm +
        `
      varying vec2 strike;
      void main(){gl_FragColor=fault(vUv.x,vUv.y*2.-1.,strike.x,strike.y);}`,
      { seconds: 0.59, scale: 2.64 },
    )
  }
  protected anchor(f: Frame, a: Sample, u: number, r: number) {
    if (u > 0.63) return
    const t = u / 0.63,
      side = r < 0.5 ? -1 : 1
    const angle = Math.atan2(a.dy, a.dx) + Math.PI + side * (0.23 + 0.61 * r + t * 0.18)
    const span = (44 + 89 * r) * Math.sqrt(f.s.width) * a.power * (1 - t * t)
    const travel = span * (0.84 + 0.55 * t)
    this.put(
      a.x + Math.cos(angle) * travel,
      a.y + Math.sin(angle) * travel,
      span,
      span * 0.37,
      angle,
      (1 - t) ** 1.34 * (0.52 + a.burst * 0.4),
      r,
      1,
    )
  }
  protected scatter(f: Frame, a: Sample, u: number, r: number) {
    const k = Math.sqrt(f.s.width),
      angle = Math.atan2(a.dy, a.dx) + Math.PI + (r - 0.5) * 3.82
    this.ember(a.x, a.y, u, angle, (75 + 162 * rand(a.index * 5)) * k * a.power, r, k)
  }
  private ember(x: number, y: number, t: number, angle: number, reach: number, r: number, k: number) {
    const d = reach * ease(t),
      g = 93 * t * t
    const a = Math.atan2(
      3 * reach * (1 - t) ** 2 * Math.sin(angle) + 186 * t,
      3 * reach * (1 - t) ** 2 * Math.cos(angle),
    )
    this.put(
      x + Math.cos(angle) * d,
      y + Math.sin(angle) * d + g,
      (3 + 12 * r) * (1 - t) * k,
      (0.86 + r * 0.97) * k,
      a,
      1.63 * (1 - t) ** 1.5,
      r,
    )
  }
  protected blossom(f: Frame, x: number, y: number, u: number) {
    const k = Math.sqrt(f.s.width),
      s = Math.floor(17 * x + 9 * y)
    for (let i = 0; i < 11; i++) {
      const r = rand(s + i * 53),
        a = i * 2.4 + r * 0.62,
        length = (59 + 101 * r) * ease(u * 2.9) * k
      const d = length * (0.8 + 0.71 * u)
      this.put(
        x + Math.cos(a) * d,
        y + Math.sin(a) * d * 0.78,
        length,
        length * (0.31 + 0.33 * r),
        a,
        (1 - u) ** 1.36,
        r,
        1,
      )
    }
    for (let i = 0; i < (18 + f.q * 12) * f.s.particles; i++) {
      const r = rand(s + i * 3)
      this.ember(x, y, u, tau * r, (96 + 185 * rand(i * 87)) * k, r, k)
    }
  }
}
