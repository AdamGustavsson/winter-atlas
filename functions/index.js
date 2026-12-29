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

async function recordView(secret) {
 // Only the secret crosses this function boundary. Never forward the incoming
 // request, IP headers, query, user agent, referrer or any visitor identifiers.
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
  waitUntil(recordView(env.GA4_API_SECRET).catch(() => console.warn('GA4 page view failed')))
 }
 return response
}
