import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { open } from './browser.mjs'

const dir = process.argv[2] || '.temp/blossom'
mkdirSync(dir, { recursive: true })
const { page, browser } = await open(1920, 1080)
try {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  if (process.argv.includes('--bench')) {
    const result = await page.evaluate(async () => {
      const { defaults, effects } = await import('/src/settings.ts')
      const e = window.engine
      e.change({ ...defaults(effects.indexOf('blossom')), auto: false })
      const start = performance.now() / 1000,
        intervals = []
      let last = 0,
        next = 0,
        calls = 0
      await new Promise((resolve) => {
        e.demo = (t) => {
          const u = t - start
          e.input.push(960 + 710 * Math.cos(u * 3), 540 + 310 * Math.sin(u * 5), t)
          if (u >= next) {
            e.release(960, 540)
            next += 1.8
          }
          if (u > 2) {
            intervals.push(1000 * (t - last))
            calls = Math.max(calls, e.pipe.r.info.render.calls)
          }
          last = t
          if (u >= 8) resolve()
        }
        e.wake()
      })
      e.demo = null
      e.retire()
      intervals.sort((a, b) => b - a)
      const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length
      return {
        gpu: e.pipe.gpu,
        size: [e.canvas.width, e.canvas.height],
        samples: intervals.length,
        fps: 1000 / mean(intervals),
        meanMs: mean(intervals),
        low: 1000 / mean(intervals.slice(0, Math.ceil(intervals.length / 100))),
        calls,
      }
    })
    console.log(result)
    writeFileSync(`${dir}/bench.json`, JSON.stringify(result, null, 2))
  }
  for (const [width, height] of [
    [960, 540],
    [390, 480],
  ]) {
    await page.setViewportSize({ width, height })
    const result = await page.evaluate(async () => {
      const { defaults, effects } = await import('/src/settings.ts')
      const e = window.engine,
        w = innerWidth,
        h = innerHeight
      const frames = []
      const gl = e.pipe.r.getContext()
      const capture = () => frames.push(e.canvas.toDataURL())
      const checks = []
      for (const quality of [0, 1, 2, 3]) {
        e.change({ ...defaults(effects.indexOf('blossom')), auto: false, quality })
        e.retire()
        e.frame(1)
        const empty = e.canvas.toDataURL()
        for (let j = 0; j <= 90; j++) {
          const u = j / 90
          e.input.push(85 + (w - 170) * u, h * 0.6 + 72 * Math.sin(6.28 * u - 1.2), 1 + u)
        }
        e.frame(2.18)
        const stroke = e.canvas.toDataURL()
        if (quality === 2) frames.push(stroke)
        e.reset()
        e.release(w / 2, h * 0.55)
        for (const dt of [0.13, 0.29, 0.52, 0.79, 1.28]) {
          e.frame(e.mark.z + dt)
          if (quality === 2) capture()
        }
        const active = e.canvas.toDataURL()
        // Compare two distinct stages with the same seed, and verify that
        // the flower actually rendered depth, not just the floating sprites.
        const pixels = new Uint8Array(4 * gl.drawingBufferWidth * gl.drawingBufferHeight)
        gl.readPixels(
          0,
          0,
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        )
        const blue = pixels.filter((v, i) => i % 4 === 2 && v > 90).length
        e.pipe.r.setRenderTarget(e.pipe.hdrTarget)
        const depth = gl.getParameter(gl.DEPTH_BITS)
        e.pipe.r.setRenderTarget(null)
        e.frame(e.mark.z + 3)
        checks.push({
          quality,
          trail: stroke !== empty,
          burst: active !== empty,
          blue,
          depth,
          idle: e.idle,
          restored: e.canvas.toDataURL() === empty,
          error: gl.getError(),
        })
        e.retire()
      }
      // A bloom overlapping an older flower should be identical on replay,
      // even after an intervening depth-free effect at the same resolution.
      const replay = () => {
        e.change({ ...defaults(effects.indexOf('blossom')), auto: false, quality: 2 })
        e.retire()
        e.input.push(w / 2, h * 0.58, 4)
        e.input.push(w / 2 + 55, h * 0.58, 4.04)
        e.release(w / 2, h * 0.55)
        e.mark.z = 4.1
        e.frame(4.89)
        const image = e.canvas.toDataURL()
        e.retire()
        return image
      }
      const first = replay()
      e.change({ ...defaults(effects.indexOf('blade')), auto: false, quality: 2 })
      e.release(70, 80)
      e.frame(e.mark.z + 0.1)
      if (first !== replay()) throw Error('Depth or colour retained after switching effects')
      if (frames[1] === frames[3] || frames[3] === frames[5]) throw Error('Bloom did not animate')
      return { frames, checks }
    })
    console.log(width, result.checks)
    for (const [i, url] of result.frames.entries())
      writeFileSync(`${dir}/${width}-${i}.png`, Buffer.from(url.split(',')[1], 'base64'))
    for (const c of result.checks)
      assert.ok(
        c.trail && c.burst && c.blue > 1000 && c.depth >= 16 && c.idle && c.restored && !c.error,
      )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
