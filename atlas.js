import {busProfile} from './skiBus.js'
import {storyFilm,storyLabels} from './muletsStory.js'
import {busFilms} from './skiBusPath.js'
import {iceClimbFilm,iceClimbProfile,iceClimbLabels} from './iceClimb.js'
import {nordicFilm,nordicProfile,nordicLabels} from './nordic.js'
import {addTranslations} from './i18n.js'
import {mountainLines} from './bigMountain.js'
import {contestants} from './contestants.js'
addTranslations(nordicLabels)
addTranslations(iceClimbLabels)
addTranslations(storyLabels)
import {cloudFilm,cloudProfile} from './inversion.js'
import {speedFilm,speedProfile} from './speedPath.js'
import {flightFilm,flightProfile} from './flightPath.js'
import {avalancheFilm,avalancheProfile} from './avalanche.js'
import {rescueFilm,rescueProfile} from './rescue.js'
import {parkLines} from './parks.js'
import {roadFilm,roadProfile} from './roadFlight.js'
import {railFilms,railProfile} from './railway.js'
import {closeViews,tourForView} from './close.js'
import {routeDetails,routeNames} from './routeFacts.js'
import {namedPistes} from './pistes.js'
import {destinations,regions,areaIndex,liftRegions,typeNames,areaLines,chairLabel} from './valley.js'
import {labels} from './outing.js'
import {put,pair,english,french,joinLabels,gradeLabel} from './i18n.js'
const $=id=>document.getElementById(id)
// The directory and both searches share these 24-unit pictograms.
// Keep the silhouettes distinct at the 20 px size used in the drawer.
const rope='<path d="M2 6 22 2"/>'
export const liftIcons={
 gondola:rope+'<path d="M10 4.5 11 9M6 9h12l3 5v4l-3 3H6l-3-3v-4zM3 16h18m-9-7v7"/>',
 chair_lift:rope+'<path d="M10 4.5 4 10v5a2 2 0 0 0 2 2h5m-1-6-1 3h7l2 6M8 21h11l3-1.5"/><circle cx="11" cy="8" r="1.8" fill="currentColor" stroke="none"/>',
 platter:rope+'<path d="M15 3.5 12 9 9 18"/><ellipse cx="9" cy="19" rx="6.5" ry="2.3" transform="rotate(18 9 19)"/>',
 drag_lift:rope+'<path d="M12 4v14M3.5 21l2-3h13l2 3M10 8h4"/>',
 rope_tow:'<circle cx="4.5" cy="12" r="2.5"/><circle cx="19.5" cy="6.5" r="2.5"/><path d="M4 9.5 19 4M4.5 14.5V21m15-12v7M9 8l1 3m4-5 1 3"/>',
 magic_carpet:'<path d="M3.5 15 17 6a3 3 0 0 1 3.5 5L7 20a3 3 0 0 1-3.5-5Z"/><path d="m8 12 3.4 4.8m1-7.7 3.4 4.8"/>',
 inclined_lift:'<path d="M2 22 22 14M4 17V9l12-6h4v8zM10 6v8.5m5-11V12"/>',
 cable_car:rope+'<path d="M8 5h6l3 5H7l4-5M2 10h20v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 16.5h20M8.5 10v6.5M15.5 10v6.5"/>',
 tricable:'<path d="m2 5 20-3M2 8l20-3M9 7l1 4m5-4.8L14 11M5 11h14l2 4-2 6H5l-2-6zM4 17h16"/>'
}
const liftIcon=type=>Object.hasOwn(liftIcons,type)?type:'lift'
const symbols={
 wing:'<path d="M1 10Q1 2 12 2T23 10Q12 4 1 10Z" fill="currentColor"/><path d="M2 10l8 6M22 10l-8 6M7 8l4 8M17 8l-4 8"/><circle cx="12" cy="13" r="1" fill="currentColor"/><path d="M12 16v3l3 2M12 19l-2 3" stroke-width="2.4"/>',
 speed:'<path d="M2 14Q6 1 22 5L19 9Q10 7 2 14Z" fill="currentColor"/><path d="m4 14 11 2 4-6m-10 2 6 4m0 0-3 4m0 0 8-4M2 20l5-2m-3 5 5-2"/><circle cx="14" cy="13" r="1"/>',
 film:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m10 9 5 3-5 3Z" fill="currentColor"/>',
 settings:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
 skip:'<path d="M5 5v14l11-7z" fill="currentColor"/><path d="M19 5v14"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
 muted:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9.5l5 5m0-5-5 5"/>',
 ...liftIcons,
 compass:'<circle cx="12" cy="12" r="9.4"/><path d="m16.5 7.5-2.7 6.3-6.3 2.7 2.7-6.3z"/>',
 lift:liftIcons.gondola,
 route:'<circle cx="5" cy="18.5" r="2"/><circle cx="19" cy="5.5" r="2"/><path d="M7 18.5h9a3.3 3.3 0 0 0 0-6.6H8a3.2 3.2 0 0 1 0-6.4h9"/>',
 flight:'<path d="M21 3 3 10l7.5 3.5L14 21zM10.5 13.5 21 3"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m15.6 15.6 5 5"/>',
 pin:'<path d="M19.2 10c0 5-7.2 11.6-7.2 11.6S4.8 15 4.8 10a7.2 7.2 0 0 1 14.4 0z"/><circle cx="12" cy="10" r="2.65"/>',
 sun:'<circle cx="12" cy="12" r="4.25"/><path d="M12 1v2.6M12 20.4V23M1 12h2.6m16.8 0H23M4.2 4.2 6 6m12 12 1.8 1.8m0-15.6L18 6M6 18l-1.8 1.8"/>',
 expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M11 11h1v5m-1 0h2m-1-8v-.4"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
 eye:'<path d="M1.5 12q10.5-14.4 21 0-10.5 14.4-21 0Z"/><circle cx="12" cy="12" r="3"/>',
 left:'<path d="m14.5 6-6 6 6 6"/>',right:'<path d="m9.5 6 6 6-6 6"/>',chevron:'<path d="m6 9 6 6 6-6"/>',
 close:'<path d="m6 6 12 12m0-12L6 18"/>',play:'<path d="M6 4v16l13-8Z" fill="currentColor"/>',
 map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6 3V6"/>',
 piste:'<path d="m3 18 5-12h5l-4 12H3zm9 0 4-12h5l-5 12z"/>',
 peak:'<path d="m2 19 6-11 3 5 5-10 7 16zM13 9l2 1 2-1 2 1"/>',
 target:'<path d="M7 2H3v4m14-4h4v4M3 17v4h4m10 0h4v-4"/><circle cx="12" cy="12" r="4.6"/>'
}
function svg(key){
 return '<svg viewBox="0 0 24 24" aria-hidden="true">'+symbols[key]+'</svg>'
}
const titleCase=['Mont Blanc massif','Mer de Glace','Séracs du Géant','Mont Blanc','Chamonix','Aiguille du Midi']
const subtitles=['Chamonix · France','Glacier · Montenvers','Géant icefall','Summit · 4,806 m','Valley · 1,035 m','Téléphérique · 3,842 m']
const mainNames=['Massif','Mer de Glace','Icefall','Mont Blanc','Chamonix','Aiguille du Midi']
const groups=[
 ['Mountain railways',[50,52,42,51,53,54,55]],
 ['Route Blanche · N205',[56,57,58,59,60,61]],
 ['Mountain huts & restaurants',[40,41,43,44,45,46,47,48,49]],
 ['Snow & ice',[7,2,64,63,62,38,11,22,16]],
 ['Aiguille du Midi',[39,8,9,23,3,10,4,6,24,21]],
 ['Chamonix valley',[1,30,31,32,33,29,0]],
 ['Le Brévent · Off-piste',[34,35]],
 ['West face',[12,15,13,14]],
 ['Ski tours',[17,18,19,20,5,36,37]],
 ['La Flégère · Ski tours',[25,26,27,28]]
]
const otherTitles={2:'Glacier surface',7:'Beside the séracs',10:'Upper cabin',22:'Mont Blanc summit',23:'Lower cabin',24:'Panoramic Mont Blanc',25:'Crochues – Bérard',26:'Col des Crochues ascent',27:'Col du Belvédère',28:'Belvédère ascent'}
const captions={7:'Séracs du Géant',8:'Téléphérique · Departure',9:'Chamonix to Plan',10:'Plan to Aiguille du Midi',23:'Chamonix to Plan',24:'Seasonal cabins · Static study',13:'Aiguille du Midi · West face',14:'Aiguille du Midi · West face',19:'Ski tour · Mont Blanc',20:'Ski tour · Mont Blanc'}
const filmEntry=f=>[f.kind,f.title,f.sub,Math.floor(f.duration/60)+':'+String(f.duration%60).padStart(2,'0'),f.stages.length]
const filmList=[
 ...[storyFilm,cloudFilm,flightFilm,speedFilm,{...nordicFilm,sub:nordicFilm.area},iceClimbFilm,avalancheFilm,rescueFilm].map(filmEntry),
 ['tram','Aiguille du Midi','Cable car from Chamonix','1:36',7],
 ...busFilms.map(f=>filmEntry({...f,title:'Bus '+f.title})),
 ...railFilms.map(filmEntry),
 filmEntry(roadFilm),
 ['flight','Massif flyover','Chamonix to Mont Blanc','2:15',7],
 ['tour','Tour des Périades','Brèche Puiseux to Mer de Glace','2:21',10],
 ['mulets','Grands Mulets','Plan de l’Aiguille to Mont Blanc','3:08',13],
 ['crochues','Crochues – Bérard','La Flégère to Le Buet via Col de Bérard','2:31',6],
 ['belvedere','Col du Belvédère','La Flégère to Le Buet via Lac Blanc','2:45',7]
]
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const place=i=>otherTitles[i]||closeViews[i][0]
const groupTitle=i=>captions[i]||groups.find(([,items])=>items.includes(i))?.[0]
function node(tag,c,txt){
 const el=document.createElement(tag);el.className=c
 if(txt)put(el,txt)
 return el
}
function row(name,sub,icon,action,end='right'){
 const b=node('button','item')
 const k=node('i','glyph')
 k.innerHTML=svg(icon);b.append(k)
 const lines=node('span','itemText',name)
 if(sub)lines.append(node('small','',sub))
 b.append(lines)
 if(end){const arrow=node('i','arrow');arrow.innerHTML=svg(end);b.append(arrow)}
 b.onclick=action;return b
}

// Directionally shaded miniatures sampled from the same elevation field
// as the viewer. No secondary map service, screenshots or network tiles.
function relief(ground,x,z,span){
 const canvas=node('canvas','relief'),w=canvas.width=160,h=canvas.height=96
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h),p=img.data
 const s=span/w,grid=new Float32Array((w+2)*(h+2))
 for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++)grid[(j+1)*(w+2)+i+1]=ground(x+(i-w/2)*s,z+(j-h/2)*s)
 const read=(i,j)=>grid[(j+1)*(w+2)+i+1]
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const y=read(i,j)
  const dx=(read(i+1,j)-read(i-1,j))/(2*s),dz=(read(i,j+1)-read(i,j-1))/(2*s)
  const l=(dx*.76+dz*.41+.43)/Math.hypot(dx,dz,1)
  const shade=Math.min(1,Math.max(0,(l*.76+.23+y*.000059)))*(y%200<8?.86:1),k=4*(i+j*w)
  p[k]=28+211*shade;p[k+1]=64+181*shade;p[k+2]=92+161*shade;p[k+3]=255
 }
 ctx.putImageData(img,0,0)
 ctx.strokeStyle='#fff';ctx.fillStyle='#ff6337';ctx.lineWidth=2;ctx.beginPath();ctx.arc(w/2,h/2,6,0,2*Math.PI);ctx.fill();ctx.stroke()
 return canvas
}
export function atlas({outing,go,visit,fly,pilot,launchView,views,area,terrain,changeRoute,routeInputs,chooseSkier}){
 let opened='',context=0,group=-1,topic=null,returnTo=null,linesReady=false
 const drawer=$('drawer'),scroll=$('scroll'),query=$('query'),catalog=[],tabs=[...document.querySelectorAll('header [data-section]')]
 const sections={flights:'Choose a flight',places:'Explore',areas:'Pistes & lifts',panel:'Touring & off-piste',films:'Experiences',find:'Search atlas'}
 const detailOrder=groups.flatMap(([,items])=>items)
 document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=svg(n.dataset.icon))
 function quiet(on){
  close();document.body.classList.toggle('quiet',on)
  if(on)$('restore').focus()
 }
 $('clean').onclick=()=>quiet(true);$('restore').onclick=()=>quiet(false)
 function close(keyboard=false){
  if(!opened)return
  if(opened==='flights'){
   document.body.classList.remove('choosingFlight')
   $('launchPins').hidden=true
   launchView(false)
  }
  drawer.hidden=true;opened=''
  document.body.classList.remove('browsing')
  for(const b of tabs)b.setAttribute('aria-expanded','false')
  if(keyboard)returnTo?.focus()
 }
 function open(section,index=-1,pistes=false){
  if(document.body.classList.contains('cinema'))return
  if(opened==='flights')close()
  const active=tabs.find(b=>b.dataset.section===section)
  for(const b of tabs)b.setAttribute('aria-expanded',String(b===active))
  for(const s in sections)$(s).hidden=s!==section
  returnTo=active;drawer.hidden=false;opened=section
  document.body.classList.add('browsing')
  put($('sectionTitle'),sections[section])
  const listing=section==='areas'&&index>=0
  $('back').hidden=!listing;$('resorts').hidden=listing;$('liftIndex').hidden=!listing
  $('searchBox').hidden=section!=='find'&&section!=='areas'
  query.value=''
  put(query,section==='find'?'Search the whole atlas':'Search lifts and pistes','placeholder')
  if(section==='areas'||section==='find')indexLifts()
  if(section==='areas'&&listing)showArea(index,pistes)
  if(section==='panel')updateRoutes()
  if(section==='flights'){
   document.body.classList.add('choosingFlight')
   $('launchPins').hidden=false
   launchView(true)
  }
  if(section==='find'){search();query.focus()}
  scroll.scrollTop=0
 }
 for(const b of tabs)b.onclick=e=>{
  const section=b.dataset.section
  if(opened===section)return close()
  open(section)
  // Keyboard and assistive activation enter the drawer directly. A tap
  // on Pistes shouldn't summon the on-screen keyboard.
  if(!e.detail&&opened===section&&section!=='find'){
   (section==='areas'?query:$('hide')).focus({preventScroll:true})
  }
 }
 $('back').onclick=()=>open('areas')
 $('hide').onclick=()=>close(true)
 document.addEventListener('keydown',e=>{
  if(document.body.classList.contains('cinema')||$('about').open)return
  if($('settings').matches(':popover-open'))return
  if(e.key==='Escape'){
   if(document.body.classList.contains('quiet'))quiet(false)
   else close(true)
  }else if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!['INPUT','SELECT'].includes(e.target.tagName)){
   if(e.key==='/'){e.preventDefault();open('find')}
   if(e.key.toLowerCase()==='h')quiet(!document.body.classList.contains('quiet'))
  }else if(e.key==='Enter'&&e.target===query){
   (opened==='areas'?$('liftIndex'):$('results')).querySelector('button')?.click()
  }
 })
 document.addEventListener('pointerdown',e=>{
  if(opened&&!drawer.contains(e.target)&&!e.target.closest('[data-section],#launchPins,#settings,#settingsToggle,#soundDock'))close()
 })
 function add(name,sub,kind,fn,tags='',icon=kind){
  const action=()=>{close();fn()}
  catalog.push({name,sub,kind,icon,action,key:clean([english(name),french(name),english(sub),french(sub),tags].join(' '))})
  return action
 }
 function showBase(i){close();go(i)}
 function showDetail(i){close();visit(i)}
 for(const [i,name] of mainNames.entries()){
  const b=node('button','landmark',name),action=add(titleCase[i],subtitles[i],'peak',()=>go(i),name+' '+french(name))
  b.onclick=action;b.dataset.viewKey=name
  put(b,titleCase[i],'aria-label')
  $('landmarks').append(b)
 }
 for(const [title,items] of groups){
  $('details').append(node('h3','',title))
  for(const i of items){
   const cabin=i===24?'gondola':i===10||i===23?'cable_car':null
   const icon=cabin||'target'
   // Touring already indexes the two glacier descents in search.
   const fn=i===63||i===64?()=>showDetail(i):add(place(i),groupTitle(i),cabin?'lift':'target',()=>visit(i),place(i)==='Wind lips'?'Corniches de neige':closeViews[i][0]+(i>=56&&i<=61?' motorway autoroute highway toll station tunnel n205 route blanche':''),icon)
   const b=row(place(i),'',icon,fn);b.dataset.close=i
   $('details').append(b)
   if(cabin)$('aiguille').append(row(place(i),groupTitle(i),icon,fn))
  }
 }
 const terrainRows=[]
 for(const [i,[name,,k,view]] of destinations.entries()){
  const fn=add(name,'Ski area','map',()=>area().visit(i))
  if(i<4){
   const b=row(name,'Lifts and pistes','map',()=>open('areas',i,true))
   $('majorAreas').append(b);terrainRows.push([b,view])
  }else $('smallAreas').append(row(name,'','map',fn))
 }
 // Direct park playback, with the full selection also in each piste list.
 const big=node('div','')
 $('majorAreas').previousElementSibling.before(node('h3','',pair('Big mountain','Grand ski')),big)
 const eventName='Aiguilles Open · Aiguille Pourrie'
 const pick=pair('La Flégère · Choose a skier','La Flégère · Choisir un skieur')
 const tags=contestants.map(c=>[c.first,c.last,c.country,c.line,c.id].join(' ')).join(' ')
 big.append(row(eventName,pick,'play',add(eventName,pick,'flight',chooseSkier,'freeride competition '+tags)))
 for(const key of ['brevent','montets']){
  const i=areaIndex(regions.findIndex(([k])=>k===key))
  for(const line of mountainLines(key)){
   if(line.competition)continue
   const sub=joinLabels(destinations[i][0],pair('Big mountain','Grand ski'))
   const watch=add(line.name,sub,'flight',()=>area().visit(i,true,line.id,'follow'),'freeride backcountry big mountain '+line.id)
   big.append(row(line.name,sub,'play',watch,''))
  }
 }
 big.append(row(nordicFilm.title,nordicFilm.area,'play',()=>{close();fly('nordic')},''))
 const parks=node('div','')
 $('majorAreas').after(node('h3','','Snowparks'),parks)
 for(const key of ['balme','montets','houches']){
  const i=areaIndex(regions.findIndex(([k])=>k===key))
  for(const line of parkLines(key)){
   const b=row(line.name,joinLabels(destinations[i][0],gradeLabel(line.grade)),'play',()=>{
    close();area().visit(i,true,line.id,'follow')
   },'')
   b.querySelector('.glyph').style.color=['','#75c4ff','#ff8a86','#aab4bf'][line.level]
   parks.append(b)
  }
 }
 function thumbs(){
  const grid=terrain
  for(const [i,b] of [...$('landmarks').children].entries()){
   const [x,,z,range]=views[i]
   b.prepend(relief(grid,x,z,Math.max(2050,range*1.35)))
  }
  for(const [b,[x,,z,range]] of terrainRows)b.firstChild.replaceWith(relief(grid,x,z,range*1.47))
 }
 const lines=new Map(),pending=new Map()
 async function getLines(k){
  if(!pending.has(k))pending.set(k,areaLines(k).then(data=>{
   const list=data.lifts.slice().sort((a,b)=>a[1].localeCompare(b[1],'fr'))
   const runs=[...parkLines(regions[k][0]),...mountainLines(regions[k][0]),...namedPistes(data.runs)]
   if(regions[k][0]==='montets'){
    for(const run of runs)if(run.name.includes('Chosalets'))run.subarea='Les Chosalets'
    runs.sort((a,b)=>Number(!!a.subarea)-Number(!!b.subarea))
   }
   const i=areaIndex(k)
   lines.set(k,{list,runs})
   for(const [id,name,type] of list){
    add(name,joinLabels(destinations[i][0],type==='chair_lift'?chairLabel(id):typeNames[type]),'lift',()=>area().visit(i,false,id),type==='gondola'?'eggs cabin oeufs œufs':type==='cable_car'?'tram':'',liftIcon(type))
   }
   for(const run of runs){
    const tags=run.park?'snowpark freestyle tricks jumps park':run.parts.some(p=>p[5])?'transport traverse':''
    add(run.name,joinLabels(run.subarea??destinations[i][0],gradeLabel(run.grade,true)),'piste',()=>area().visit(i,false,run.id,'piste'),tags)
   }
   put($('majorAreas').children[k].querySelector('small'),pair(list.length+' lifts · '+runs.length+' pistes',list.length+' remontées · '+runs.length+' pistes'))
   return lines.get(k)
  }).catch(()=>{pending.delete(k);return null}))
  return pending.get(k)
 }
 async function indexLifts(){
  if(linesReady)return
  await Promise.all(liftRegions.map(getLines));linesReady=lines.size===liftRegions.length
  if(opened==='find'||opened==='areas'&&query.value)search()
 }
 let sector=-1,showPistes=false
 async function showArea(i,pistes=false){
  const destination=areaIndex(i)
  sector=i;showPistes=pistes
  const box=$('liftIndex')
  put($('sectionTitle'),destinations[destination][0])
  box.replaceChildren(row('Area overview','', 'map',()=>{close();area().visit(destination)}))
  const directory=await getLines(i)
  if(opened!=='areas'||query.value||sector!==i||pistes!==showPistes||!$('resorts').hidden)return
  if(!directory){box.append(node('p','note','Could not load the area. Reopen it to try again.'));return}
  const {list,runs}=directory,filter=node('div','catalogSwitch')
  const rows=node('div','areaList')
  box.append(filter,rows)
  function render(pickRuns){
   showPistes=pickRuns
   ;[...filter.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===Number(!pickRuns))))
   rows.replaceChildren()
   scroll.scrollTop=0
   if(pickRuns){
    let subarea
    for(const run of runs){
     if(run.subarea&&run.subarea!==subarea)rows.append(node('h3','',run.subarea))
     subarea=run.subarea
     const b=row(run.name,gradeLabel(run.grade,true),'piste',()=>{close();area().visit(destination,false,run.id,'piste')})
     b.querySelector('.glyph').style.color=['#53ddab','#75c4ff','#ff8a86','#aab4bf'][[...run.levels][0]]
     rows.append(b)
    }
    return
   }
   for(const [id,name,type,seats] of list){
    const enclosed=['cable_car','tricable','gondola','inclined_lift'].includes(type)
    const kind=type==='chair_lift'?chairLabel(id):typeNames[type],sub=enclosed?joinLabels(kind,pair(seats+' people',seats+' places')):kind
    rows.append(row(name,sub,liftIcon(type),()=>{close();area().visit(destination,false,id)}))
   }
  }
  for(const [label,pick] of [['Pistes · '+runs.length,true],[joinLabels('Lifts',String(list.length)),false]]){
   const b=node('button','',label)
   b.onclick=()=>render(pick);filter.append(b)
  }
  filter.hidden=!runs.length
  render(pistes&&runs.length>0)
 }
 $('areaToggle').onclick=()=>open('areas',area().region,area().viewingPiste)
 query.oninput=search
 function search(){
  const q=clean(query.value),lifts=opened==='areas'
  if(lifts&&!q){
   const focused=!$('back').hidden
   $('resorts').hidden=focused;$('liftIndex').hidden=!focused
   if(focused)showArea(sector,showPistes)
   return
  }
  const box=lifts?$('liftIndex'):$('results')
  if(lifts){$('resorts').hidden=true;$('liftIndex').hidden=false}
  const items=catalog.filter(i=>(!lifts||i.kind==='lift'||i.kind==='piste')&&q.split(' ').every(s=>i.key.includes(s)))
  const prefix=item=>clean(english(item.name)).startsWith(q)||clean(french(item.name)).startsWith(q)
  if(q)items.sort((a,b)=>Number(prefix(b))-Number(prefix(a)))
  const n=items.length
  box.replaceChildren(node('h3','',q?pair(n+(n===1?' result':' results'),n+(n>1?' résultats':' résultat')):'Around the massif'))
  for(const item of items.slice(0,q?items.length:6))box.append(row(item.name,item.sub,item.icon,item.action))
  if(!items.length)box.append(node('p','note',linesReady?'No matches. Try a place, piste or lift.':'Loading lift names…'))
  scroll.scrollTop=0
 }
 function updateRoutes(){
  put($('toggleAll'),routeInputs.every(r=>r.checked)?'Hide all':'Show all')
  $('routes').classList.toggle('marked',routeInputs.some(r=>r.checked)&&!area()?.active)
 }
 $('toggleAll').onclick=()=>{
  const on=!routeInputs.every(r=>r.checked)
  for(const r of routeInputs)r.checked=on
  changeRoute(null);updateRoutes()
 }
 for(const button of document.querySelectorAll('[data-show]')){
  const id=+button.dataset.show
  routeDetails(button,svg('chevron'))
  button.onclick=add(routeNames[id],'Ski route','route',()=>changeRoute(id),id===11?'ski tour randonnée grands montets sommet summit argentière le tour col de passon':[3,6,7,8].includes(id)?'ski tour randonnée'+(id===3?' mont blanc summit sommet':'') :id===9?'descente brevent couloir de l ensa e n s a':id===10?'descente brevent hotel face autel pente d hotel pent dhotel':'descente')
 }
 for(const el of routeInputs)el.onchange=()=>{changeRoute(null);updateRoutes()}
 for(const b of document.querySelectorAll('[data-detail]'))b.onclick=()=>showDetail(+b.dataset.detail)
 const dedicatedFilms=new Set(['flight'])
 for(const b of document.querySelectorAll('[data-film]')){
  if(b.dataset.film!=='muletsStory')dedicatedFilms.add(b.dataset.film)
  b.onclick=()=>{close();fly(b.dataset.film)}
 }
 // Every route can be travelled in real time, behind a skier or as the skier.
 for(const line of document.querySelectorAll('[data-show]')){
  const row=node('div','actions along'),route=+line.dataset.show
  for(const [view,name,title] of [['follow','Ski 3rd person','Follow the ski tour in real time'],['ski','Ski 1st person','Ski the tour in first person, in real time']]){
   const b=node('button','',name);b.dataset.along=view
   put(b,title,'title');b.onclick=()=>{close();outing(route,view)};row.append(b)
  }
  line.closest('.trail').after(row)
 }
 $('westFace').onclick=()=>showDetail(12)
 $('wholeWest').onclick=()=>showDetail(15)
 // Ground launches have map pins. The sunset flight starts in midair.
 const flights=$('flights')
 flights.append(node('p','','Take the controls or watch a film.'))
 for(const [film,name,mode,destination,icon] of [
  [flightFilm,'Planpraz','Paragliding','Bois du Bouchet','wing'],
  [speedFilm,'Pas de Chèvre','Speed flying','Mer de Glace','speed'],
  [cloudFilm,cloudFilm.title,'Paragliding',null,'wing']
 ]){
  const {kind}=film,time=filmList.find(f=>f[0]===kind)[3]
  const airborne=film===cloudFilm
  if(!airborne)dedicatedFilms.add(kind)
  const title=joinLabels('Fly',name)
  const detail=airborne?pair('Circle with the birds to gain height','Tournez avec les oiseaux pour monter'):
   joinLabels(mode,pair('To '+destination,'Vers '+destination))
  const launch=add(title,detail,'flight',()=>pilot(kind),'fly freeride vol libre '+(airborne?'inversion gloire glory oiseaux':kind==='paraglide'?'brévent chamonix':'grands montets'),icon)
  if(!airborne){
   const pin=row(name,mode,icon,launch,'')
   const prefix=node('span','pinVerb','Fly')
   pin.querySelector('.itemText').prepend(prefix)
   put(pin,joinLabels(title,mode),'aria-label')
   pin.className='launchPin';pin.dataset.launch=kind
   $('launchPins').append(pin)
  }
  const route=node('div','flightRoute'),heading=node('div','flightHeading')
  heading.innerHTML=svg(icon)
  const label=node('strong','',name)
  label.append(node('small','',detail))
  heading.append(label)
  const start=node('button','pilot'),watch=node('button','watch')
  start.innerHTML=svg(icon);start.append(node('span','','Fly'))
  put(start,title,'aria-label')
  start.onclick=launch
  watch.innerHTML=svg('play');watch.append(node('span','','Watch'),node('time','',time))
  put(watch,joinLabels('Watch',joinLabels(name,time)),'aria-label')
  watch.onclick=()=>{close();fly(kind)}
  route.append(heading,start,watch);flights.append(route)
 }
 const overview=node('button','watchMassif')
 overview.innerHTML=svg('play')
 overview.append(node('span','','Watch massif flyover'),node('time','',filmList.find(f=>f[0]==='flight')[3]))
 overview.onclick=()=>{close();fly('flight')}
 flights.append(overview)
 for(const [kind,name,sub,time,chapters] of filmList){
  const watch=add(name,joinLabels(sub,time),'flight',()=>fly(kind),'flight movie flyover vol survol film'+(kind==='paraglide'?' paraglider paragliding parapente brévent':''))
  // Search covers every film. Skip those already listed in Touring or Fly.
  if(dedicatedFilms.has(kind))continue
  const b=row(name,sub,'play',watch,'')
  b.className='item film'
  b.append(node('small','duration',time))
  const bus=busFilms.find(f=>f.kind===kind)
  if(bus&&!busProfile(bus).length)continue
  const profile=node('div','profile');b.append(profile)
  $('films').append(b)
  put(b,pair(chapters+' chapters',chapters+' chapitres'),'title')
  // Height of the camera along the film. Generated at build time from
  // samples of each track, so the index can open before any film streams.
  const path=((bus?busProfile(bus):profiles[kind])??(kind===roadFilm.kind?roadProfile:null)??railProfile(railFilms.find(f=>f.kind===kind))).map((h,i)=>i+','+h).join(' ')
  profile.innerHTML='<svg preserveAspectRatio="none" viewBox="0 0 119 35" aria-hidden="true"><polygon points="0,35 '+path+' 119,35"/><polyline points="'+path+'"/></svg>'
 }
 function move(delta){
  if(group<0)showBase((context+delta+6)%6)
  else showDetail(detailOrder[(detailOrder.indexOf(group)+delta+detailOrder.length)%detailOrder.length])
 }
 $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1)
 $('tour').onclick=()=>group===36||group===37||group===38?outing(11,'follow'):fly(topic,undefined,group===56?389:group===57||group===58?370:group===61?0:undefined)
 function locationView(i,j=-1){
  close()
  context=Math.max(0,i);group=j
  topic=j===62?speedFilm.kind:j>=56&&j<=61?roadFilm.kind:[41,42,50,52].includes(j)?railFilms[0].kind:j===51||j===53?railFilms[1].kind:j===54||j===55?railFilms[2].kind:tourForView(j)||([3,4,6,8,9,10,23].includes(j)||j<0&&i===5?'tram':'flight')
  put($('placeName'),j>=0?place(j):titleCase[context])
  put($('eyebrow'),j>=0?groupTitle(j):subtitles[context])
  const passon=j===36||j===37||j===38
  put($('tour').querySelector('span'),passon?'Ski 3rd person':j===56?'Enter tunnel':j===57||j===58?'Fly to tunnel':({speedfly:pair('Watch speed flying','Voir le speed riding'),blanche:'Fly route',montBlancExpress:'Follow train',montenversTrain:'Follow train',montBlancTram:'Follow tram',flight:'Watch flyover',tram:'Cable car',mulets:'Fly Mulets',tour:'Fly Périades',crochues:'Fly Crochues',belvedere:'Fly Belvédère'})[topic])
  $('tour').querySelector('small').textContent=passon?'':j===56?'2:01':j===57||j===58?'2:20':filmList.find(t=>t[0]===topic)[3]
  for(const b of $('details').querySelectorAll('[data-close]'))b.classList.toggle('on',+b.dataset.close===j)
  updateRoutes()
 }
 function activity(kind){
  put($('placeName'),labels[kind])
 }
 function following(j,route,kind){
  locationView(0,j)
  activity(kind)
  put($('eyebrow'),routeNames[route])
 }
 function player(kind,stages,duration,view){
  close()
  put($('filmName'),view==='ski'?'Ski 1st person':view==='follow'?'Ski 3rd person':filmList.find(f=>f[0]===kind)?.[1]||'Lift flight')
  $('total').textContent='/ '+(duration<3600?Math.floor(duration/60):Math.floor(duration/3600)+':'+String(Math.floor(duration/60)%60).padStart(2,'0'))+':'+String(Math.floor(duration%60)).padStart(2,'0')
  $('ticks').replaceChildren()
  for(const [t] of stages.slice(1)){
   const tick=node('i','')
   tick.style.left=t/duration*100+'%';$('ticks').append(tick)
  }
 }
 return {close,locationView,thumbs,player,updateRoutes,following,activity}
}
const profiles={muletsStory:[31,31,31,31,31,30.5,30.5,30.5,30.5,30.5,30.6,30.6,30.6,30.6,28.7,28.7,28.7,28.7,28.7,28.7,26.7,26.7,26.7,26.7,25.2,25.2,25.2,25.2,23.1,23.1,23.1,23.1,23.1,23,23,23,23,23,23,23,23,23,23,22.3,22.3,22.3,22.3,22.3,19.7,19.7,19.7,19.7,19.7,16.1,16.1,16.1,16.1,16.1,16.1,13.1,13.1,13.1,13.1,13.1,13.1,9.8,9.8,9.8,9.8,9.8,8.8,8.8,8.8,8.8,8.8,6.9,6.9,6.9,6.9,6.9,5.1,5.1,5.1,5.1,5.1,4.1,4.1,4.1,4.1,4.1,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],iceClimb:iceClimbProfile.map(y=>31-27*(y-Math.min(...iceClimbProfile))/(Math.max(...iceClimbProfile)-Math.min(...iceClimbProfile))),nordic:nordicProfile.heights.map(y=>31-(y-1037)*1.28),inversion:cloudProfile,paraglide:flightProfile,speedfly:speedProfile,avalanche:avalancheProfile,rescue:rescueProfile,"flight":[31,31,31,31,31,31,31,31,31,31,31,31,31,31,30,30,30,30,30,30,30,30,29,29,29,29,28,28,28,27,27,26,26,26,26,26,26,26,25,25,24,24,24,23,23,23,23,23,23,23,24,24,24,24,24,24,24,24,24,23,23,23,23,23,22,22,22,21,21,20,20,19,18,17,17,16,15,13,13,13,13,13,14,14,14,14,14,15,15,16,16,17,17,18,18,18,19,18,18,17,15,13,11,9,8,8,7,7,6,6,5,5,5,5,4,4,4,3,3,3],"tour":[3,3,3,4,4,4,4,4,5,5,5,5,6,6,7,8,8,9,10,10,11,11,12,12,13,13,14,15,15,16,16,16,17,17,18,18,19,19,19,20,21,21,21,22,22,21,20,20,19,18,17,16,16,15,14,13,13,13,12,12,11,9,8,7,7,7,7,8,8,9,10,11,11,12,13,14,15,16,17,17,18,19,20,21,21,21,22,22,22,22,23,23,23,23,23,23,23,24,24,24,25,25,25,26,26,27,27,28,28,29,29,29,30,30,30,30,31,31,31,31],"mulets":[31,31,31,30,30,29,29,29,29,29,29,29,28,28,28,27,27,27,27,26,26,26,26,26,25,25,25,25,24,24,24,24,24,24,24,23,23,23,23,23,23,23,23,23,23,23,23,22,21,21,21,20,20,20,20,20,20,20,19,19,18,18,18,17,17,17,16,16,15,15,15,15,15,15,14,14,14,13,13,13,12,12,11,11,11,10,10,10,10,10,10,9,9,9,9,9,8,8,8,8,7,7,6,6,5,5,5,5,5,4,4,4,4,4,4,4,4,4,3,3],"tram":[31,31,31,31,31,31,31,31,31,31,31,30,30,30,30,30,30,30,30,30,29,29,29,29,28,28,27,27,26,26,25,25,25,24,24,23,23,23,22,22,22,22,22,21,21,21,21,20,20,20,20,19,19,19,19,19,19,19,18,18,18,18,18,18,18,18,18,18,18,18,18,18,18,18,18,18,18,18,18,17,17,17,16,16,15,15,14,13,12,11,10,9,8,7,7,6,6,6,6,5,5,5,4,4,4,4,4,4,3,3,3,3,3,3,3,3,3,3,3,3],"crochues":[10,10,10,10,9,9,8,8,7,6,6,6,5,5,4,4,3,3,3,4,5,5,6,7,8,8,9,9,9,9,9,9,9,10,10,10,10,10,10,10,10,10,10,10,9,9,9,9,9,9,10,10,11,12,12,13,13,14,15,15,16,17,18,18,19,19,20,20,21,21,22,22,23,23,23,23,24,24,24,24,24,24,24,24,25,25,25,25,25,25,25,25,25,26,26,26,26,26,27,27,27,28,28,28,28,28,28,28,29,29,29,29,29,29,29,30,30,31,31,31],"belvedere":[10,10,10,11,11,12,12,13,13,13,13,13,13,13,13,13,13,13,13,13,13,13,14,14,14,14,14,13,13,13,13,13,13,13,13,13,13,13,13,12,12,12,12,11,11,10,9,8,8,7,6,6,5,5,4,4,3,3,3,4,5,6,8,9,10,11,13,14,15,16,17,18,19,20,21,21,22,22,23,23,24,24,24,24,24,24,25,25,25,25,25,25,25,26,26,26,26,26,26,26,27,27,27,28,28,28,28,28,28,29,29,29,29,29,29,30,30,30,31,31]}
