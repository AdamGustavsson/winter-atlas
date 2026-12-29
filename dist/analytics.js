// Queue the defaults before loading Google's library. No grant or consent update.
;(() => {
 const id = 'G-2CK6L19TV6'
 window.dataLayer = window.dataLayer || []
 function gtag() { window.dataLayer.push(arguments) }
 gtag('consent', 'default', {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  personalization_storage: 'denied'
 })
 // A config-only override can be too late for the initial page view.
 gtag('set', {
  ads_data_redaction: true,
  url_passthrough: false,
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
  page_location: location.origin + '/',
  page_referrer: '',
  page_title: 'Mont Blanc · Winter Atlas'
 })
 gtag('js', new Date())
 gtag('config', id)
 const script = document.createElement('script')
 script.async = true
 script.referrerPolicy = 'no-referrer'
 script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
 document.head.append(script)
})()
