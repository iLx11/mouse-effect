import { MotifTrail, ease, rand, tau } from './MotifTrail'
import type { Frame, Pipeline } from '../engine/Pipeline'
import type { Sample } from '../engine/InputManager'
import water from '../glsl/waterblade.glsl?raw'
import spray from '../glsl/spray.glsl?raw'

export class WaterBlade extends MotifTrail {
  readonly releaseDuration = 0.73
  constructor(p: Pipeline) {
    super(
      p,
      water + spray,
      48,
      water +
        `
      varying vec2 strike;
      void main(){gl_FragColor=surge(vUv.x,vUv.y,strike.x,strike.y);}`,
      { seconds: 0.62, scale: 1.55, raisedEdge: true },
    )
  }
  protected anchor(f: Frame, a: Sample, u: number, r: number) {
    if (u > 0.62) return
    const z = u / 0.62,
      k = a.power * f.s.width
    const drift = (18 + 45 * r) * ease(z),
      side = (20 + 55 * r) * k * ease(z * 2)
    const w = (12 + 23 * r) * k * (1 - z * z)
    this.put(
      a.x + a.dx * drift - a.dy * side,
      a.y + a.dy * drift + a.dx * side + 33 * z * z,
      w,
      w * (0.59 + 0.37 * r),
      Math.atan2(a.dy, a.dx) - z * 2,
      1.51 * (1 - z),
      z,
      1,
    )
  }
  protected scatter(f: Frame, a: Sample, u: number, r: number) {
    const n = rand(a.index * 79 + 8),
      side = r < 0.34 ? -1 : 1
    const speed = (36 + 151 * n) * (a.power + 0.52 * a.burst) * Math.sqrt(f.s.width)
    const angle = Math.atan2(a.dy, a.dx) + side * (0.28 + 1.83 * rand(a.index * 83))
    this.drop(a.x, a.y, u / (0.4 + 0.6 * r), speed, angle, r, f.s.width)
  }
  private drop(x: number, y: number, u: number, speed: number, angle: number, r: number, k: number) {
    if (u >= 1) return
    const v = Math.exp(-2.65 * u),
      d = speed * (1 - v),
      g = 99 + 60 * r
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const size = (0.87 + 2.32 * r * r) * Math.sqrt(k) * (1 - u * u)
    this.put(
      x + d * dx,
      y + d * dy + g * u * u,
      size * (1.14 + v * 2.35),
      size,
      Math.atan2(speed * 2.65 * v * dy + 2 * g * u, speed * 2.65 * v * dx),
      1.71 * (1 - u),
      r,
    )
  }
  protected blossom(f: Frame, x: number, y: number, u: number) {
    const k = Math.sqrt(f.s.width),
      radius = (38 + 238 * ease(u * 1.38)) * k
    const tilt = -0.21 + u * 0.26
    this.put(x, y, radius, radius * 0.43, tilt, 1.72 * (1 - u * u), u, 2)
    if (u > 0.075) {
      const v = (u - 0.075) / 0.925,
        r = radius * 0.91 * ease(v * 5)
      this.put(x, y, r, r * 0.45, tilt + Math.PI + 0.078, 1.13 * (1 - v), v, 2)
    }
    const count = Math.round((42 + 34 * f.q) * f.s.particles)
    for (let i = 0; i < count; i++) {
      const r = rand(i * 71 + 34),
        a = rand(i * 29 + 2) * tau
      const vx = Math.cos(a),
        vy = Math.sin(a) * 0.44,
        scale = Math.hypot(vx, vy)
      this.drop(
        x + vx * radius * 0.53,
        y + vy * radius * 0.53 - 45 * u,
        u / (0.55 + 0.45 * r),
        k * (62 + 149 * rand(i * 12 + 1)) * scale,
        Math.atan2(vy, vx),
        r,
        f.s.width,
      )
      if (i % 6 === 0)
        this.put(
          x + vx * radius * 0.88,
          y + vy * radius - 0.082 * radius * vx,
          19 * k,
          14 * k,
          a,
          1.41 * (1 - u),
          u + 7 * r,
          1,
        )
    }
  }
}
