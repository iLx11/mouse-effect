// Replay the actual Windows run in a browser to inspect the panel without
// touching the user's running instance. This is a UI test, not a GPU probe.
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { gpuLabel } from '../src/Graphics.ts'
const log = readFileSync(process.argv[2], 'utf8')
  .trim()
  .split('\n')
  .map((x) => JSON.parse(x))
const { adapters } = log.find((row) => row.stage === 'device')
const snapshots = log.filter((row) => row.stage === 'layer-test').map((row) => row.details)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 620 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const url = 'http://localhost:1420/'
  await page.route(url, async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        /<script type="module" src="\/src\/main\.ts[^"]*"><\/script>/,
        '',
      ),
    })
  })
  await page.goto(url)
  await page.evaluate(async (models) => {
    const { mockIPC, mockWindows } = await import('/node_modules/@tauri-apps/api/mocks.js')
    window.isTauri = true
    mockWindows('main')
    mockIPC(
      (cmd, payload) => {
        if (cmd === 'take_login_launch') return false
        if (cmd === 'startup_setting') {
          if (typeof payload.enabled === 'boolean') window.loginEnabled = payload.enabled
          return !!window.loginEnabled
        }
        if (cmd === 'to_tray') {
          window.hiddenByButton = true
          return
        }
        if (cmd === 'benchmark_mode') return false
        if (cmd === 'desktop_state') return { paused: false, enabled: true, shortcut: true, monitors: 2 }
        if (cmd === 'graphics_adapters') return models
        throw new Error(cmd)
      },
      { shouldMockEvents: true },
    )
    await import('/src/main.ts')
  }, adapters)
  await page.waitForSelector('#inventory', { state: 'attached' })
  await page.locator('#startup').check()
  assert.ok(await page.evaluate(() => window.loginEnabled))
  await page.locator('#startup').uncheck()
  assert.equal(await page.evaluate(() => window.loginEnabled), false)
  await page.click('#tray')
  assert.ok(await page.evaluate(() => window.hiddenByButton))
  await page.click('#graphics', { timeout: 4000 })
  await page.waitForFunction(() => document.getElementById('adapters')?.textContent?.length > 6, null, {
    timeout: 3000,
  })
  assert.equal(await page.textContent('#adapters'), adapters.map(gpuLabel).join('\n'))
  assert.equal(await page.textContent('#adapter'), '等待鼠标移动')
  // Ensure that a delayed idle report from A cannot replace active B.
  const current = snapshots.find((r) => r.screen === 'overlay-1' && r.owner)
  const idle = snapshots.find((r) => r.screen === 'overlay-0' && !r.owner)
  await page.evaluate(
    async (rows) => {
      for (const row of rows)
        await window.__TAURI_INTERNALS__.invoke('plugin:event|emit', {
          event: 'layer-meter',
          payload: { ...row, quality: 2 },
        })
    },
    [current, idle],
  )
  assert.equal(await page.textContent('#adapter'), gpuLabel(current.gpu))
  assert.ok((await page.textContent('#surface')).includes(current.size))
  const dialog = page.locator('#graphicDialog')
  const clipped = await dialog.evaluate(
    (el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
  )
  await dialog.screenshot({ path: 'report/v1.3/gpu-replay.png' })
  assert.equal(clipped, false)
  assert.deepEqual(errors, [])
  console.log('PASS: adapter list, active monitor, out-of-order idle event, no clipping at 900x620')
} finally {
  await browser.close()
}
