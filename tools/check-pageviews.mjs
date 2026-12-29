import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {onRequestGet} from '../functions/index.js'

const home = 'https://mont-blanc-winter-atlas.pages.dev/'
const secret = 'testing+only&extra'
const headers = {
 'user-agent': 'Mozilla/5.0 (Android) Mobile Safari/537.36',
 'sec-fetch-dest': 'document',
 'sec-fetch-mode': 'navigate',
 'cf-connecting-ip': '192.0.2.24',
 cookie: 'private=abc',
 referer: 'https://private.example/'
}

async function view({url=home+'?igsh=private#route', extra={}, status=200, type='text/html; charset=utf-8', key=secret}={}) {
 const request = new Request(url, {headers:{...headers,...extra}})
 const asset = new Response(null, {status, headers:{'content-type':type}})
 const jobs = []
 const res = await onRequestGet({
  request, env:{GA4_API_SECRET:key}, next: async () => asset, waitUntil: p => jobs.push(p)
 })
 assert.equal(res, asset)
 assert.equal(res.headers.has('set-cookie'), false)
 await Promise.all(jobs)
 return jobs.length
}

test('one independent server page_view per navigation, no visitor data', async t => {
 const post = t.mock.method(globalThis, 'fetch', async () => new Response(null,{status:204}))
 assert.equal(await view(), 1)
 assert.equal(await view({status:304}), 1)
 assert.equal(post.mock.callCount(), 2)
 const clients = new Set()
 for (const {arguments:[url,init]} of post.mock.calls) {
  assert.equal(url.origin + url.pathname, 'https://region1.google-analytics.com/mp/collect')
  assert.deepEqual(Object.fromEntries(url.searchParams), {measurement_id:'G-2CK6L19TV6',api_secret:secret})
  assert.equal(init.method, 'POST')
  assert.equal(init.redirect, 'error')
  assert.doesNotMatch(JSON.stringify(init), /private|192\.0\.2|Mozilla|testing|cookie/i)
  const {client_id, ...payload} = JSON.parse(init.body)
  assert.match(client_id, /^\d+\.\d+$/)
  clients.add(client_id)
  const {session_id} = payload.events[0].params
  assert(Number.isSafeInteger(session_id) && session_id > 0)
  assert.deepEqual(payload, {
   consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},
   events:[{name:'page_view',params:{
    page_title:'Mont Blanc · Winter Atlas',page_location:home,session_id,engagement_time_msec:1,
    atlas_source:'other',atlas_medium:'referral',atlas_campaign:'none'
   }}]
  })
 }
 assert.equal(clients.size, 2)
})

test('only approved source, medium and campaign labels leave the server', async t => {
 const post = t.mock.method(globalThis,'fetch',async () => new Response())
 for (const [query, referer, source, medium, campaign='none'] of [
  ['', '', 'direct_or_unknown','none'],
  ['', home+'?utm_source=private', 'direct_or_unknown','none'],
  ['', 'no URL', 'direct_or_unknown','none'],
  ['', 'https://l.instagram.com/private', 'instagram','social'],
  ['', 'https://www.google.se/search?q=private', 'google','organic'],
  ['', 'https://instagram.com.private/', 'other','referral'],
  ['', 'https://fakeinstagram.com/', 'other','referral'],
  ['?ig=reel', '', 'instagram','social','winter_atlas_reel'],
  ['?utm_source=instagram', '', 'instagram','social'],
  ['?utm_source=&utm_source=instagram', '', 'instagram','social'],
  ['?utm_source=Instagram&utm_medium=social&utm_campaign=winter_atlas', 'https://reddit.com/', 'instagram','social','winter_atlas'],
  ['?utm_source=facebook&utm_medium=paid_social', '', 'facebook','paid_social'],
  ['?utm_source=private&utm_campaign=private&utm_medium=private', 'https://linkedin.com/private', 'linkedin','social'],
  ['?utm_source=__proto__&fbclid=private', '', 'direct_or_unknown','none']
 ]) {
  await view({url:home+query,extra:{referer}})
  const [,init] = post.mock.calls.at(-1).arguments
  assert.doesNotMatch(init.body, /private|utm_|fbclid|instagram\.com|linkedin\.com/)
  const p = JSON.parse(init.body).events[0].params
  assert.deepEqual([p.atlas_source,p.atlas_medium,p.atlas_campaign],[source,medium,campaign])
 }
})

test('no events for previews, assets, non-navigation, opt-outs or errors', async t => {
 const post = t.mock.method(globalThis,'fetch',async () => new Response())
 for (const opts of [
  {url:'http://localhost:8000/'}, {url:home.replace('https://','https://branch.')},
  {url:home+'app.js'}, {type:'application/json'}, {status:302}, {status:404}, {key:''},
  ...[{'user-agent':'Mozilla/5.0 Instagram 352'}, {'user-agent':'[FBAN/Instagram;]'},
      {'user-agent':'Googlebot/2.1'}, {'sec-fetch-dest':'iframe'}, {'sec-fetch-mode':''},
      {purpose:'prefetch'}, {'sec-purpose':'prefetch;prerender'}, {dnt:'1'}, {'sec-gpc':'1'}
  ].map(extra=>({extra}))
 ]) assert.equal(await view(opts), 0)
 assert.equal(post.mock.callCount(), 0)
})

test('delivery failures do not affect HTML or expose secrets in logs', async t => {
 const warn = t.mock.method(console,'warn',()=>{})
 t.mock.method(globalThis,'fetch',async url=>{throw Error('offline '+url)})
 assert.equal(await view(), 1)
 assert.equal(warn.mock.callCount(),1)
 assert.doesNotMatch(JSON.stringify(warn.mock.calls[0].arguments), /testing|api_secret/)
})

test('no browser analytics tag or secret in public entry points', () => {
 assert(!existsSync(new URL('../dist/analytics.js', import.meta.url)))
 for (const file of ['index.html','app.js','mobile.js']) {
  assert(!/googletagmanager\.com|google-analytics\.com|GA4_API_SECRET|G-2CK6L19TV6|analytics\.js/.test(
   readFileSync(new URL('../dist/'+file,import.meta.url),'utf8')))
 }
})
