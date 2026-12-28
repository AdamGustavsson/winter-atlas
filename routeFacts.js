import profiles from './routeProfiles.json' with {type:'json'}
import {put,pair,french} from './i18n.js'

// Stable profile keys also supply the English URL slugs, even at French startup.
export const routeNames=Object.keys(profiles)
const guides='https://guides-mont-blanc.com/descente-de-la-vallee-blanche-a-chamonix/'
const ski=id=>'https://skitour.fr/topos/'+id
const ice='Aiguille du Midi → Mer de Glace'
const west='Aiguille du Midi → Plan de l’Aiguille'
const north='Floria → Le Buet'
const facts={
 'Col du Passon':['Grands Montets → Le Tour','2.3 E2',ski(6),
  'From the Grands Montets summit, the line drops to the Argentière glacier. The skiers climb the steep bank on foot, put on skins at the first shelf and carry their skis again in the narrow couloir. Beyond the 3,028 m col, the descent swings west towards Le Tour.',
  'Du sommet des Grands Montets, le tracé descend sur le glacier d’Argentière. Les skieurs remontent la pente raide à pied, mettent les peaux au premier replat puis portent à nouveau les skis dans le couloir étroit. Au-delà du col à 3 028 m, la descente s’oriente vers l’ouest en direction du Tour.'],
 'ENSA Couloir':['Le Brévent → Chamonix',pair('Expert','Expert'),'https://www.outdooractive.com/fr/route/ski-hors-piste/france/chamonix-couloir-ensa/1406023/',
  'The approach from the Brévent cable car ends at a rocky notch. Closely spaced dots mark the rappel. The couloir opens onto a broad slope above Chamonix. The illustration ends before the valley return.',
  'Depuis le téléphérique du Brévent, l’approche rejoint une brèche rocheuse. Les points serrés indiquent le rappel. Le couloir débouche sur une large pente au-dessus de Chamonix. Le tracé s’arrête avant le retour en vallée.'],
 'Pente de l’Hôtel':['Le Brévent → Blanchots',pair('Expert','Expert'),'https://www.chamex.com/blog/locals-guide-to-chamonix-freeride/',
  'Also known as Hotel Face or the Autel face, this former freeride competition slope is broken by rock bands. The illustrated approach stays on skis for 1.3 km before the climb on foot.',
  'Aussi appelée face de l’Autel, cette ancienne pente de compétition de freeride est coupée de barres rocheuses. Le tracé illustre une traversée de 1,3 km à skis avant la montée à pied.'],
 'Vallée Blanche classique':[ice,pair('Moderate slopes','Pentes modérées'),guides,
  'The broad sweep around the Géant icefall makes this the longest of the three lines to the Mer de Glace. Even the gentler slopes cross crevassed ice.',
  'Le grand détour autour des séracs du Géant en fait la plus longue des trois descentes vers la Mer de Glace. Même les pentes douces traversent un glacier crevassé.'],
 'Moyen Envers du Plan':[ice,pair('Technical','Technique'),guides,
  'The profile ends at the same elevation as the classic, but the drop is packed into a shorter line. Short, steep pitches hang above crevasses.',
  'Le dénivelé est le même que sur la classique, mais la descente est plus courte. De courts murs raides surplombent des crevasses.'],
 'Grand Envers du Plan → Chamonix':['Aiguille du Midi → Chamonix',pair('Expert','Expert'),guides,
  'Several pitches sustain 35–40° before the line rejoins the Moyen Envers. The final rise is the bootpack to Les Mottets. With enough snow, the forest track leads back to Chamonix via Les Planards.',
  'Plusieurs pentes soutenues de 35 à 40° se succèdent avant la jonction avec le Moyen Envers. La dernière remontée se fait à pied jusqu’aux Mottets. Si l’enneigement le permet, le chemin forestier ramène à Chamonix par les Planards.'],
 'Couloir des Cosmiques':[west,'5.1 E2',ski(3029),
  'The couloir narrows below a saddle at about 3,590 m. Its upper pitch reaches 45°. The small rise at the end of the profile is the traverse back to Plan.',
  'Le couloir se resserre sous un col à près de 3 590 m. La pente atteint 45° en haut. La petite remontée en fin de profil correspond à la traversée de retour au Plan.'],
 'Glacier Rond':[west,'5.1',ski(3029),
  'The broad upper glacier gives way to a narrow exit couloir. The two west-face lines meet again above the Bossons traverse, which can be impassable.',
  'Le large glacier supérieur laisse place à un étroit couloir de sortie. Les deux tracés de la face ouest se rejoignent avant la traversée des Bossons, parfois impraticable.'],
 'Tour des Périades':[ice,'3.2 E2',ski(716),
  'The second peak on the profile is the Brèche Puiseux crossing at 3,432 m. A steep climb on foot and a rappel separate the Périades and Mont Mallet glaciers.',
  'Le second pic du profil correspond à la brèche Puiseux, à 3 432 m. Une montée raide à pied et un rappel séparent les glaciers des Périades et du Mont Mallet.'],
 'Grands Mulets':['Plan de l’Aiguille → Mont Blanc','PD+','https://www.chamonix-guides.com/fr/activites/details/ski-de-randonnee-mont-blanc',
  'The refuge stands on rock at 3,051 m, with about 1,750 vertical metres still above it. The historic Plateaux line is exposed to falling séracs. The final ridge is on foot.',
  'Le refuge est perché sur un éperon rocheux à 3 051 m, encore à près de 1 750 m sous le sommet. La voie historique des Plateaux est exposée aux chutes de séracs. L’arête finale se parcourt à pied.'],
 'Crochues – Bérard':[north,'2.2 E1',ski(7),
  'Two passes shape the skyline. The Col des Crochues at 2,704 m comes first. The second climb reaches the lower Col de Bérard at 2,460 m before the long descent to Le Buet.',
  'Deux cols se lisent sur le profil. Le col des Crochues, à 2 704 m, précède celui de Bérard. La seconde montée culmine à 2 460 m avant la longue descente vers Le Buet.'],
 'Col du Belvédère':[north,'4.1 E3',ski(1224),
  'The hollow before the main climb is near Lac Blanc. Across the 2,780 m pass the terrain drops abruptly onto the Bérard glacier. The atlas shows a rappel here.',
  'Le creux avant la montée principale est proche du lac Blanc. De l’autre côté du col à 2 780 m, la pente plonge vers le glacier de Bérard. L’atlas y représente un rappel.']
}
const km=m=>pair((m/1000).toFixed(1)+' km',(m/1000).toFixed(1).replace('.',',')+' km')
const metres=m=>m.toLocaleString('en-US')+' m'
const high=pair('High point','Point haut'),gain=pair('Ascent','Montée'),loss=pair('Descent','Descente')
export function routeDetails(button,chevron){
 const id=button.dataset.show,name=routeNames[id]
 const [ends,grade,url,en,fr]=facts[name]
 const {metres:distance,up,down,peak,heights}=profiles[name]
 const create=(parent,tag,label)=>{
  const el=document.createElement(tag)
  if(label)put(el,label)
  parent.append(el)
  return el
 }
 const box=document.createElement('details')
 box.className='routeFacts'
 box.style.setProperty('--route-color',button.firstElementChild.style.getPropertyValue('--c'))
 const summary=create(box,'summary')
 const isClimb=grade==='PD+',rated=typeof grade==='string'
 const rating=!rated?grade:isClimb?pair('Climb PD+','Montée PD+'):('Ski '+grade)
 create(summary,'strong',pair('Profile','Profil'))
 create(summary,'span',km(distance))
 create(summary,'span',rating)
 create(summary,'i').innerHTML=chevron
 put(summary,pair('Elevation profile · '+name,'Profil altimétrique · '+french(name)),'title')
 const stats=create(box,'dl')
 for(const [label,n] of [[gain,up],[loss,down],[high,peak]]){
  const cell=create(stats,'div')
  create(cell,'dt',label);create(cell,'dd',metres(n))
 }
 // 101 equal-distance samples. Scrubbing only updates this local graphic.
 const graph=create(box,'div');graph.className='elevation'
 const min=Math.min(...heights),max=Math.max(...heights)
 const y=i=>6+55*(max-heights[i])/(max-min)
 const xy=heights.map((_,i)=>i*3+','+y(i).toFixed(1)).join(' ')
 graph.innerHTML='<svg viewBox="0 0 300 67" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="tint'+id+'" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity=".035"/></linearGradient></defs><polygon points="0,67 '+xy+' 300,67" fill="url(#tint'+id+')"/><polyline points="'+xy+'" stroke="currentColor" fill="none" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg>'
 const marker=create(graph,'i')
 const slider=create(graph,'input')
 slider.type='range';slider.min=0;slider.max=100;slider.step=1
 put(slider,pair('Elevation along '+name,'Altitude sur le parcours · '+french(name)),'aria-label')
 const readout=create(box,'div');readout.className='distanceReadout'
 const position=create(readout,'span'),value=create(readout,'strong')
 function update(i){
  marker.style.left=i+'%';marker.style.top=(y(i)/67*100)+'%'
  const d=km(distance*i/100),h=metres(heights[i])
  put(position,pair(d.en+' from start',d.fr+' du départ'));put(value,h)
  put(slider,pair(d.en+' · '+h,d.fr+' · '+h.replace(',',' ')),'aria-valuetext')
 }
 slider.value=heights.indexOf(max);update(+slider.value)
 slider.oninput=()=>update(+slider.value)
 create(box,'b',ends)
 create(box,'p',pair(en,fr))
 const note=create(box,'small')
 create(note,'span',pair('Approximate model profile. ','Profil approximatif du modèle. '))
 if(ends===ice)create(note,'span',pair('Ends on the ice, no exit shown. ','Fin sur le glacier, sans sortie indiquée. '))
 if(rated)create(note,'span',isClimb?pair('PD+ grades the alpine ascent. ','PD+ cote la montée en alpinisme. '):pair('Higher ski grades mean harder skiing. E indicates fall exposure. ','La difficulté à ski augmente avec le chiffre. E indique l’exposition en cas de chute. '))
 const sourceLabel=url.includes('chamonix-guides.com/')?pair('Approach from Plan de l’Aiguille ↗','Accès depuis le Plan de l’Aiguille ↗'):url.startsWith(ski(''))?'Skitour ↗':url.startsWith('https://www.outdooractive.com/')?'Outdooractive ↗':pair('Local guides ↗','Guides locaux ↗')
 const source=create(note,'a',sourceLabel)
 source.href=url;source.target='_blank';source.rel='noopener'
 button.closest('.trail').after(box)
}
