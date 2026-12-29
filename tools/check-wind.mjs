import { chromium } from 'playwright-core'

import { writeFileSync } from 'node:fs'
let b = await chromium.launch({ channel: 'chrome', headless: true })
let p = await b.newPage()
try {
  await p.goto('http://localhost:1420/report/Flux-Trails.mp4')
  await p.waitForFunction(() => document.querySelector('video')?.readyState >= 2)
  let r = await p.evaluate(async () => {
    let v = document.querySelector('video')
    v.pause()
    let c = document.createElement('canvas')
    c.width = 960
    c.height = 810
    let ctx = c.getContext('2d')
    for (let [i, t] of [13.8, 14.3, 14.8, 15.3, 15.8, 16.2].entries()) {
      await new Promise((resolve) => {
        v.onseeked = resolve
        v.currentTime = t
      })
      ctx.drawImage(v, (i % 2) * 480, Math.floor(i / 2) * 270, 480, 270)
    }
    return { image: c.toDataURL(), size: [v.videoWidth, v.videoHeight], duration: v.duration }
  })
  console.log(r.size, r.duration)
  writeFileSync('.temp/wind-check.png', Buffer.from(r.image.split(',')[1], 'base64'))
} finally {
  await b.close()
}
