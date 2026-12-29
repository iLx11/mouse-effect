import { OneMinusSrcAlphaFactor } from 'three'
import { Batch } from '../engine/Batch'
import { MotifTrail, ease, rand, tau } from './MotifTrail'
import type { Frame, Pipeline } from '../engine/Pipeline'
import type { Sample } from '../engine/InputManager'
import sprites from '../glsl/floret.glsl?raw'
import surface from '../glsl/blossom.glsl?raw'
import shape from '../glsl/blossom.vert?raw'
import thread from '../glsl/thread.glsl?raw'

// One curved patch per sepal, petal, receptacle or stamen. Only the single
// bloom at the click point needs enough subdivisions for close inspection.
const attributes = ['plant', 'part', 'pose']
const trailParts = [7, 10, 8, 6, 1, 9]
const heroParts = [7, 12, 10, 8, 1, 18]
const trailSize = trailParts.reduce((sum, n) => sum + n)
const heroSize = heroParts.reduce((sum, n) => sum + n)
export class Blossom extends MotifTrail {
  readonly releaseDuration = 1.67
  readonly needsDepth = true
  private trail = new Batch(1536, attributes, 10, 8)
  private hero = new Batch(64, attributes, 26, 22)
  private flowers
  private closeUp
  constructor(p: Pipeline) {
    super(p, sprites, 171, thread, { seconds: 1.65 }, 2048)
    this.mesh.material.blendDst = OneMinusSrcAlphaFactor
    const mat = p.material(surface, shape, true)
    mat.blendDst = OneMinusSrcAlphaFactor
    mat.depthTest = mat.depthWrite = true
    this.flowers = p.mesh(mat, this.trail.geo)
    this.closeUp = p.mesh(mat, this.hero.geo)
  }
  protected anchor(f: Frame, a: Sample, u: number, r: number) {
    if (u > 0.91) return
    const w = Math.sqrt(f.s.width) * (31 + 19 * a.power + 23 * r) * (1 + 0.14 * a.burst)
    const z = u / 0.91,
      rise = ease(4.9 * z) * w
    const dx = rise * (a.dy * (a.dx < 0 ? -0.45 : 0.45) + 0.24 * (r - 0.5))
    const dy = -rise * (0.78 + 0.31 * r)
    this.flower(f, a.x + dx, a.y + dy, w, z, r, a.x, a.y, false)
  }
  private flower(
    f: Frame,
    x: number,
    y: number,
    w: number,
    u: number,
    seed: number,
    rootX: number,
    rootY: number,
    large: boolean,
  ) {
    const batch = large ? this.hero : this.trail
    // Admit whole flowers, prioritising recent anchors on very long strokes.
    if (batch.count + (large ? heroSize : trailSize) > batch.max) return
    const fade = 1 - u ** 4
    const distance = Math.hypot(x - rootX, y - rootY)
    this.put(
      (x + rootX) * 0.5,
      (y + rootY) * 0.5,
      distance * 0.5,
      w * 0.31,
      Math.atan2(y - rootY, x - rootX),
      fade * ease(12 * u),
      seed,
      -2,
    )
    const open = ease(u * 2.15)
    const lean = 0.19 * Math.sin(seed * 11 + u * 2.4) + 0.06 * Math.sin(u * 8)
    const pitch = 0.33 + 0.38 * open + 0.095 * Math.sin(7 * seed + 2.6 * u)
    const angle = seed * 5.9 + 0.24 * open + 0.12 * u
    const data = batch.data
    this.p.region.add(x, y, w * (1.28 + Math.max(0, u - 0.59) * 3.6) + 3)
    // -1: calyx, 0..2: whorls, 3: domed heart, 4: pollen-tipped filaments.
    for (let tier = -1; tier <= 4; tier++) {
      const count = (large ? heroParts : trailParts)[tier + 1]
      for (let j = 0; j < count; j++) {
        if (tier === 4 && f.q === 0 && j % 2) continue
        const id = rand(23 + j * 29 + tier * 187 + Math.floor(seed * 99))
        const delay = tier < 0 ? 0 : 0.019 + 0.029 * tier + 0.034 * id
        const t = (u - delay) / (1 - delay)
        if (t <= 0) continue
        const fall = tier >= 0 && tier < 3 ? Math.max(0, (t - 0.59 - 0.15 * id) * 3.6) : 0
        const opacity = fade * ease(13 * t) * (1 - Math.min(1, fall) ** 2)
        if (opacity < 0.005) continue
        const k = batch.count++ * batch.buffer.stride
        data[k] = x
        data[k + 1] = y
        data[k + 2] = w
        data[k + 3] = large ? 0.5 : -0.42 + 0.08 * seed
        data[k + 4] = angle + ((j + 0.43 * tier) * tau) / count + 0.13 * (id - 0.5)
        data[k + 5] = tier
        data[k + 6] = id
        data[k + 7] = opacity
        data[k + 8] = lean
        data[k + 9] = pitch
        data[k + 10] = Math.min(1, t * (2.85 + 0.44 * id))
        data[k + 11] = fall
      }
    }
  }
  protected override draw() {
    super.draw()
    const batch = this.hero.count ? this.hero : this.trail
    if (!batch.count) return
    batch.upload()
    this.p.draw(batch === this.hero ? this.closeUp : this.flowers)
    batch.count = 0
  }
  override dispose() {
    this.hero.dispose()
    this.trail.dispose()
    super.dispose()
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
    const w = Math.min(186 * k, f.w * 0.46, f.h * 0.45),
      rise = w * ease(5 * u)
    this.flower(f, x, y - rise * 0.105, w, u, 0.94, x + rise * 0.082, y + rise * 0.84, true)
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
