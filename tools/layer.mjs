import { open } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import pkg from '../package.json' with { type: 'json' }
import assert from 'node:assert/strict'
const { browser, page } = await open(1200, 700)
try {
  const stats = await page.evaluate(async () => {
    const { defaults } = await import('/src/settings.ts')
    const e = window.engine
    e.overlay = true
    e.pipe.u.overlay.value = true
    const gl = e.pipe.r.getContext(),
      pixels = new Uint8Array(1200 * 700 * 4)
    function area() {
      gl.readPixels(0, 0, 1200, 700, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let lit = 0,
        left = 0
      for (let j = 3; j < pixels.length; j += 4)
        if (pixels[j] > 3) {
          lit++
          if ((j >> 2) % 1200 < 240) left++
        }
      return { lit, left }
    }
    const results = []
    for (let i = 0; i < e.fx.length; i++) {
      e.reset()
      e.change({ ...defaults(i), quality: 2, auto: false })
      e.frame(1)
      for (let n = 0; n <= 42; n++) {
        const t = 1 + n / 90
        e.push(60 + n * 6, 350, t)
        e.frame(t)
      }
      const active = area()
      const tip = pixels[(350 * 1200 + 312) * 4 + 3]
      // Leave during a live effect. Re-enter within the stroke join threshold
      // on the far side of the layer: no ghost line or stale simulation.
      e.retire()
      const retiredTrail = area()
      e.push(880, 350, 1.48)
      e.frame(1.48)
      e.push(902, 350, 1.5)
      e.frame(1.5)
      const resumed = area()
      e.frame(8)
      const idle = area()
      const t = performance.now() * 0.001
      e.release(925, 350)
      e.frame(t + 0.05)
      const mark = area()
      e.retire()
      const exit = area()
      const reset = e.idle && e.input.count === 0
      e.push(850, 350, t + 0.06)
      e.frame(t + 0.06)
      const first = area()
      e.release(925, 350)
      e.frame(performance.now() * 0.001 + (e.fx[i].releaseDuration ?? 0.285) + 0.1)
      const late = area()
      e.graphics.clickFeedback = false
      e.release(925, 350)
      e.frame(performance.now() * 0.001 + 3.0)
      const disabled = area()
      e.graphics.clickFeedback = true
      results.push({
        i,
        active,
        retiredTrail,
        resumed,
        tip,
        idle,
        mark,
        exit,
        reset,
        first,
        late,
        disabled,
        error: gl.getError(),
      })
    }
    return results
  })
  console.log(stats)
  const folder = `report/v${pkg.version}`
  mkdirSync(folder, { recursive: true })
  writeFileSync(`${folder}/alpha.json`, JSON.stringify(stats, null, 2))
  for (const f of stats)
    assert.ok(
      f.active.lit > 200 &&
        f.retiredTrail.lit === 0 &&
        f.resumed.left === 0 &&
        f.tip === 0 &&
        f.idle.lit === 0 &&
        f.mark.lit > 100 &&
        f.mark.left === 0 &&
        f.exit.lit === 0 &&
        f.reset &&
        f.first.lit === 0 &&
        f.late.lit === 0 &&
        f.disabled.lit === 0 &&
        f.error === 0,
    )
} finally {
  await browser.close()
}
