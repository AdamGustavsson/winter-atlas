import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import textures from '../mobileTextures.json' with {type:'json'}
import heightSheets from '../heightSheets.json' with {type:'json'}
import {appleMobileDevice,deviceProfile} from '../performance.js'

const asset = path => readFileSync(new URL('../dist/'+path, import.meta.url))
const fingerprint = bytes => createHash('sha256').update(bytes).digest('hex')

test('handheld hardware hints select a compact startup even without a memory hint', () => {
 for (const device of [
  {userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)'},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform:'MacIntel', maxTouchPoints:5}
 ]) {
  assert(appleMobileDevice(device))
  const profile = deviceProfile({handheld:appleMobileDevice(device), cores:8, maxTexture:16384})
  assert(profile.mobileTextures && profile.compact && !profile.msaa)
  assert.equal(profile.decoding, 2)
 }
 assert(!appleMobileDevice({platform:'MacIntel',maxTouchPoints:0}))
 assert(!deviceProfile({cores:12,maxTexture:16384}).mobileTextures)
 assert(!deviceProfile({cores:4,maxTexture:4096}).mobileTextures)
})

test('compact variants match their source revisions and keep full elevation samples', () => {
 for (const [source, variant] of Object.entries(textures)) {
  assert.equal(fingerprint(asset(source)), variant.source, source+' changed. Run tools/pack-mobile-textures.py.')
  assert.equal(fingerprint(asset(variant.path)), variant.asset, variant.path)
 }
 for (const source of [...Object.keys(heightSheets), 'alps.jpg', 'mn.jpg', 'folds.jpg']) {
  assert(!Object.hasOwn(textures, source), source+' supplies the terrain geometry')
 }
 const survey = textures['survey.jpg']
 const samples = gunzipSync(asset(survey.path))
 assert.equal(samples.length, 4096*6144)
 assert.equal(fingerprint(samples), survey.pixels)
 assert.deepEqual([textures['canopy.jpg'].width,textures['canopy.jpg'].height],[2048,1500])
 assert.deepEqual([textures['streets.png'].width,textures['streets.png'].height],[2048,1500])
 for (const name of ['granite.jpg','alpine.jpg','iceSun.jpg','iceCast.jpg']) {
  assert.deepEqual([textures[name].width,textures[name].height],[1024,1024],name)
 }
})
