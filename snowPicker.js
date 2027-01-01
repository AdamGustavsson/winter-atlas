import {pair,option,put} from './i18n.js'
import {conditions,day,selectSnow} from './snowDay.js'

const labels=[
 pair('Firm · groomed pistes','Neige dure · pistes damées'),
 pair('Flurries · 6 cm on the groom','Flocons · 6 cm sur le damage'),
 pair('Powder · 28 cm, ungroomed','Poudreuse · 28 cm, sans damage'),
 pair('Heavy snow · 45 cm, ungroomed','Fortes chutes · 45 cm, sans damage')
]
export function snowPicker(change){
 const pickers=[...document.querySelectorAll('.snowPick')]
 const note=document.getElementById('snowNote')
 let timer
 function choose(id){
  if(!selectSnow(id))return
  const label=labels[conditions.indexOf(day)]
  for(const picker of pickers){
   picker.value=id
   put(picker,label,'title')
   picker.parentElement.classList.toggle('fresh',!!day.cm)
  }
  clearTimeout(timer)
  put(note,label)
  note.hidden=false
  timer=setTimeout(()=>note.hidden=true,3200)
  change(day)
 }
 for(const picker of pickers){
  put(picker,pair('Snow conditions (P)','État de la neige (P)'),'aria-label')
  conditions.forEach(({id},i)=>picker.add(option(labels[i],id)))
  picker.onchange=()=>{choose(picker.value);picker.blur()}
 }
 return ()=>choose(conditions[(conditions.indexOf(day)+1)%conditions.length].id)
}
