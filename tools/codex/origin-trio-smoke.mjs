import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { startArenaFixture } from './arena-test-server.mjs'
import { clickSummon } from './arena-ui-actions.mjs'

export async function checkOriginTrio(browser, url, path = '/arceus-demo') {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  await page.addInitScript(() => {
    window.originNow = 1000
    window.requestAnimationFrame = callback => { window.originTick = callback; return 1 }
  })
  const advance = duration => page.evaluate(ms => {
    for (let time = 0; time < ms; time += 100) window.originTick(window.originNow += 100)
  }, duration)
  const button = page.locator('#arena-origin')
  const label = page.locator('#arena-origin-callout')
  const stage = () => page.locator('#arena').getAttribute('data-creation-stage')
  try {
    const atlases = new Set()
    page.on('response', response => {
      const pathname = new URL(response.url()).pathname
      if (pathname.startsWith('/origin-') && response.ok()) atlases.add(pathname)
    })
    await page.goto(url + path)
    await page.waitForFunction(() => !document.querySelector('#arena-origin').disabled, undefined, { polling: 50 })
    assert.equal(atlases.size, 6)
    await advance(100)
    await clickSummon(page, '#arena-origin')
    assert.equal(await stage(), 'arrival')
    assert.equal(await button.isDisabled(), true)
    assert.equal(await label.isHidden(), true)
    await advance(4000)
    assert.equal(await label.textContent(), 'Dialga · Origin Forme')
    await page.screenshot({ path: 'dist/origin-dialga-change.png' })
    await advance(1300)
    assert.equal(await label.textContent(), 'Palkia · Origin Forme')
    await page.screenshot({ path: 'dist/origin-palkia-change.png' })
    await advance(1400)
    assert.equal(await label.textContent(), 'Giratina · Origin Forme')
    await page.screenshot({ path: 'dist/origin-giratina-change.png' })
    await advance(3800)
    assert.equal(await label.textContent(), 'Palkia · Spacial Rend')
    await page.screenshot({ path: 'dist/origin-spacial-rend.png' })
    await advance(3300)
    assert.equal(await label.textContent(), 'Dialga · Roar of Time')
    await page.screenshot({ path: 'dist/origin-roar-of-time.png' })
    await advance(3100)
    assert.equal(await label.textContent(), 'Giratina · Shadow Force')
    await page.screenshot({ path: 'dist/origin-shadow-force.png' })
    await page.setViewportSize({ width: 370, height: 440 })
    await advance(7300)
    assert.equal(await stage(), 'absent')
    assert.equal(await button.isEnabled(), true)
    await clickSummon(page, '#arena-origin')
    await advance(4000)
    await page.locator('button[data-mode=rest]').click()
    assert.equal(await stage(), 'absent')
    assert.equal(await label.isHidden(), true)
    await clickSummon(page, '#arena-creation')
    assert.equal(await stage(), 'arrival')
    assert.equal(await label.isHidden(), true)
    assert.deepEqual(errors, [])
    console.log('PASS: Origin Trio loads six atlases, transforms all three pets, casts each signature, completes in Auto, resizes, cancels and preserves Space / Time.')
  } finally {
    await page.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fixture = await startArenaFixture()
  let browser
  try {
    const executablePath = process.env.PIXEL_PET_BROWSER || [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find(existsSync)
    browser = await chromium.launch({ executablePath })
    await checkOriginTrio(browser, fixture.url, '/')
  } finally {
    await browser?.close()
    await fixture.close()
  }
}
