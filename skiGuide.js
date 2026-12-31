import {pair,put} from './i18n.js'

const el=id=>document.getElementById(id)
const devices=[pair('Keyboard','Clavier'),pair('Touch','Tactile'),pair('Gamepad','Manette')]
const moves=[
 [pair('Turn','Tourner'), 'A D', '← →', pair('Left stick / D-pad','Stick gauche / croix')],
 [pair('Push off','Pousser'), 'W', pair('↑ Push','↑ Pousser'),pair('Right trigger','Gâchette droite')],
 [pair('Brake','Freiner'), 'S', pair('↓ Brake','↓ Freiner'),pair('Left trigger','Gâchette gauche'),
  pair('After a fall, hold Brake to shorten the slide and stay planted as you get up.','Après une chute, freinez pour raccourcir la glissade et rester en place en vous relevant.')],
 [pair('Jump','Sauter'),'J',pair('Jump','Saut'),pair('Lower button · A / ×','Bouton du bas · A / ×'),
  pair('Hold for half a second, then release. Tap for a small hop.','Maintenez une demi-seconde, puis relâchez. Un appui bref donne un petit saut.')],
 [pair('Kick grab','Grab tendu'),'J + W',pair('Slide up','Glissez vers le haut'),pair('Jump + push','Saut + poussée'),
  [pair('Hold W as you release J. Let go of W to release the ski early.','Gardez W enfoncé en relâchant J. Relâchez W pour lâcher le ski plus tôt.'),
   pair('Slide up from Jump and lift your thumb. Or hold Push as you release Jump.','Glissez depuis Saut et levez le pouce. Ou maintenez Pousser au décollage.'),
   pair('Hold the right trigger as you release the jump button. Release it to let go early.','Maintenez la gâchette droite en relâchant le saut. Relâchez-la pour lâcher le ski plus tôt.')]],
 [pair('Spin','Rotation'),pair('J + turn','J + virage'),pair('Jump + turn','Saut + virage'),pair('Jump + stick','Saut + stick'),
  pair('Turn as you release a full jump. Steer with the spin to speed up or against it to slow down. If you overrotate, keep steering back as the skis touch.',
   'Tournez au décollage d’un grand saut. Accompagnez la rotation pour accélérer. Si vous tournez trop, gardez le contre-braquage pendant la réception.')],
 [pair('Snow','Neige'),'P',pair('Snowflake','Flocon'),pair('Snowflake','Flocon'),
  pair('Choose snow beside Sound. Deep snow buries the grooming, slows your skis and widens turns.','Choisissez la neige à côté du son. La poudreuse recouvre le damage, ralentit les skis et élargit les virages.')],
 [pair('Retry','Recommencer'),'R', '↻',pair('Top button · Y / △','Bouton du haut · Y / △')],
 [pair('Pause','Pause'),pair('Space','Espace'),'Ⅱ',pair('Start / Menu','Start / Menu')],
 [pair('Camera','Caméra'),'V',pair('View buttons','Boutons de vue'),pair('Left button · X / □','Bouton gauche · X / □')],
 [pair('Back to route','Retour au parcours'),'Esc',pair('Back to route','Retour au parcours'),pair('Right button · B / ○','Bouton droit · B / ○')]
]
const nordicMoves=[
 [pair('Change lane','Changer de trace'),'A D','← →',moves[0][3]],
 [pair('Drive the stride','Accélérer'),'W',moves[1][2],moves[1][3]],
 moves[2].slice(0,4),
 [pair('Change stride','Changer de pas'),'J',pair('Stride','Pas'),moves[3][3],
  pair('Cycle through classic, skating and double poling. Release Push to glide.','Alternez pas alternatif, patinage et poussée simultanée. Relâchez pour glisser.')],
 ...moves.slice(7)
]
export function skiGuide(onOpen){
 let nordic=false,mountain=false,competition=false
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
  const rows=nordic?nordicMoves:moves.slice()
  if(mountain)rows.splice(6,0,
   [pair('Natural drops','Ruptures de pente'),...Array(3).fill(pair('Glide','Glisser')),
    pair('At speed, your skis can leave the snow as the slope drops away. Brake before the lip to slow down. A natural drop earns no air points.',
     'À grande vitesse, les skis peuvent décoller sur une rupture de pente. Freinez avant la cassure pour ralentir. Un décollage passif ne rapporte aucun point de saut.')],
   [pair('Layout backflip','Salto arrière tendu'),pair('Hold J · 1 s','Maintenir J · 1 s'),pair('Hold Jump · 1 s','Maintenir Saut · 1 s'),pair('Hold A / × · 1 s','Maintenir A / × · 1 s'),
   pair('Hold until the layout cue. Release straight off a big drop, without Push or a turn. On short jumps the skier stays upright.',
    'Attendez le signal du salto. Relâchez sur une grosse barre, sans pousser ni tourner. Sur un petit saut, le skieur reste debout.')],
   ['720°',pair('Hold J · 1 s + turn','Maintenir J · 1 s + virage'),pair('Jump · 1 s + turn','Saut · 1 s + virage'),pair('A / × · 1 s + stick','A / × · 1 s + stick'),
    pair('On a big drop, hold Jump for a second, then tap a turn as you release. Centre the steering in the air. A shorter charge or holding Push requests a 360.',
     'Sur une grosse barre, maintenez Saut une seconde et tournez brièvement en relâchant. Revenez au centre en l’air. Une charge plus courte ou une poussée demande un 360.')])
  if(competition)rows.unshift([pair('Aiguilles Open','Aiguilles Open'),pair('100 points','100 points'),pair('100 points','100 points'),pair('100 points','100 points'),
   pair('Finish between the pads. Line, control, turns, flow and air each earn 20 points. Only your best clean air in each of two sections counts. Pause to check the next lip at your current heading.',
    'Passez entre les protections. Ligne, contrôle, virages, fluidité et sauts valent 20 points chacun. Seul le meilleur saut bien réceptionné de chacune des deux sections compte. En pause, vérifiez le prochain saut sur votre trajectoire.')])
  for(const [name,...labels] of rows){
   const row=document.createElement('div')
   const keys=labels[index],text=labels[3]
   row.append(put(document.createElement('dt'),name),put(document.createElement('dd'),keys))
   if(text)row.append(put(document.createElement('dd'),Array.isArray(text)?text[index]:text))
   list.append(row)
  }
  put(el('skiPractice'),nordic&&index!==2?pair('Follow the groomed trail. You can steer across the track.','Suivez la piste damée et changez de trace à votre rythme.'):index===2?
   pair('Back / View opens this guide. Use the D-pad to scroll or change tabs. Press the lower button to close.',
    'Back / View ouvre ce guide. Utilisez la croix pour défiler ou changer d’onglet. Appuyez en bas pour fermer.'):index===0?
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
  dialog.scrollTop=0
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
  pad:pair('View / Back for controls','View / Back pour les commandes'),
  grab:[pair('Hold W to grab · Turn to spin','Maintenez W pour le grab · Tournez pour pivoter'),pair('Slide up for a grab · Turn to spin','Glissez vers le haut pour un grab'),pair('Right trigger to grab · Stick to spin','Gâchette droite pour le grab · Stick pour tourner')],
  launchLayout:pair('Release for a backflip','Relâchez pour un salto'),
  launchDouble:pair('Straight for backflip · Turn for 720','Droit pour le salto · Virez pour un 720'),
  soonLayout:pair('Backflip ahead · Hold Jump','Salto en vue · Maintenez Saut'),
  soonGrab:pair('Grab ahead · Hold Jump','Grab en vue · Maintenez Saut'),
  launchGrab:[pair('Hold W and release J for a grab','Maintenez W et relâchez J pour un grab'),
   pair('Slide up and release for a grab','Glissez vers le haut et lâchez pour un grab'),
   pair('Hold RT / R2 and release Jump for a grab','Maintenez RT / R2 et relâchez Saut pour un grab')],
  launchStraight:pair('Straight air only','Saut droit uniquement'),
  hold:pair('Keep holding · Check the landing','Maintenez · Vérifiez la réception'),
  layout:pair('Layout ready · Release on a big drop','Salto prêt · Relâchez sur une grosse barre'),
  landedGrab:pair('Ski caught · Let go of Push to release','Ski saisi · Relâchez la poussée pour lâcher'),
  armed:pair('Grab ready · Release to jump','Grab prêt · Relâchez pour sauter'),
  caught:pair('Caught an edge · Slow the spin sooner','Carre accrochée · Ralentissez plus tôt'),
  saved:pair('Recovered · Skis back in line','Rattrapé · Skis réalignés'),
  over:pair('Over-rotated · Steer against the spin','Rotation excessive · Contre-braquez'),
  short:pair('Short of the turn · Steer with the spin','Rotation incomplète · Prolongez le virage'),
  spin:pair('Steer against the spin to slow it','Tournez en sens inverse pour ralentir'),
  slow:pair('Build speed before jumping','Prenez de la vitesse avant de sauter'),
  blocked:pair('No clear landing · Try another line','Réception impossible · Changez de ligne'),
  retry:[pair('R to retry · ? for controls','R pour réessayer · ? pour les commandes'),pair('Tap ↻ to try again','Touchez ↻ pour réessayer'),pair('Y / △ to retry · View for controls','Y / △ pour réessayer · View pour les commandes')],
  fall:[pair('Getting up automatically · R to retry','Reprise automatique · R pour réessayer'),pair('Getting up automatically · ↻ to retry','Reprise automatique · ↻ pour réessayer'),pair('Getting up automatically · Y / △ to retry','Reprise automatique · Y / △ pour réessayer')],
  push:[pair('Hold W to push off','Maintenez W pour repartir'),pair('Hold Push to start','Maintenez Pousser pour repartir'),pair('Right trigger to push off','Gâchette droite pour repartir')]
 }
 function update(run,keys,playing,lip){
  const r=run.rider
  if(!r)return
  const level=Math.round(100*r.load)
  if(level!==charge){charge=level;jump.style.setProperty('--charge',level+'%')}
  if(!playing&&lip!==undefined&&r.speed>=4){
   const distance=lip?Math.round(lip.travel):0
   const id='pause-'+lip?.type+distance+lip?.spin+lip?.double
   if(indicator===id)return
   indicator=id;tip.hidden=false
   const move=lip?.double?pair('Backflip or 720','Salto ou 720'):lip?.type==='layout'?pair('Backflip','Salto'):lip?.type==='grab'?
    (lip.spin?pair('Grab or spin','Grab ou rotation'):pair('Grab','Grab')):hints.launchStraight
   put(tip,lip?pair('In ~'+distance+' m · '+move.en,'Dans ~'+distance+' m · '+move.fr):
    pair('No clear takeoff ahead','Pas de décollage dégagé'))
   return
  }
  const cue=!playing?'':r.crash?.caught&&r.crash.time<r.crash.rise?'caught':
   r.crash?.hard?'fall':r.crash?'':r.air?.airborne?(['360','720'].includes(r.air.trick)?'spin':keys.push&&Math.abs(r.air.kick)>.69?'landedGrab':''):
   r.air?.saved?'saved':r.air?.after>=0&&Math.abs(r.air.error)>.42?(r.air.error>0?'over':'short'):
   r.jumpBlocked?'blocked':keys.jump&&r.speed<4?'slow':
   lip!==undefined&&keys.jump&&!keys.left&&!keys.right&&!keys.push?
    (!lip?'hold':lip.type==='approach'?(lip.upcoming==='layout'?'soonLayout':'soonGrab'):
     lip.type==='layout'&&r.layoutReady?(lip.double?'launchDouble':'launchLayout'):lip.type==='straight'?'launchStraight':'launchGrab'):
   keys.jump&&r.layoutReady?'layout':keys.jump&&r.load>0?(keys.push?'armed':'grab'):run.stopped?'retry':
   run.elapsed>8?'':r.speed<1?'push':r.air?'':device===2&&run.elapsed<3?'pad':'start'
  const id=cue+device
  if(id===indicator)return
  indicator=id;tip.hidden=!cue
  if(cue)put(tip,Array.isArray(hints[cue])?hints[cue][device]:hints[cue])
 }
 return {
  update,
  input(i){device=i;steer.classList.toggle('keyed',!i)},
  visible(available,manual,classic=false,big=false,event=false){
   nordic=classic;mountain=big;competition=event
   if(nordic){charge=-1;jump.style.removeProperty('--charge')}
   open.hidden=!available
   steer.classList.toggle('keyed',!device&&!!manual&&(!manual.wing||manual.nordic))
   if(!manual||manual.wing){tip.hidden=true;indicator=null}
  },
  dismiss(){restore=null;dialog.close()},
  command(action){
   if(action==='help'&&!dialog.open){show();return true}
   if(!dialog.open)return false
   if(['help','back','pause','accept'].includes(action))dialog.close()
   else if(action==='next'||action==='prev'){
    const i=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')
    select((i+(action==='next'?1:2))%3)
    dialog.scrollTop=0
   }else if(action==='up'||action==='down'){
    dialog.scrollBy(0,dialog.clientHeight*(action==='up'?-.65:.65))
   }
   return true
  },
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
