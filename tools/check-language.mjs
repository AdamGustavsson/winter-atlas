import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {browserLanguage,english,french,joinLabels,gradeLabel} from '../i18n.js'
import {typeNames} from '../valley.js'
import {closeViews} from '../close.js'
import profiles from '../routeProfiles.json' with {type:'json'}
const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8')
for(const [tags,expected] of [
 [['fr'],'fr'],[['FR-ca','en-US'],'fr'],[['sv-SE','fr_CH','en'],'fr'],
 [['en-GB','fr-FR'],'en'],[['it','es'],'en'],[[],'en']
])assert.equal(browserLanguage(tags),expected)
for(const name of Object.values(typeNames))assert.notEqual(french(name),name)
const pistes=joinLabels('Grands Montets',gradeLabel('Green / blue',true))
assert.equal(french(pistes),'Grands Montets · Piste verte / bleue')
assert.equal(english(pistes),'Grands Montets · Green / blue piste')
assert.equal(french('Refuge · 3,051 m'),'Refuge · 3 051 m')
assert.equal(french('Wind lips'),'Neige sculptée par le vent')
assert.equal(french('ENSA Couloir'),'Couloir de l’ENSA')
assert.equal(french('Show ENSA Couloir'),'Afficher le tracé · Couloir de l’ENSA')
assert.equal(french('Walking downhill'),'Descente à pied')
const html=read('index.html')
const help=[...html.matchAll(/<div data-help lang="(\w+)">([\s\S]*?)<\/div>/g)]
assert.deepEqual(help.map(h=>h[1]),['en','fr'])
const sources=block=>[...block.matchAll(/href="(.+?)"/g)].map(m=>m[1]).sort()
assert.ok(sources(help[0][2]).length>17)
assert.deepEqual(sources(help[0][2]),sources(help[1][2]))
const proper=new Set(['Séracs d’Argentière','Couloir du Passon','© IGN · Copernicus ·','EN','English','Français','Mont Blanc','Chamonix · France','Aiguille du Midi','Pistes','N','H','Glacier Rond'])
const routes=Object.keys(JSON.parse(read('routes.json')))
const rows=[...html.matchAll(/data-show="(\d+)"><i[^>]*><\/i>([^<]+)<\/button><label[^>]*><input[^>]*data-route="(\d+)"/g)]
assert.deepEqual(Object.keys(profiles),routes)
assert.equal(rows.length,12)
for(const [,id,name,route] of rows){
 assert.equal(id,route)
 assert.equal(routes[id],name)
 proper.add(name)
 const {metres,up,down,peak,heights}=profiles[name]
 assert.equal(heights.length,101)
 if(+id>=9){
  assert.equal(closeViews[34+Number(id)-9][0],name)
  if(+id===11)assert.ok(peak>3290&&peak<3305&&up>600&&down>2300&&heights.at(-1)<1500)
  else assert.ok(metres>=1400&&metres<3200&&peak>2480&&peak<2530&&down>400)
 }else assert.ok(metres>5000&&peak>2600&&peak<4850)
 assert.ok(Math.abs((heights.at(-1)-heights[0])-(up-down))<12)
 assert.ok(peak>=Math.max(...heights)-6)
}
assert.equal(closeViews[13][0],routes[4])
assert.equal(closeViews[14][0],routes[5])
const ui=html.replace(/<div data-help[^>]*>[\s\S]*?<\/div>|<script\b[^>]*>[\s\S]*?<\/script>/g,'')
const labels=[...ui.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"|>([^<>]+)</g)]
 .map(m=>(m[1]||m[2]).trim().replaceAll('&amp;','&')).filter(v=>/[a-zA-Z]/.test(v)&&!proper.has(v))
const untranslated=[...new Set(labels.filter(v=>french(v)===v))]
assert.deepEqual(untranslated,[])
console.log('Language preferences, '+labels.length+' labels, matching help sources, '+rows.length+' route profiles and overlay IDs passed')
