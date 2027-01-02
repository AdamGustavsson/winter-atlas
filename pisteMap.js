// Display names for the surveyed ways. Keep IDs, width profiles and all
// junctions intact so the overlay and ski cameras use the same geometry.
// Grands Montets, winter 2026–27 (including the Lognan beginner inset)
// https://files.skimap.org/zvrk8jqsm9u5e1gbe8iij3pfwkj8.pdf
const labels={
 montets:{
  'Bochard Haut':'Bochard','Bochard Bas':'Bochard',
  'Pylônes Haut':'Pylônes','Pylônes Bas':'Pylônes',
  'La Pierre à Ric':'Pierre à Ric','Variante Hotel':'Variante de l’Hôtel',
  'Tabe':'Tabé','Petit Marmotton':'Le Pré'
 },
 // https://files.skimap.org/a9dzu9xlwfermaqzqplzdqh2cxz8.pdf
 balme:{
  'Belle Place Haut':'Belle Place','Belle Place Bas':'Belle Place',
  'Solonges Haut':'Solonges','Solonges Bas':'Solonges','Col':'Le Col',
  'Alpages':'Les Alpages','Caisets':'Les Caisets','Ecuries':'Écuries',
  'Esserts Haut':'Les Esserts','La Louve':'Les Esserts','Béchat Esserts':'Marmottes','Stade Balme':'Stade',
  'Vormaine 3':'','Liaison':''
 },
 // https://files.skimap.org/qwccoho6hw9fi3qbfs63t2nb6ufs.pdf
 brevent:{
  'Remuaz Haut':'Remuaz','Remuaz Bas':'Remuaz','Col Cornu':'Cornu',
  'Combe Vioz':'Vioz','Retour Brévent Bleue':'Retour Brévent',
  'Retour Planpraz Verte':'Retour Planpraz','Evettes':'Évettes','Pylones':'Pylônes',
  'Grand Balcon Sud':'','Liaison':''
 },
 // https://files.skimap.org/39ve60vaitmgm49uimintiup5bvj.pdf
 houches:{
  'Kandahar Supérieur La Cassure':'Kandahar','Kandahar Intermédiaire':'Kandahar',
  'Kandahar Inférieur Schuss Battendier':'Kandahar',
  'Les Aillouds Supérieur Col de Voza':'Aillouds','Les Aillouds Intermédiaire La Carbotte':'Aillouds',
  'Les Aillouds Retour Télécabine':'Aillouds',
  'Jorland retour Téléphérique':'Jorland','Jorland retour Coupe du Monde':'Jorland',
  'Mur des Épines Supérieur':'Mur des Épines','Mur des Épines Intermédiaire':'Mur des Épines',
  // The black bypass forks from and rejoins Kandahar below Maisonneuve.
  'Mur des Épines Inférieur':'Kandahar','Variante':'Mur des Épines',
  'Stade':'Stade Grand Bois','Maison Neuve':'Maisonneuve','Fontaines':'Fontaine',
  'Plan du Cret Supérieur':'Plan du Crêt',"Table d'Orientation":'Table d’Orientation',
  "Table d'orientation":'Table d’Orientation','Friaz':'','Mont Blanc':''
 }
}
// Short links without a piste label stay on the overlay and can carry a
// skier on to another run. They have no standalone directory entry.
const grades={balme:{'Béchat':1,'Les Alpages':2,'Stade':2},houches:{Plancerts:2}}
const areas={
 montets:{'Les Chosalets':['Baby aux Chosalets','Chosalets','Forêt aux Chosalets']},
 brevent:{'Le Savoy':['Savoy','Samaran'],'Les Planards':['Blatière','Grépon','Planards','Stade de slalom']},
 balme:{'La Poya':['Poya 1 bleue','Poya 2 rouge','Poya 2 noire','Fil neige Poya'],'La Vormaine':['Grands Champs','Les Crys','La Moraine']},
 houches:{'Le Tourchet':['Le Tourchet']}
}
// Use way IDs when names are missing or shared by different pistes.
// Match the map to tow terminals, junctions and the Balme piste bulletin.
const balmeWays={
 123620950:'Les Esserts',123620956:'Les Esserts', // continuous descent to Tête de Balme base
 252657423:'Les Crèches',217801722:'Liaison Écuries',
 252864518:'Poya 1 bleue',252864519:'Poya 1 bleue',
 252864524:'Poya 2 rouge',252864527:'Poya 2 noire',294934328:'Fil neige Poya'
}
export function pisteArea(key,name){
 return Object.entries(areas[key]??{}).find(([,names])=>names.includes(name))?.[0]
}
const slug=name=>name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
export function pisteId(key,id){
 for(const [old,name] of Object.entries(labels[key]??{}))if(name&&slug(old)===id)return slug(name)
 return id
}

export function mappedRuns(key,runs){
 if(!labels[key])return runs
 const result=[]
 for(const way of runs){
  const [id,source]=way
  let name=labels[key][source]??source,grade=way[2]
  if(key==='montets'){
   // Only the lower link from Blanchots to Combes is on the map.
   // The detached Point de Vue fragments above La Herse are historical.
   if(id===244280952)name='Blanchots'
   else if(source.startsWith('Point de vue'))continue
   if(name==='Croix de Lognan')grade=0
  }
  if(key==='balme')name=balmeWays[id]??name
  grade=grades[key]?.[name]??grade
  if(name===source&&grade===way[2])result.push(way)
  else result.push([id,name,grade,...way.slice(3)])
 }
 return result
}
