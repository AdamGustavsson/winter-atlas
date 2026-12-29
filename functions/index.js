// Count document loads, not people. No browser beacon or persistent visitor ID.
const home = 'https://mont-blanc-winter-atlas.pages.dev/'
const stream = 'G-2CK6L19TV6'

function isPageView(request, response) {
 const { origin, pathname } = new URL(request.url)
 if (origin + pathname !== home || request.method !== 'GET') return false
 if (response.status !== 304 &&
     (response.status !== 200 || !response.headers.get('content-type')?.startsWith('text/html'))) return false
 const h = request.headers
 if (h.get('sec-fetch-dest') !== 'document' || h.get('sec-fetch-mode') !== 'navigate') return false
 if (h.get('sec-gpc') === '1' || h.get('dnt') === '1') return false
 if (/prefetch|prerender/i.test([h.get('purpose'), h.get('sec-purpose')].join(' '))) return false
 const ua = h.get('user-agent')
 return ua && !/\bInstagram\b|bot\b|spider|crawler|facebookexternalhit|preview/i.test(ua)
}

// Only fixed labels may leave the server. Never pass arbitrary UTM text,
// referral hosts, click identifiers or referrer paths to Analytics.
const channels = [
 ['instagram', 'social', 'instagram.com', 'instagr.am'],
 ['facebook', 'social', 'facebook.com', 'fb.com'],
 ['linkedin', 'social', 'linkedin.com', 'lnkd.in'],
 ['reddit', 'social', 'reddit.com', 'redd.it'],
 ['youtube', 'social', 'youtube.com', 'youtu.be'],
 ['tiktok', 'social', 'tiktok.com'],
 ['x', 'social', 'x.com', 'twitter.com', 't.co'],
 ['google', 'organic', 'google.com', 'google.se', 'google.fr', 'google.co.uk', 'google.de'],
 ['bing', 'organic', 'bing.com'],
 ['duckduckgo', 'organic', 'duckduckgo.com'],
 ['newsletter', 'email']
]
const campaigns = ['winter_atlas', 'winter_atlas_reel']
const media = ['social', 'organic', 'referral', 'email', 'cpc', 'paid_social']

function traffic(request) {
 const query = new URL(request.url).searchParams
 const param = name => query.getAll(name).find(value => value.trim())?.trim().toLowerCase()
 const reel = param('ig') === 'reel'
 const source = param('utm_source') || (reel ? 'instagram' : '')
 const tagged = channels.find(([name]) => name === source)
 let referrer
 const raw = request.headers.get('referer')
 if (raw && !tagged) {
  try {
   const url = new URL(raw)
   if (/^https?:$/.test(url.protocol) && url.origin + '/' !== home) referrer = url.hostname
  } catch { /* Malformed Referer. */ }
 }
 const referred = referrer && channels.find(([, , ...domains]) =>
  domains.some(domain => referrer === domain || referrer.endsWith('.' + domain)))
 const [atlas_source, fallback] = tagged || referred ||
  (referrer ? ['other', 'referral'] : ['direct_or_unknown', 'none'])
 const medium = param('utm_medium')
 const campaign = param('utm_campaign')
 return {
  atlas_source,
  atlas_medium: tagged && media.includes(medium) ? medium : fallback,
  atlas_campaign: campaigns.includes(campaign) ? campaign :
   (reel && atlas_source === 'instagram' ? 'winter_atlas_reel' : 'none')
 }
}

async function recordView(secret, labels) {
 const url = new URL('https://region1.google-analytics.com/mp/collect')
 url.searchParams.set('measurement_id', stream)
 url.searchParams.set('api_secret', secret)
 const [a, b] = crypto.getRandomValues(new Uint32Array(2))
 const payload = {
  client_id: (a + 1) + '.' + (b + 1),
  consent: { ad_user_data: 'DENIED', ad_personalization: 'DENIED' },
  events: [{
   name: 'page_view',
   params: {
    page_location: home,
    page_title: 'Mont Blanc · Winter Atlas',
    ...labels,
    session_id: Math.floor(Date.now() / 1000),
    engagement_time_msec: 1
   }
  }]
 }
 const result = await fetch(url, {
  method: 'POST',
  redirect: 'error',
  headers: {
   'Content-Type': 'application/json',
   'CF-Connecting-IP': '0.0.0.0',
   'X-Forwarded-For': '0.0.0.0',
   'X-Real-IP': '0.0.0.0'
  },
  body: JSON.stringify(payload)
 })
 if (!result.ok) console.warn('GA4 page view returned HTTP', result.status)
}

export async function onRequestGet({ request, env, next, waitUntil }) {
 const response = await next()
 if (env.GA4_API_SECRET && isPageView(request, response)) {
  // A fetch error may include the URL and its API secret. Log no exception data.
  waitUntil(recordView(env.GA4_API_SECRET, traffic(request)).catch(() => console.warn('GA4 page view failed')))
 }
 return response
}
