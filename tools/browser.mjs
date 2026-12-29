import { chromium } from 'playwright-core'
export async function open(width = 1100, height = 620) {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--use-angle=d3d11',
      '--disable-background-timer-throttling',
    ],
  })
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('console', (m) => {
    if (m.type() !== 'debug') console.log(m.text())
  })
  page.on('pageerror', (e) => console.error(e))
  await page.goto((process.env.URL || 'http://localhost:1420') + '/?test')
  await page.waitForFunction(() => !!window.engine, null, { timeout: 6000 })
  return { browser, page }
}
