import type { Pipeline, Frame } from '../engine/Pipeline'
import type { Sample } from '../engine/InputManager'
import { MotifTrail, ease, rand, tau } from './MotifTrail'
import frag from '../glsl/morpho.glsl?raw'

export class Morpho extends MotifTrail {
  readonly releaseDuration = 0.93
  constructor(p: Pipeline) {
    super(p, frag, 103, undefined, { seconds: 1.16 })
  }
  private wing(x: number, y: number, r: number, turn: number, phase: number, light: number, k: number) {
    // Foreshortening is independent of the heading: a butterfly can bank and flap at once.
    const flap = 0.38 + 0.62 * (0.5 + 0.5 * Math.cos(phase)) ** 0.66
    this.put(x, y, r * flap, r * 0.84, turn, light * (0.72 + 0.28 * flap), k)
  }
  protected anchor({ s, time }: Frame, a: Sample, u: number, r: number) {
    const k = rand(a.index * 27 + 13),
      side = k > 0.5 ? 1 : -1,
      w = Math.sqrt(s.width),
      phase = u * (8 + 9 * k) + r * tau,
      sweep = side * (32 + 117 * r) * ease(u) * w * (0.58 + 0.58 * a.power + 0.26 * a.burst),
      flow = (34 + 56 * k) * u + Math.sin(phase) * u * 29,
      x = a.x - a.dy * sweep + flow * a.dx + 21 * u * Math.cos(phase),
      y = a.y + a.dx * sweep + flow * a.dy - 102 * u * u - 16 * u * Math.sin(phase),
      size = (17 + 21 * k * k) * (0.68 + 0.36 * a.power) * w * ease(0.22 + 7 * u) * (1 - u ** 3),
      heading =
        Math.atan2(a.dy, a.dx) +
        Math.PI * 0.5 +
        side * (0.53 + 0.93 * r) +
        Math.sin(phase) * 0.39 +
        a.turn * 0.28
    this.wing(x, y, size, heading, time * (10 + 6 * k) + r * 18, 1.5 * (1 - u ** 1.6), r)
  }
  protected scatter({ s, time }: Frame, a: Sample, u: number, r: number) {
    const k = rand(a.index * 167 + 38),
      theta = Math.atan2(a.dy, a.dx) + r * tau,
      d = (19 + 135 * k) * ease(u) * s.width * (a.power + 0.64 * a.burst),
      x = a.x + Math.cos(theta) * d + Math.sin(12 * u + tau * r) * u * 30,
      y = a.y + Math.sin(theta) * d - 103 * u * u,
      rad = (2.7 + 8.4 * k ** 4) * Math.sqrt(s.width) * (1 - u ** 2)
    this.put(
      x,
      y,
      rad,
      rad * (0.22 + 0.32 * Math.abs(Math.cos(time * 4 + 8 * r))),
      theta + u * (3 + 6 * r),
      1.21 * (1 - u),
      r,
      1,
    )
  }
  protected blossom({ s, q }: Frame, x: number, y: number, u: number) {
    const fade = 1 - u * u,
      w = Math.sqrt(s.width),
      open = ease(u * 1.27)
    // Smaller wing scales peel away from the same rotating release vortex.
    const dust = Math.floor([12, 24, 38, 54][q] * s.particles)
    for (let i = 0; i < dust; i++) {
      const k = rand(i * 237 + 7),
        phase = rand(i * 253 + 71),
        theta = phase * tau + open * 1.4 + k * u,
        radius = w * (13 + (15 + 119 * k) * ease(u * 1.14)),
        size = w * (2 + 4 * k) * fade
      this.put(
        x + radius * Math.cos(theta),
        y + radius * Math.sin(theta) - u * u * 40,
        size,
        size * (0.21 + 0.19 * k),
        theta + 1.36 + u * 3,
        1.52 * fade * fade,
        phase,
        1,
      )
    }
    for (let i = 0; i < 7; i++) {
      const k = rand(i * 229 + 15),
        theta = (i * tau) / 7 + open * 0.89 + 0.52 * k,
        d = w * (15 + open * (63 + 71 * k)),
        size = w * (13 + 21 * k) * fade * ease(0.32 + u * 7)
      this.wing(
        x + Math.cos(theta) * d,
        y + Math.sin(theta) * d - 45 * u * u,
        size,
        theta + 1.89,
        17 * u + 5 * k,
        fade * 1.72,
        k,
      )
    }
  }
}
