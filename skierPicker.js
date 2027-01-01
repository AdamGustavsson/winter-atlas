import {contestants} from './contestants.js'
import {pair,put} from './i18n.js'

const flags={
 FRA:'<path fill="#143e92" d="M0 0h8v16H0z"/><path fill="#e8384a" d="M16 0h8v16h-8z"/>',
 SWE:'<path fill="#1265a6" d="M0 0h24v16H0z"/><path fill="#ffda3b" d="M7 0h3v6.5h14v3H10V16H7V9.5H0v-3h7z"/>',
 USA:'<path stroke="#bd2942" stroke-width="1.23" d="M0 .6h24M0 3.08h24M0 5.54h24M0 8h24M0 10.46h24M0 12.92h24M0 15.4h24"/><path fill="#203d77" d="M0 0h11v8.6H0z"/><path stroke="white" stroke-dasharray="1 1" d="M1 1.4h9M2 3.3h8M1 5.2h9M2 7.1h8"/>'
}
export const flag=code=>`<svg class="nation" viewBox="0 0 24 16" aria-hidden="true"><path fill="white" d="M0 0h24v16H0z"/>${flags[code]}</svg>`
export const eventLogo='<svg viewBox="0 0 32 28" aria-hidden="true"><path fill="white" d="M0 25h5l4-13H4zM8 25h5L21 1h-5zM16 25h5l6-18h-5z"/></svg>'

const signatures={
 FRA:pair('Technical turns · 720','Virages serrés · 720'),
 SWE:pair('Freestyle · Backflip grab','Freestyle · Salto grab'),
 USA:pair('Big drops · Layout backflip','Grosses barres · Salto tendu')
}

// A single, lazy dialog for the atlas and every competition camera. Closing
// without picking a new run restores the paused skier at the same instant.
export function skierPicker(){
 let dialog,chosen,watch,enter,onPick,onCancel
 const options=[]
 function select(skier){
  chosen=skier
  options.forEach((b,i)=>{
   const active=skier===contestants[i]
   b.setAttribute('aria-checked',String(active));b.tabIndex=active?0:-1
  })
  put(watch.querySelector('span'),pair('Watch run','Voir la ligne'))
  put(enter.querySelector('span'),pair('Ski as '+skier.first,'Skier avec '+skier.first))
 }
 function finish(play){
  const pick=onPick
  dismiss()
  pick(chosen,play)
 }
 function dismiss(){
  onPick=onCancel=null
  dialog?.close()
 }
 function cancel(){
  const resume=onCancel
  dismiss()
  resume?.()
 }
 function build(){
  dialog=document.createElement('dialog')
  dialog.id='startList'
  dialog.setAttribute('aria-labelledby','chooseSkier')
  dialog.innerHTML=`
    <div class="fieldTitle">
     <i>${eventLogo}</i><div><b>AIGUILLES OPEN</b><small>La Flégère · Aiguille Pourrie</small></div>
     <button type="button" class="dismiss"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
    </div>
    <h2 id="chooseSkier"></h2>
    <div class="field" role="radiogroup" aria-labelledby="chooseSkier"></div>
    <div class="fieldActions">
     <button class="watch"><svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" stroke="none" d="M4 2v16l13-8z"/></svg><span></span></button>
     <button class="enter"><span></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10h15m-6-6 6 6-6 6"/></svg></button>
    </div>`
  document.body.append(dialog)
  const find=s=>dialog.querySelector(s)
  put(find('h2'),pair('Choose a skier','Choisir un skieur'))
  put(find('.dismiss'),pair('Close','Fermer'),'aria-label').onclick=cancel
  watch=find('.watch');enter=find('.enter')
  watch.onclick=()=>finish(false);enter.onclick=()=>finish(true)
  dialog.oncancel=e=>{e.preventDefault();cancel()}
  dialog.onclick=e=>{
   const rect=dialog.getBoundingClientRect()
   if(e.target===dialog&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))cancel()
  }
  for(const [i,skier] of contestants.entries()){
   const {country,first,last,line,tricks,bib}=skier
   const b=document.createElement('button')
   b.className='contestant '+country
   b.setAttribute('role','radio')
   b.innerHTML=`
    <span class="portrait">
     <span class="bib" aria-hidden="true">${bib}</span>
     <img src="ski/field/${country}.webp" alt="">
     <span class="country">${flag(country)}${country}</span>
    </span>
    <span class="fieldText">
     <span class="riderName">${first} <b>${last}</b></span>
     <span class="fieldLine"></span><small></small>
    </span>
    <i aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M4 10l4 4 8-8"/></svg></i>`
   const count=tricks.length
   put(b.querySelector('.fieldLine'),pair(line+' · '+count+' airs',line+' · '+count+' sauts'))
   put(b.querySelector('small'),signatures[country])
   b.onclick=()=>select(skier)
   b.onkeydown=e=>{
    const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key]
    if(!d)return
    e.preventDefault()
    const next=(i+d+options.length)%options.length
    select(contestants[next]);options[next].focus()
   }
   find('.field').append(b);options.push(b)
  }
 }
 return {
  get visible(){return !!dialog?.open},dismiss,
  open(current,pick,resume){
   if(!dialog)build()
   onPick=pick;onCancel=resume
   select(current||chosen||contestants[0])
   dialog.showModal()
   options[contestants.indexOf(chosen)].focus({preventScroll:true})
  }
 }
}
