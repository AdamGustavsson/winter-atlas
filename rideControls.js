import {pair,put} from './i18n.js'

export const rideSlug='pas-de-chevre-freeride'
export const glideSlug='flight-over-chamonix-freeride'

export function rideControls(pause,retry){
 const el=id=>document.getElementById(id)
 const deck=el('steer'),play=el('ridePause'),status=el('rideStatus')
 const arrow=el('course').querySelector('svg')
 const describe=(node,label)=>{
  put(node,label,'aria-label')
  put(node,label,'title')
 }
 describe(el('rideRetry'),pair('Retry from here (R)','Recommencer ce passage (R)'))
 put(el('course'),pair('Direction of the filmed line','Direction du parcours filmé'),'title')
 play.onclick=pause
 el('rideRetry').onclick=retry
 const vario=el('vario')
 put(vario,pair('Vertical speed','Vitesse verticale'),'title')
 let last='',reading=''
 function show(manual){
  const wing=manual?.wing
  const jump=deck.querySelector('[data-drive=jump]')
  jump.hidden=!manual||!!wing&&!manual.nordic
  put(jump,manual?.nordic?pair('Stride','Pas'):pair('Jump','Saut'))
  describe(jump,manual?.nordic?pair('Change stride (J)','Changer de pas (J)'):pair('Hold and release to jump (J) · Hold Push for a grab','Maintenir et relâcher pour sauter (J) · Maintenir Pousser pour un grab'))
  el('rideInfo').hidden=!manual
  const forward=wing&&!manual.nordic?pair('↑ Dive','↑ Plonger'):pair('↑ Push','↑ Pousser')
  const brake=wing&&!manual.nordic?pair('↓ Flare','↓ Arrondir'):pair('↓ Brake','↓ Freiner')
  for(const [key,text] of [['push',forward],['brake',brake]]){
   const pad=deck.querySelector('[data-drive='+key+']')
   put(pad,text);put(pad,text,'aria-label')
  }
 }
 function update(r,playing){
  arrow.style.transform='rotate('+r.direction+'rad)'
  const shown=!r.rider&&playing&&!r.ended&&r.gap>.05
  const value=shown?Math.round(r.vario*10)/10:0
  const text=shown?(value>0?'+':'')+value.toFixed(1)+' m/s':''
  if(reading!==text){
   reading=text
   vario.hidden=!shown
   put(vario,pair(text,text.replace('.',',')))
   vario.classList.toggle('climbing',value>0)
  }
  deck.hidden=!!r.touchdown
  el('course').hidden=!!r.touchdown
  const air=r.rider?.air,hit=r.rider?.crash
  const ski=hit?(!hit.hard?'glance':hit.time<hit.rise?'fall':'recover'):air?.onRail?'rail':air?.airborne?(air.kick?'grab':'air'):
   r.rider?.pop>0&&r.rider?.load>0?'extend':r.rider?.load>.97?'ready':'ski'
  const label=r.ended||(!playing?'pause':r.nordic?r.status:r.touchdown?'landing':r.stopped?'stopped':r.rider?ski:r.gap<.01?'ski':Math.ceil(r.gap))
  if(label===last)return
  last=label
  const message=r.nordic&&playing&&!r.ended?r.status:{
   bouchet:'Bois du Bouchet',landing:pair('Landing','Atterrissage'),
   stopped:pair('Stopped','À l’arrêt'),landed:pair('Landed','Au sol'),
   finish:'Mer de Glace',blocked:pair('Obstacle','Obstacle'),edge:pair('Map edge','Limite'),
   grab:pair('Kick grab','Grab tendu'),ready:pair('Release to jump','Relâcher pour sauter'),
   extend:pair('Takeoff','Impulsion'),glance:pair('Glancing hit','Contact léger'),
   fall:pair('Fall','Chute'),recover:pair('Getting up','Redressement'),
   rail:pair('Sliding','Glisse'),air:pair('In the air','En l’air'),
   pause:pair('Paused','En pause'),ski:pair('On skis','Sur neige')
  }[label]??pair(label+' m up',label+' m de haut')
  put(status,message)
  put(status,typeof label==='number'?pair('Height above ground','Hauteur au-dessus du sol'):message,'title')
  const action=r.ended?pair('Try again','Réessayer'):playing?pair('Pause ride','Pause'):pair('Resume ride','Reprendre')
  describe(play,action)
  play.textContent=playing?'Ⅱ':'▶'
  play.classList.toggle('ready',!playing)
 }
 return {show,update}
}
