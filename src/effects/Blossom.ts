import { OneMinusSrcAlphaFactor } from 'three'
import { MotifTrail, ease, rand, tau } from './MotifTrail'
import type { Frame, Pipeline } from '../engine/Pipeline'
import type { Sample } from '../engine/InputManager'
import blossom from '../glsl/blossom.glsl?raw'
import thread from '../glsl/thread.glsl?raw'

export class Blossom extends MotifTrail {
  readonly releaseDuration = 1.67
  constructor(p: Pipeline) {
    super(p, blossom, 171, thread, {}, 2048)
    // Front petals shadow the ones behind them instead of adding up to white.
    this.mesh.material.blendDst = OneMinusSrcAlphaFactor
  }
  protected anchor(f: Frame, a: Sample, u: number, r: number) {
    if (u > 0.91) return
    const k = Math.sqrt(f.s.width),
      z = u / 0.91
    const w = k * (28 + 19 * a.power + 23 * r) * (1 + 0.14 * a.burst)
    // The calyx is born exactly on the stroke. Its luminous filament grows
    // out along the local normal before the staggered tiers start to open.
    const rise = ease(4 * z) * w * (0.21 + 0.52 * r),
      side = a.dx < 0 ? -1 : 1
    const dx = rise * a.dy * side * 0.82,
      dy = -rise * (0.51 + 0.49 * Math.abs(a.dx))
    const distance = Math.hypot(dx, dy)
    this.put(
      a.x + dx * 0.5,
      a.y + dy * 0.5,
      distance * 0.52,
      2.6 * k,
      Math.atan2(dy, dx),
      0.87 * (1 - z * z),
      r,
      -2,
    )
    this.flower(a.x + dx, a.y + dy, w, r * 2.7, z, r, 0.96, f.q)
  }
  private flower(
    x: number,
    y: number,
    w: number,
    angle: number,
    u: number,
    seed: number,
    light: number,
    q: number,
  ) {
    const fade = light * (1 - u ** 3),
      open = ease(u * 3.2)
    const lean = 0.23 * Math.sin(angle * 3 + u * 2.4)
    // Back to front, with different elevation, spin and fold for each whorl.
    for (let tier = 0; tier < 3; tier++) {
      const count = (q === 0 ? 8 : 10) - tier * 2
      const radius = w * (1 - tier * 0.24)
      for (let j = 0; j < count; j++) {
        const id = rand(23 + j * 29 + tier * 187 + Math.floor(seed * 99))
        const t = (u - 0.039 * tier - 0.053 * id) / (1 - 0.039 * tier - 0.053 * id)
        if (t <= 0) continue
        const growth = ease(t * (2.94 + 0.65 * id))
        const fall = Math.max(0, (t - 0.61 - 0.14 * id) * 3.6)
        const theta = angle + ((j + 0.42 * tier) * tau) / count + 0.11 * id + 0.17 * growth
        const front = Math.sin(theta),
          spread = 0.16 + 0.84 * growth
        const r = radius * growth * (0.91 + 0.17 * id)
        const dx = r * Math.cos(theta) * spread
        const dy = r * (front * (0.38 + 0.32 * growth) - 0.95 * (1 - growth) - 0.18 + 0.04 * id)
        const vx = dx - dy * lean,
          vy = dy + dx * lean
        const length = Math.hypot(vx, vy)
        const width = r * (0.19 + spread * (1.98 / count + 0.089)) * (0.88 + 0.25 * id)
        this.put(
          x + vx * (0.5 + fall * 0.56),
          y + vy * (0.5 + fall * 0.56) + fall * fall * w * 0.59,
          length * 0.56,
          width,
          Math.atan2(vy, vx) + fall * 0.84,
          fade * (1 - Math.min(1, fall) ** 2),
          id,
          1 + tier,
        )
      }
    }
    const core = w * (0.075 + 0.21 * open)
    this.put(x, y, core, core * 0.81, lean, fade, seed + u, 4)
  }
  protected scatter(f: Frame, a: Sample, u: number, r: number) {
    const id = a.index + 31,
      angle = rand(id * 7) * tau
    const k = Math.sqrt(f.s.width),
      wind = (37 + 91 * r) * (a.power + a.burst * 0.33) * k
    const drift = 1 - Math.exp(-u * 4)
    const x = a.x + (Math.cos(angle) * wind + a.dx * 32) * drift + Math.sin(u * 11 + r * 8) * 26 * u
    const y = a.y + (Math.sin(angle) * wind - 63) * drift + 150 * u * u
    this.petal(x, y, k * (4 + 7 * rand(id * 5)), angle, u, r)
  }
  private petal(x: number, y: number, w: number, angle: number, u: number, r: number) {
    const spin = u * (4 + 7 * r) + angle,
      fade = (1 - u * u) * (0.6 + 0.4 * r)
    if (r < 0.52) {
      const sun = 0.53 + 0.47 * Math.cos(spin * 3)
      this.put(x, y, w * (0.24 + sun * 0.31), w * (0.24 + sun * 0.31), angle, fade * sun, r, -1)
    } else {
      const tilt = 0.09 + 0.59 * Math.abs(Math.cos(spin * 1.63))
      this.put(x, y, w, w * tilt, spin + 0.37 * Math.sin(11 * u), fade, r)
    }
  }
  protected blossom(f: Frame, x: number, y: number, u: number) {
    const k = Math.sqrt(f.s.width)
    this.flower(x, y, 191 * k, -0.52 + 0.52 * ease(u), u, 0.94, 1.19, f.q)
    const count = Math.round((14 + f.q * 15) * f.s.particles)
    for (let i = 1; i <= count; i++) {
      const r = rand(i * 71),
        seed = rand(i * 319)
      const delay = seed * 0.36 + (i % 3 === 0 ? 0.33 : 0.055),
        t = (u - delay) / (1 - delay)
      if (t <= 0) continue
      const angle = i * 2.4 + 0.28 * seed + t * (0.55 + seed * 1.3)
      const radius = (37 + 46 * seed + (78 + 90 * r) * ease(t)) * k
      this.petal(
        x + radius * Math.cos(angle),
        y + 0.89 * radius * Math.sin(angle) + t * t * 85,
        k * (6 + 10 * seed),
        angle,
        t,
        r,
      )
    }
  }
}
