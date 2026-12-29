import { open } from './browser.mjs'
import { writeFileSync } from 'node:fs'
const { page, browser } = await open(1920, 1080)
await page.evaluate(() => {
  window.engine.canvas.onpointermove = null
})
const total = Number(process.argv[2] || 300),
  rows = []
try {
  await page.evaluate(() => {
    const e = window.engine
    e.demo = (t) => {
      e.input.push(960 + 718 * Math.sin(t * 2.37), 540 + 375 * Math.sin(t * 4.74), t)
    }
    e.wake()
  })
  for (let j = 0; j < total / 10; j++) {
    const row = await page.evaluate(async (j) => {
      const e = window.engine
      const { defaults } = await import('/src/settings.ts')
      e.change(defaults(j % e.fx.length))
      const dt = []
      let last = 0
      const start = performance.now()
      await new Promise((resolve) => {
        function loop(t) {
          if (last) dt.push(t - last)
          last = t
          if (t - start < 10000) requestAnimationFrame(loop)
          else resolve()
        }
        requestAnimationFrame(loop)
      })
      const time = dt.reduce((a, b) => a + b, 0)
      dt.sort((a, b) => b - a)
      const tail = dt.slice(0, Math.ceil(dt.length / 100))
      return {
        index: j,
        effect: j % e.fx.length,
        fps: (1000 * dt.length) / time,
        low: (tail.length * 1000) / tail.reduce((a, b) => a + b, 0),
        textures: e.pipe.r.info.memory.textures,
        geometries: e.pipe.r.info.memory.geometries,
        heap: performance.memory?.usedJSHeapSize,
        q: e.stats.quality,
        ms: time,
      }
    }, j)
    rows.push(row)
    console.log(JSON.stringify(row))
    writeFileSync('report/v1.3/soak.json', JSON.stringify(rows, null, 2))
  }
} finally {
  await browser.close()
}
