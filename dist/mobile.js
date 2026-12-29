// The same home-screen instructions appear before and after the browser switch.
;(() => {
 if (!inInstagram && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) return

 const messages = {
  sv: {
   heading: 'Utforska i 3D',
   open: 'Öppna atlasen utanför Instagram. Kopiera länken och klistra in den i adressfältet i Safari eller Chrome.',
   android: 'Öppna atlasen utanför Instagram. Kopiera länken och klistra in den i adressfältet i Chrome eller din vanliga webbläsare.',
   copy: 'Kopiera länk', copied: 'Länken är kopierad', link: 'Länk till atlasen',
   manual: 'Håll fingret på länken och välj Kopiera.',
   save: 'Spara som app',
   appleSteps: 'Tryck på Dela och välj Lägg till på hemskärmen. Slå på Öppna som webbapp om valet visas. Tryck på Lägg till.',
   chromeSteps: 'Tryck på ⋮ och välj Installera och skapa genväg eller Lägg till på startskärmen. Välj Installera om det finns, annars Skapa genväg.',
   online: 'Atlasen behöver internet.'
  },
  en: {
   heading: 'Explore in 3D',
   open: 'Open the atlas outside Instagram. Copy the link and paste it into the address bar in Safari or Chrome.',
   android: 'Open the atlas outside Instagram. Copy the link and paste it into the address bar in Chrome or your usual browser.',
   copy: 'Copy link', copied: 'Link copied', link: 'Atlas link',
   manual: 'Touch and hold the link, then choose Copy.',
   save: 'Save as an app',
   appleSteps: 'Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.',
   chromeSteps: 'Tap ⋮ and choose Install and create shortcut or Add to Home screen. Select Install if available, otherwise Create shortcut.',
   online: 'The atlas needs an internet connection.'
  },
  fr: {
   heading: 'Explorez en 3D',
   open: 'Ouvrez l’atlas en dehors d’Instagram. Copiez le lien et collez-le dans la barre d’adresse de Safari ou de Chrome.',
   android: 'Ouvrez l’atlas en dehors d’Instagram. Copiez le lien et collez-le dans la barre d’adresse de Chrome ou de votre navigateur habituel.',
   copy: 'Copier le lien', copied: 'Lien copié', link: 'Lien vers l’atlas',
   manual: 'Appuyez longuement sur le lien, puis choisissez Copier.',
   save: 'Installer l’application',
   appleSteps: 'Touchez Partager, puis Sur l’écran d’accueil. Activez Ouvrir comme app web si cette option apparaît, puis touchez Ajouter.',
   chromeSteps: 'Touchez ⋮, puis Installer et créer un raccourci ou Ajouter à l’écran d’accueil. Choisissez Installer si possible, sinon Créer un raccourci.',
   online: 'L’atlas nécessite une connexion Internet.'
  }
 }

 // The viewer may still be loading when the guide arrives.
 let saved
 try { saved = localStorage.getItem('winter-atlas.language') } catch {}
 function language() {
  if (saved === 'en' || saved === 'fr') return saved
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language || 'en']
  for (const tag of tags) {
   const base = tag.toLowerCase().split(/[-_]/)[0]
   if (base === 'sv' || base === 'fr' || base === 'en') return base
  }
  return 'en'
 }

 const guide = document.createElement('details')
 guide.id = 'installGuide'
 function translateGuide() {
  guide.lang = language()
  const t = messages[guide.lang]
  guide.innerHTML = `
   <summary>
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18.5h4M9 10h6m-3-3v6"/></svg>
    ${t.save}
   </summary>
   <div>
    ${atlasAndroid ? '' : `<strong>Safari / Chrome · iPhone &amp; iPad</strong><p>${t.appleSteps}</p>`}
    ${atlasIOS ? '' : `<strong>Chrome · Android</strong><p>${t.chromeSteps}</p>`}
    <small>${t.online}</small>
   </div>`
 }
 translateGuide()
 if (!inInstagram) {
  const settings = document.querySelector('#settings')
  settings.append(guide)
  settings.addEventListener('toggle', () => { if (!settings.matches(':popover-open')) guide.open = false })
  document.querySelector('#language').addEventListener('change', event => {
   saved = event.target.value
   translateGuide()
  })
  window.addEventListener('languagechange', translateGuide)
  return
 }

 const t = messages[guide.lang]
 document.documentElement.lang = guide.lang
 const main = document.createElement('main')
 main.innerHTML = `
  <div class="wordmark"></div>
  <section>
   <h1>${t.heading}</h1>
   <p>${atlasAndroid ? t.android : t.open}</p>
   <button type="button">
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M5 16a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h8a2 2 0 0 1 2 2"/></svg>
    <span role="status">${t.copy}</span>
   </button>
   <div id="manual" hidden>
    <label id="hint" for="address">${t.manual}</label>
    <input id="address" readonly aria-label="${t.link}" aria-describedby="hint">
   </div>
  </section>
  <footer>© IGN · Copernicus · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></footer>`
 main.querySelector('.wordmark').append(...document.querySelector('#home').children)
 main.querySelector('section').append(guide)
 document.body.replaceChildren(main)

 const button = main.querySelector('button')
 const status = button.querySelector('span')
 const manual = main.querySelector('#manual')
 const address = main.querySelector('input')
 address.addEventListener('click', () => address.select())
 function reset() {
  manual.hidden = true
  status.textContent = t.copy
  button.classList.remove('copied')
 }
 window.addEventListener('hashchange', reset)
 window.addEventListener('pageshow', reset)
 function instagramLink(href) {
  const params = new URL(href).searchParams
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      params.getAll('utm_source').some(value => value.trim()) || params.get('ig') === 'reel') return href
  // Append before the fragment without re-encoding any existing parameters.
  const index = href.indexOf('#')
  const base = index < 0 ? href : href.slice(0, index)
  const fragment = href.slice(base.length)
  const query = base.indexOf('?')
  let separator = '?'
  if (query >= 0) separator = base.endsWith('&') || query === base.length - 1 ? '' : '&'
  return base + separator + 'utm_source=instagram' + fragment
 }
 button.addEventListener('click', async () => {
  reset()
  const url = location.href
  try {
   await navigator.clipboard.writeText(instagramLink(url))
   if (location.href !== url) return
   status.textContent = t.copied
   button.classList.add('copied')
  } catch {
   address.value = instagramLink(location.href)
   manual.hidden = false
   address.focus()
   address.select()
  }
 })
})()
