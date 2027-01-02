// Optional local browser check. Serve dist/ on 127.0.0.1 first (see README).
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 8000)
const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36'
const target = origin + '/?igsh=a%2Bb%20c&x=1&x=2#midi-z'
const copied = target.replace('#', '&utm_source=instagram#')

async function check(browser, userAgent, locale, expected, embedded, clipboard) {
 const page = await browser.newPage({
  userAgent, locale, isMobile: true, hasTouch: true,
  viewport: userAgent.includes('Android') ? {width: 360, height: 690} : {width: 390, height: 844}
 })
 page.setDefaultTimeout(90000)
 const errors = [], files = []
 page.on('pageerror', e => errors.push(e.message))
 page.on('request', r => files.push(new URL(r.url()).pathname))
 page.on('response', r => { if (!r.ok()) errors.push(r.url()) })
 if (clipboard === 'granted') {
  await page.context().grantPermissions(['clipboard-write','clipboard-read'], {origin})
 } else if (embedded) {
  await page.addInitScript(mode => {
   const denied = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))
   Object.defineProperty(navigator, 'clipboard', {value: mode === 'denied' ? {writeText: denied} : undefined})
   Object.defineProperty(window, 'localStorage', {get: deniedStorage})
   function deniedStorage() { throw new DOMException('Blocked', 'SecurityError') }
  }, clipboard)
 }
 const landing = embedded ? target : copied
 await page.goto(landing, {referer: 'https://l.instagram.com/'})
 const guide = page.locator('#installGuide')
 if (embedded) {
  const button = page.locator('main button')
  await button.tap()
  if (clipboard === 'granted') {
   await page.waitForSelector('button.copied')
   assert.equal(await page.evaluate(() => navigator.clipboard.readText()), copied)
   await page.evaluate(() => { location.hash = 'flight-over-chamonix' })
   await page.waitForSelector('button.copied', {state:'detached'})
   await button.tap()
   await page.waitForSelector('button.copied')
   assert.equal(await page.evaluate(() => navigator.clipboard.readText()), copied.replace('midi-z','flight-over-chamonix'))
   for (const [path, result = path] of [
    ['/#midi-z', '/?utm_source=instagram#midi-z'],
    ['/?ig=reel#midi-z'],
    ['/?utm_source=newsletter&utm_campaign=winter_atlas#midi-z'],
    ['/?utm_source=instagram#midi-z']
   ]) {
    await page.evaluate(path => history.replaceState(null, '', path), path)
    await button.tap()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), origin + result)
    assert.equal(page.url(), origin + path)
   }
  } else {
   const input = page.locator('#address')
   assert(await input.isVisible())
   assert.equal(await input.inputValue(), copied)
   assert.deepEqual(await input.evaluate(el => [el.selectionStart,el.selectionEnd]), [0,copied.length])
   assert.equal(await page.locator('.copied').count(), 0)
  }
  assert.equal(await page.locator('canvas,link[rel=manifest]').count(), 0)
  assert.equal(await page.locator('html').getAttribute('lang'), expected)
  assert.deepEqual(files.sort(), ['/', '/chamonix.webp', '/mobile.js', '/welcome.css'])
 } else {
  await page.waitForSelector('#load', {state:'detached', timeout:90000})
  assert.equal(page.url(), landing)
  assert.equal(await page.locator('#placeName').textContent(), 'Midi Z')
  assert(files.includes('/app.js') && files.some(f => f.startsWith('/heights/')))
  assert(!files.includes('/chamonix.webp') && !files.includes('/welcome.css'))
  const session = await page.context().newCDPSession(page)
  const manifest = await session.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors, [])
  assert.equal(JSON.parse(manifest.data).display, 'standalone')
  await page.locator('#settingsToggle').tap()
 }
 await guide.locator('summary').tap()
 assert.equal(await guide.getAttribute('lang'), expected)
 assert(await guide.locator('strong').isVisible())
 assert.match(await guide.innerText(), userAgent.includes('Android') ? /Chrome · Android/ : /Safari.*iPhone/)
 assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
 assert.deepEqual(errors, [])
 console.log(embedded ? 'Instagram' : 'Atlas', locale, clipboard || '', files.length, 'requests')
 await page.close()
}

async function run() {
 const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {channel:'chrome'}),
  args:['--enable-unsafe-swiftshader']
 })
 try {
  await check(browser, ios+' Instagram 352.0.0.21.105', 'sv-SE', 'sv', true, 'granted')
  await check(browser, android+' Instagram 365.0.0.17.86 Android', 'sv-SE', 'sv', true, 'granted')
  await check(browser, ios+' [FBAN/Instagram;FBAV/350.0]', 'fr-CA', 'fr', true, 'missing')
  await check(browser, android+' Instagram 350.0', 'de-DE', 'en', true, 'denied')
  await check(browser, ios+' Version/18.5 Safari/604.1', 'sv-SE', 'sv', false)
  await check(browser, android, 'en-US', 'en', false)
 } finally { await browser.close() }
}
run()
