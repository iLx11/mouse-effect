import { Batch } from '../engine/Batch'
import { crosses } from '../engine/InputManager'
import type { Frame, Pipeline, Effect } from '../engine/Pipeline'
import { lifetime } from '../settings'
import { rand, tau } from './MotifTrail'
import vert from '../glsl/pyro.vert?raw'
import frag from '../glsl/fireworks.glsl?raw'

// Each charge draws a curved, fading exposure of its ballistic flight. The GPU
// evaluates eight intervals including drag, not an array of persistent sparks.
export class Fireworks implements Effect {
  readonly customParticles = true
  readonly releaseDuration = 1.68
  private batch = new Batch(2304, ['launch', 'burn', 'style'], 8)
  private mesh
  constructor(private p: Pipeline) {
    this.mesh = p.mesh(p.material(frag, vert, true), this.batch.geo)
  }
  private star(
    x: number,
    y: number,
    vx: number,
    vy: number,
    age: number,
    g: number,
    trail: number,
    radius: number,
    light: number,
    hue: number,
    seed: number,
  ) {
    const b = this.batch
    if (age <= 0 || age >= 1 || b.count >= b.max || light < 0.004) return
    const k = b.count++ * 12,
      data = b.data
    data[k] = x
    data[k + 1] = y
    data[k + 2] = vx
    data[k + 3] = vy
    data[k + 4] = age
    data[k + 5] = g
    data[k + 6] = trail
    data[k + 7] = radius
    data[k + 8] = light
    data[k + 9] = hue
    data[k + 10] = seed
    data[k + 11] = 0
    // An interval enclosure also contains the apex when velocity changes sign.
    const v = Math.min(1, 3.7 * age),
      pad = radius * 5 + 3
    this.p.region.add(
      x + vx * v * 0.5,
      y + vy * v * 0.5 + g * age * age * 0.5,
      Math.abs(vx) * v * 0.5 + pad,
      (Math.abs(vy) * v + g * age * age) * 0.5 + pad,
    )
  }
  private shell(
    x: number,
    y: number,
    radius: number,
    u: number,
    count: number,
    hue: number,
    id: number,
    large = false,
  ) {
    if (u <= 0 || u >= 1) return
    for (let j = 0; j < count && this.batch.count < this.batch.max; j++) {
      // Golden angle + projected shell depth keep previous stars stable as quality changes.
      const key = id + j * 121,
        r = rand(key + 1),
        z = rand(key * 13 + 2) * 2 - 1
      const a = j * 2.39996323 + id * 0.31 + 0.17 * r,
        limb = Math.sqrt(1 - z * z)
      const stretch = radius * (0.77 + 0.25 * rand(key + 53)) * (0.22 + 0.78 * limb)
      const age = u / (0.69 + 0.31 * rand(key * 5)),
        twinkle = 0.8 + 0.2 * Math.sin(22 * r + age * (23 + 24 * r))
      const light = (large ? 1.56 : 1.27) * (0.74 + 0.36 * z) * twinkle * (1 - age * age)
      const vx = Math.cos(a) * stretch,
        vy = Math.sin(a) * stretch
      const fall = radius * (0.47 + 0.4 * r)
      this.star(
        x,
        y,
        vx,
        vy,
        age,
        fall,
        0.16 + 0.17 * r,
        (large ? 1.52 : 1.07) * (0.7 + 0.76 * r),
        light,
        hue,
        r,
      )
      if (large && r > 0.67 && age > 0.47 && age < 0.94) {
        const t = (age - 0.47) / 0.47,
          travel = 1 - Math.exp(-3.7 * 0.47)
        for (let k = 0; k < 4; k++) {
          const theta = 1.571 * k + r * 23
          this.star(
            x + vx * travel,
            y + vy * travel + fall * 0.47 * 0.47,
            Math.cos(theta) * 22,
            Math.sin(theta) * 22 + 4,
            t,
            28,
            0.12,
            0.92,
            light * (1 - t),
            0.07,
            r,
          )
        }
      }
    }
  }
  render(f: Frame) {
    const { s, time, input, q } = f,
      life = lifetime(s),
      first = input.start(time, life),
      k = Math.sqrt(s.width)
    const density = [0.36, 0.57, 0.84, 1.1][q] * s.particles
    for (let i = input.count - 1; i >= first && this.batch.count < this.batch.max; i--) {
      const a = input.at(i),
        u = (time - a.t) / life,
        r = rand(i * 23 + 45)
      if (u <= 0) continue
      if (crosses(a, 211)) {
        const seed = rand(i * 67 + 5),
          delay = 0.048 + 0.062 * seed
        const dx = a.dx * 32 * k,
          dy = -(29 + 48 * seed) * k + a.dy * 22
        const y = a.y + dy * 0.94 + 8
        if (u < delay * 1.45)
          this.star(
            a.x,
            a.y,
            dx,
            dy,
            u / (delay * 1.45),
            12,
            0.67,
            1.78,
            1.9 * (1 - u / (delay * 1.45)),
            0,
            seed,
          )
        const radius = (41 + 61 * seed + 23 * a.burst) * k * (0.48 + 0.62 * a.power)
        this.shell(
          a.x + dx * 0.94,
          y,
          radius,
          (u - delay) / (1 - delay),
          Math.floor(12 + density * (12 + 21 * a.power)),
          seed,
          i * 7 + 11,
        )
      }
      if (u > 0.39 || !crosses(a, 4)) continue
      const launch = (12 + 61 * r * r) * a.power * k,
        angle = rand(i * 13 + 78) * tau
      const age = u / (0.11 + 0.28 * r)
      this.star(
        a.x,
        a.y,
        launch * Math.cos(angle) + 15 * a.dx,
        launch * Math.sin(angle) - 16,
        age,
        54,
        0.47,
        k * (1.08 + 0.63 * r),
        (0.47 + density * 0.54) * (1 - age),
        0.08,
        r,
      )
    }
    this.draw()
  }
  burst(f: Frame, x: number, y: number, u: number) {
    const k = Math.sqrt(f.s.width),
      id = Math.floor(x + 17 * y),
      density = [0.35, 0.55, 0.82, 1.07][f.q] * f.s.particles
    this.shell(x, y, 208 * k, u, Math.round(42 + density * 103), 0.08, id, true)
    this.shell(x, y, 149 * k, (u - 0.052) / 0.81, Math.round(18 + density * 58), 0.54, id + 55, true)
    this.shell(x, y, 89 * k, (u - 0.11) / 0.59, Math.round(14 + density * 30), 0.86, id + 89)
    this.shell(x, y, 48 * k, (u - 0.19) / 0.55, Math.round(11 + density * 16), 0.1, id + 237)
    this.draw()
  }
  private draw() {
    if (!this.batch.count) return
    this.batch.upload()
    this.p.draw(this.mesh)
    this.batch.count = 0
  }
  reset() {
    this.batch.count = 0
  }
  dispose() {
    this.batch.dispose()
  }
}
