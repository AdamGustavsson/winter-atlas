import {pair,put} from './i18n.js'

const el=id=>document.getElementById(id)
const devices=[pair('Keyboard','Clavier'),pair('Touch','Tactile'),pair('Gamepad','Manette')]
const moves=[
 [pair('Turn','Tourner'), 'A D', '← →', pair('Left stick / D-pad','Stick gauche / croix')],
 [pair('Push off','Pousser'), 'W', pair('↑ Push','↑ Pousser'),pair('Right trigger','Gâchette droite')],
 [pair('Brake','Freiner'), 'S', pair('↓ Brake','↓ Freiner'),pair('Left trigger','Gâchette gauche')],
 [pair('Jump','Sauter'),'J',pair('Jump','Saut'),pair('Lower face button','Bouton du bas'),
  pair('Hold for half a second, then release. Tap for a small hop.','Maintenez une demi-seconde, puis relâchez. Un appui bref donne un petit saut.')],
 [pair('Kick grab','Grab tendu'),'J + W',pair('Slide up','Glissez vers le haut'),pair('Jump + push','Saut + poussée'),
  [pair('Hold W as you release J. Let go of W to release the ski early.','Gardez W enfoncé en relâchant J. Relâchez W pour lâcher le ski plus tôt.'),
   pair('Slide up from Jump and lift your thumb. Or hold Push as you release Jump.','Glissez depuis Saut et levez le pouce. Ou maintenez Pousser au décollage.'),
   pair('Hold the right trigger as you release the jump button. Release it to let go early.','Maintenez la gâchette droite en relâchant le saut. Relâchez-la pour lâcher le ski plus tôt.')]],
 [pair('Spin','Rotation'),pair('J + turn','J + virage'),pair('Jump + turn','Saut + virage'),pair('Jump + stick','Saut + stick'),
  pair('Turn as you release a full jump. In the air, steer with the spin to speed up or against it to slow down. Line up the skis for landing.',
   'Tournez au décollage d’un grand saut. En l’air, tournez à l’inverse pour ralentir et aligner les skis.')],
 [pair('Retry','Recommencer'),'R', '↻','↻'],
 [pair('Pause','Pause'),pair('Space','Espace'),'Ⅱ','Ⅱ'],
 [pair('Camera','Caméra'),'V',pair('View buttons','Boutons de vue'),pair('View buttons','Boutons de vue')],
 [pair('Back to route','Retour au parcours'),'Esc',pair('Back to route','Retour au parcours'),pair('Back to route','Retour au parcours')]
]
export function skiGuide(onOpen){
 const open=el('skiKeys'),dialog=el('skiGuide'),done=el('skiGuideDone'),devicesBar=el('skiDevices')
 const steer=el('steer'),tip=el('skiTip'),jump=steer.querySelector('[data-drive=jump]')
 let device=matchMedia('(pointer:coarse)').matches?1:0,indicator=null,restore=null,charge=-1
 put(open.lastElementChild,pair('Controls','Commandes'))
 put(open,pair('Ski controls','Commandes de ski'),'aria-label')
 put(open,pair('Ski controls (?)','Commandes de ski (?)'),'title')
 put(el('skiGuideTitle'),pair('Ski controls','Commandes de ski'))
 put(dialog.querySelector('button'),pair('Close','Fermer'),'aria-label')
 put(devicesBar,pair('Input device','Mode de commande'),'aria-label')
 const buttons=devices.map((name,i)=>{
  const button=put(document.createElement('button'),name)
  button.onclick=()=>select(i)
  devicesBar.append(button)
  return button
 })
 const keyMap={left:'A',right:'D',push:'W',brake:'S',jump:'J'}
 for(const pad of steer.querySelectorAll('button'))pad.dataset.key=keyMap[pad.dataset.drive]
 function select(index){
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  const list=el('skiMoves')
  list.replaceChildren()
  for(const [name,...labels] of moves){
   const row=document.createElement('div')
   const keys=labels[index],text=labels[3]
   row.append(put(document.createElement('dt'),name),put(document.createElement('dd'),keys))
   if(text)row.append(put(document.createElement('dd'),Array.isArray(text)?text[index]:text))
   list.append(row)
  }
  put(el('skiPractice'),index===0?
   pair('Arrow keys work too. Press ? to return here. Tricks need speed, airtime and a clear landing. On glaciers, jump straight.',
    'Les flèches fonctionnent aussi. Appuyez sur ? pour revenir ici. Les figures exigent vitesse, temps de vol et réception dégagée. Sur glacier, sautez droit.'):
   pair('Tricks need speed, airtime and a clear landing. On glacier routes stick to straight jumps.',
    'Prenez de la vitesse et visez une zone dégagée. Sur glacier, sautez droit.'))
 }
 function show(){
  if(open.hidden||dialog.open)return
  const {resume,label}=onOpen()
  restore=resume
  put(done,label)
  select(device)
  dialog.showModal()
 }
 open.onclick=show
 dialog.onclose=()=>{const fn=restore;restore=null;fn?.()}
 dialog.onclick=e=>{
  if(e.target!==dialog)return
  const b=dialog.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
 }
 const hints={
  start:[pair('Hold J, then release to jump','Maintenez J puis relâchez pour sauter'),pair('Hold Jump, then release','Maintenez Saut puis relâchez'),pair('Hold the lower button, then release','Maintenez le bouton du bas puis relâchez')],
  grab:[pair('Hold W to grab · Turn to spin','Maintenez W pour le grab · Tournez pour pivoter'),pair('Slide up for a grab · Turn to spin','Glissez vers le haut pour un grab'),pair('Right trigger to grab · Stick to spin','Gâchette droite pour le grab · Stick pour tourner')],
  armed:pair('Grab ready · Release to jump','Grab prêt · Relâchez pour sauter'),
  spin:pair('Steer against the spin to slow it','Tournez en sens inverse pour ralentir'),
  slow:pair('Build speed before jumping','Prenez de la vitesse avant de sauter'),
  blocked:pair('No clear landing · Try another line','Réception impossible · Changez de ligne'),
  retry:[pair('R to retry · ? for controls','R pour réessayer · ? pour les commandes'),pair('Tap ↻ to try again','Touchez ↻ pour réessayer'),pair('Use ↻ to try again','Utilisez ↻ pour réessayer')],
  fall:[pair('Getting up automatically · R to retry','Reprise automatique · R pour réessayer'),pair('Getting up automatically · ↻ to retry','Reprise automatique · ↻ pour réessayer'),pair('Getting up automatically · ↻ to retry','Reprise automatique · ↻ pour réessayer')],
  push:[pair('Hold W to push off','Maintenez W pour repartir'),pair('Hold Push to start','Maintenez Pousser pour repartir'),pair('Right trigger to push off','Gâchette droite pour repartir')]
 }
 function update(run,keys,playing){
  const r=run.rider
  if(!r)return
  const level=Math.round(100*r.load)
  if(level!==charge){charge=level;jump.style.setProperty('--charge',level+'%')}
  const cue=!playing?'':r.crash?.hard?'fall':r.crash?'':r.air?.airborne?(r.air.trick==='360'?'spin':''):
   r.jumpBlocked?'blocked':keys.jump&&r.speed<4?'slow':
   keys.jump&&r.load>0?(keys.push?'armed':'grab'):run.stopped?'retry':
   run.elapsed>8?'':r.speed<1?'push':r.air?'':'start'
  const id=cue+device
  if(id===indicator)return
  indicator=id;tip.hidden=!cue
  if(cue)put(tip,Array.isArray(hints[cue])?hints[cue][device]:hints[cue])
 }
 return {
  update,
  input(i){device=i;steer.classList.toggle('keyed',!i)},
  visible(available,manual){
   open.hidden=!available
   steer.classList.toggle('keyed',!device&&!!manual&&!manual.wing)
   if(!manual||manual.wing){tip.hidden=true;indicator=null}
  },
  dismiss(){restore=null;dialog.close()},
  shortcut(e){
   if(e.key==='?'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!open.hidden&&!open.closest('[hidden]')){
    e.preventDefault()
    if(!e.repeat)dialog.open?dialog.close():show()
    return true
   }
   return dialog.open
  }
 }
}
