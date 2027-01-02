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
 balme:{
  'Belle Place Haut':'Belle Place','Belle Place Bas':'Belle Place',
  'Solonges Haut':'Solonges','Solonges Bas':'Solonges','Le Col':'Col'
 },
 brevent:{'Remuaz Haut':'Remuaz','Remuaz Bas':'Remuaz'}
}
const slug=name=>name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
export function pisteId(key,id){
 for(const [old,name] of Object.entries(labels[key]??{}))if(slug(old)===id)return slug(name)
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
  // These short, generic links still draw and connect other descents.
  if(name==='Liaison'&&(key==='balme'||key==='brevent'))name=''
  if(name===source&&grade===way[2])result.push(way)
  else result.push([id,name,grade,...way.slice(3)])
 }
 return result
}
