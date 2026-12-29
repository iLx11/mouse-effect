import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 830 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://localhost:1420')
  await page.waitForSelector('#preview')
  await page.waitForTimeout(1580)
  for (const [w, h] of [
    [1280, 830],
    [900, 620],
    [390, 844],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    if (w !== 1280) {
      await page.click('#demo')
      await page.waitForTimeout(970)
    }
    await page.screenshot({ path: `report/v1.3/studio-${w}.png` })
    console.log(
      w,
      await page.evaluate(() => [
        document.body.scrollWidth,
        document.querySelector('.params').scrollHeight,
        document.querySelector('.params').clientHeight,
      ]),
    )
  }
  await page.setViewportSize({ width: 1280, height: 830 })
  await page.click('#graphics')
  assert.ok((await page.textContent('#adapter')).length > 2)
  assert.equal(await page.inputValue('#power'), 'high-performance')
  await page.screenshot({ path: 'report/v1.3/gpu.png' })
  await page.selectOption('#power', 'low-power')
  await page.selectOption('#resolution', 'economy')
  await page.uncheck('#clickFeedback')
  await Promise.all([page.waitForEvent('load'), page.click('#applyGraphics')])
  await page.click('#graphics')
  assert.equal(await page.inputValue('#power'), 'low-power')
  assert.equal(await page.inputValue('#resolution'), 'economy')
  assert.equal(await page.isChecked('#clickFeedback'), false)
  assert.equal(
    await page.evaluate(
      () => document.querySelector('canvas').getContext('webgl2').getContextAttributes().powerPreference,
    ),
    'low-power',
  )
  await page.check('#clickFeedback')
  await page.click('#applyGraphics')
  for (let i = 0; i < 26; i++) {
    await page.click('#fx' + (i % 13), { timeout: 950 })
    assert.equal(await page.getAttribute('#fx' + (i % 13), 'aria-pressed'), 'true')
  }
  for (const [index, key] of [...'1234567890-=r'].entries()) {
    await page.keyboard.press(key)
    assert.equal(await page.getAttribute('#fx' + index, 'aria-pressed'), 'true')
  }
  await page.waitForTimeout(980)
  await page.screenshot({ path: 'report/v1.3/redstorm-studio.png' })
  await page.locator('#width').fill('165')
  await page.click('#save')
  await page.fill('#presetName', 'Test 01')
  await page.locator('form button').click()
  await page.click('#reset')
  await page.click('#library')
  await page.locator('#saved button').first().click()
  assert.equal(await page.inputValue('#width'), '165')
  await page.reload()
  await page.waitForSelector('#fx12[aria-pressed="true"]')
  assert.equal(await page.inputValue('#width'), '165')
  await page.click('#pause')
  assert.equal(await page.textContent('#fps'), '已暂停')
  await page.click('#pause')
  await page.click('#expand')
  await page.keyboard.press('Escape')
  await page.mouse.move(350, 270)
  await page.mouse.move(780, 452, { steps: 24 })
  await page.waitForTimeout(2650)
  assert.equal(await page.textContent('#fps'), '空闲')
  assert.deepEqual(errors, [])
  console.log('UI tests passed')
} finally {
  console.log(errors)
  await browser.close()
}
