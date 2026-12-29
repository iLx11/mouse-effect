import { palette } from '../src/settings.ts'
import { open } from './browser.mjs'
import { writeFileSync } from 'node:fs'
const { page, browser } = await open()
await page.waitForTimeout(500)
for (const [i, color] of palette.entries()) {
  if (i >= (await page.evaluate(() => window.engine.fx.length))) break
  const url = await page.evaluate(
    ([i, color]) => {
      const e = window.engine
      e.reset()
      e.change({ ...e.s, effect: i, color, auto: false })
      const w = e.canvas.clientWidth,
        h = e.canvas.clientHeight
      for (let j = 0; j <= 54; j++) {
        const u = j / 54,
          t = 4 + u * 0.62
        e.input.push(w * (0.09 + 0.82 * u), h * (0.54 + 0.18 * Math.sin(u * 6.28 - 1.2)), t)
        e.frame(t)
      }
      return e.canvas.toDataURL()
    },
    [i, color],
  )
  writeFileSync('report/v1.3/fx' + i + '.png', Buffer.from(url.split(',')[1], 'base64'))
}
await browser.close()
