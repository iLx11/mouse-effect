import { open } from './browser.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { page, browser } = await open(2560, 1440)
try {
  const info = await page.evaluate(async () => {
    const e = window.engine
    const { palette: colors } = await import('/src/settings.ts')
    let results = []
    for (let i = 0; i < e.fx.length; i++) {
      e.change({ ...e.s, effect: i, color: colors[i], auto: false, quality: 2 })
      const dt = [],
        start = performance.now()
      let last = 0
      e.demo = (t) => {
        const v = t - start * 0.001
        e.input.push(1280 + 920 * Math.cos(4 * v), 720 + 474 * Math.sin(7 * v), t)
      }
      e.wake()
      await new Promise((done) => {
        function step(t) {
          if (last && t > start + 530) dt.push(t - last)
          last = t
          if (t - start > 3550) done()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      })
      e.demo = null
      dt.sort((a, b) => b - a)
      const tail = dt.slice(0, Math.ceil(dt.length * 0.01)),
        avg = dt.reduce((a, b) => a + b, 0) / dt.length
      results.push({
        effect: i,
        fps: 1000 / avg,
        meanMs: avg,
        low: (1000 * tail.length) / tail.reduce((a, b) => a + b, 0),
        calls: e.pipe.r.info.render.calls,
        textures: e.pipe.r.info.memory.textures,
      })
    }
    return { gpu: e.pipe.gpu, size: [e.canvas.width, e.canvas.height], results }
  })
  console.log(info)
  writeFileSync('report/v1.3/1440p.json', JSON.stringify(info, null, 2))
  await page.setViewportSize({ width: 896, height: 512 })
  await page.waitForTimeout(300)
  const check = await page.evaluate(async () => {
    const { defaults } = await import('/src/settings.ts')
    const e = window.engine,
      checks = []
    const ctx = e.pipe.r.getContext(),
      arr = new Uint8Array(4 * 896 * 512)
    const read = () => {
      ctx.readPixels(0, 0, 896, 512, ctx.RGBA, ctx.UNSIGNED_BYTE, arr)
      return arr.slice()
    }
    for (let i = 0; i < e.fx.length; i++) {
      e.reset()
      e.change({ ...defaults(i), auto: false, quality: 2, background: 2 })
      e.frame(0.99)
      e.frame(1)
      const clear = read()
      for (let n = 0; n <= 47; n++) {
        const t = 1 + n / 120
        e.input.push(73 + n * 15, 236 + 92 * Math.sin(n * 0.14), t)
        e.frame(t)
      }
      const active = read()
      for (let n = 48; n < 64; n++) e.frame(1 + n / 120)
      const late = read()
      e.frame(8)
      const final = read()
      let lit = 0,
        diff = 0,
        left = 0,
        maxDelta = 0
      for (let j = 0; j < clear.length; j += 4) {
        if (Math.abs(active[j + 1] - clear[j + 1]) > 3) lit++
        if (Math.abs(active[j + 1] - late[j + 1]) > 3) diff++
        if (clear[j] !== final[j] || clear[j + 1] !== final[j + 1] || clear[j + 2] !== final[j + 2]) {
          left++
          for (let k = 0; k < 3; k++)
            maxDelta = Math.max(maxDelta, Math.abs(clear[j + k] - final[j + k]))
        }
      }
      checks.push({ effect: i, lit, diff, left, maxDelta, idle: e.idle, error: ctx.getError() })
    }
    return checks
  })
  console.log(check)
  writeFileSync('report/v1.3/restoration.json', JSON.stringify(check, null, 2))
  for (const f of check)
    assert.ok(f.lit > 100 && f.diff > 100 && f.maxDelta <= 1 && f.left < 5 && f.idle && f.error === 0)
} finally {
  await browser.close()
}
