// Run with a local copy of the public gtag library. Fulfill every request in
// memory, including the synthetic production origin and Google's collect URLs.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {chromium} = require('playwright')
const tag = readFileSync(process.argv[2])
const origin = 'https://mont-blanc-winter-atlas.pages.dev'
const read = file => readFileSync(join(__dirname, '../dist', file))
async function check(browser, mode) {
 const page = await browser.newPage({serviceWorkers:'block',
  userAgent: mode === 'instagram' ? 'Mozilla/5.0 (iPhone) Mobile Instagram 355' : undefined})
 const errors = [], external = [], scripts = []
 page.on('pageerror', e => errors.push(e.message))
 await page.addInitScript(mode => {
  if (mode === 'dnt') Object.defineProperty(navigator, 'doNotTrack', {value:'1'})
  if (mode === 'gpc') Object.defineProperty(navigator, 'globalPrivacyControl', {value:true})
 }, mode)
 const host = mode === 'preview' ? 'https://preview.mont-blanc-winter-atlas.pages.dev' : origin
 await page.context().route('**/*', route => {
  const request = route.request()
  const url = new URL(request.url())
  if (url.origin === host) {
   if (url.pathname === '/') return route.fulfill({contentType:'text/html', body:read('index.html')})
   if (url.pathname === '/analytics.js') return route.fulfill({contentType:'text/javascript',body:read('analytics.js')})
   return route.fulfill({status:204})
  }
  if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
   scripts.push(url.searchParams.get('id'))
   return route.fulfill({contentType:'text/javascript',body:tag})
  }
  external.push(request.url() + '&' + (request.postData() || ''))
  return route.fulfill({status:204})
 })
 await Promise.all([
  mode === 'production' && page.waitForRequest(/google-analytics\.com\/g\/collect/, {timeout:8000}),
  page.goto(host + '/?igsh=PRIVATE&gclid=PRIVATE&email=PRIVATE#PRIVATE',
            {referer:'https://PRIVATE.example/'})
 ])
 if (mode === 'production') {
  await page.evaluate(() => history.replaceState(null, '', '#another-view'))
  await page.waitForTimeout(1000)
  assert.deepEqual(scripts,['G-2CK6L19TV6'])
  const hits = external.map(address => new URL(address))
  assert.equal(hits.filter(url => url.searchParams.get('en') === 'page_view').length,1)
  for (const hit of hits) {
   assert(hit.hostname.endsWith('.google-analytics.com'))
   assert.equal(hit.searchParams.get('tid'),scripts[0])
   assert.equal(hit.searchParams.get('gcs'),'G100')
   assert.equal(hit.searchParams.get('npa'),'1')
   assert.equal(hit.searchParams.get('dl'),origin+'/')
   assert(!hit.searchParams.get('dr'))
   assert(!hit.href.toLowerCase().includes('private'))
  }
 } else {
  assert.deepEqual(scripts,[])
  assert.deepEqual(external,[])
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(await page.context().cookies(),[])
 assert.deepEqual(await page.evaluate(() => [...Object.keys(localStorage),...Object.keys(sessionStorage)]),[])
 console.log(mode, scripts.length, 'tags,', external.length, 'intercepted requests, no cookies or web storage')
 await page.close()
}
;(async () => {
 const browser = await chromium.launch({channel:'chrome'})
 try {
  for (const mode of ['production','instagram','preview','dnt','gpc']) await check(browser,mode)
 } finally { await browser.close() }
})()
