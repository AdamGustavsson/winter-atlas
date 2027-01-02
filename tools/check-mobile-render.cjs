// Optional browser regression. Serve dist/ on 127.0.0.1 and install Playwright's browsers.
const assert = require('node:assert/strict')
const { chromium, devices, webkit } = require('playwright')
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 8000)

async function pixels(page) {
 const {width,height} = page.viewportSize()
 const clip = {x:Math.floor(width*.22),y:Math.floor(height*.29),width:Math.floor(width*.56),height:Math.floor(height*.45)}
 const shot = await page.screenshot({clip,scale:'css'})
 const colors = await page.evaluate(async data => {
  const image = new Image()
  image.src = 'data:image/png;base64,'+data
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width=image.width;canvas.height=image.height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data
  const palette=new Set()
  for(let i=0;i<rgba.length;i+=40)palette.add((rgba[i]<<16)+(rgba[i+1]<<8)+rgba[i+2])
  return palette.size
 }, shot.toString('base64'))
 assert(colors > 500, 'Expected visible terrain in the screenshot, found '+colors+' colors')
 return {colors,shot}
}

async function setRoute(page, hash) {
 await page.evaluate(hash => { location.hash=hash }, hash)
}

async function check(engine) {
 const launch = engine === 'webkit' ? {} : {
  executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader']
 }
 const browser = await (engine === 'webkit' ? webkit : chromium).launch(launch)
 try {
  const page = await browser.newPage({...devices['iPhone 13'], locale:'en-US', reducedMotion:'reduce'})
  // Allow the first sector-shader compilation on software-only CI runners.
  page.setDefaultTimeout(120000)
  const errors = [], failed = []
  page.on('pageerror', e => { errors.push(e.message); console.error(e) })
  page.on('crash', () => errors.push('Browser page crashed'))
  page.on('console', message => {
   if(message.type()==='error'){errors.push(message.text());console.error(message.text())}
  })
  page.on('response', r => { if (r.status()>=400)failed.push(r.url()) })
  await page.addInitScript(() => {
   window.lostContexts=0
   addEventListener('webglcontextlost',event=>{if(event.target.id==='world')window.lostContexts++},true)
  })
  const start = Date.now()
  await page.goto(origin+'/?ig=reel', {referer:'https://l.instagram.com/'})
  await page.waitForSelector('#load', {state:'detached', timeout:120000})
  const ready = Date.now()-start
  const info = await page.evaluate(() => {
   const resources = performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.encodedBodySize])
   const gl = document.querySelector('#world').getContext('webgl2')
   return {resources,preserved:gl.getContextAttributes().preserveDrawingBuffer}
  })
  const paths = info.resources.map(([path])=>path)
  assert(info.preserved)
  assert(paths.includes('/mobile-terrain/aerial.jpg') && paths.includes('/mobile-terrain/survey.dat'))
  assert(paths.includes('/heights/alps.dat') && paths.includes('/folds.jpg'))
  for(const name of ['survey.jpg','aerial.jpg','granite.jpg','alpine.jpg','canopy.jpg','streets.png']){
   assert(!paths.includes('/'+name), name+' would be decoded at desktop resolution')
  }
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false')
  await page.locator('#clean').tap()
  const overview=await pixels(page)
  await page.locator('#restore').tap()

  await page.locator('#tour').tap()
  await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>.1||document.querySelector('#terrainError'))
  assert.deepEqual(errors,[])
  await page.locator('#play').tap()
  await page.locator('#sceneName').selectOption({label:'Mer de Glace'})
  await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>=43)
  const flyover=await pixels(page)
  assert(!overview.shot.equals(flyover.shot))
  await page.locator('#exit').tap()

  await setRoute(page,'midi-z')
  await page.waitForFunction(()=>document.querySelector('#placeName').textContent==='Midi Z')
  const midi=await pixels(page)
  assert(!overview.shot.equals(midi.shot))
  await setRoute(page,'houches-follow-201273542')
  await page.waitForFunction(()=>!document.querySelector('#skiControls').hidden&&
   Number(document.querySelector('#seek').value)>.2||document.querySelector('#terrainError'))
  assert.deepEqual(errors,[])
  // The guided ski camera fades its controls while playing. Pause using
  // the playback button's keyboard activation before taking over by touch.
  await page.locator('#play').press('Enter')
  assert.equal(await page.locator('#play').getAttribute('aria-label'),'Play flight')
  await page.locator('#seek').evaluate(input=>{input.value=6;input.dispatchEvent(new Event('input',{bubbles:true}))})
  await page.locator('#freeToggle').tap()
  await page.locator('#steer').waitFor({state:'visible'})
  await page.locator('[data-drive="left"]').tap()
  await page.locator('[data-drive="brake"]').tap()
  const skiing=await pixels(page)
  assert(!midi.shot.equals(skiing.shot))
  await page.locator('#freeToggle').tap()
  await page.locator('#exit').tap()
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false')
  assert.equal(await page.evaluate(()=>window.lostContexts),0)
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])

  await page.evaluate(()=>document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.getByRole('alert').filter({hasText:'The 3D view was interrupted.'}).waitFor()
  assert.equal(await page.getByRole('button',{name:'Reload atlas'}).count(),1)
  console.log(engine, browser.version(), ready+'ms to ready', paths.length+' startup requests',
   info.resources.reduce((bytes,[,size])=>bytes+size,0)+' encoded bytes',
   [overview.colors,flyover.colors,midi.colors,skiing.colors].join('/')+' screenshot colors',
   'flyover playback and seek, route switch, free ski controls, context loss recovery UI passed')
 } finally { await browser.close() }
}

(async()=>{
 for(const engine of (process.argv[3]?[process.argv[3]]:['webkit','chromium']))await check(engine)
})().catch(error=>{console.error(error);process.exitCode=1})
