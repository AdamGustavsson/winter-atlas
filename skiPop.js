import {launch} from './airs.js'

const {min,max,abs}=Math
// Hold to lower the hips, release to extend. A brief tap still gets
// a small unweighting. The lip check happens at the end of extension,
// at the actual position and heading, without steering assistance.
export function skiPop(){
 let charge=0,heldTime=0,releasing=0,pop=0,load=0,lock=false
 return {
  step(dt,held,cancel){
   if(!held)lock=false
   if(cancel){
    heldTime=charge=releasing=0
    lock=!!held
   }else if(held&&!lock&&!releasing){
    heldTime+=dt
    charge=min(1,charge+dt/.46)
   }else if(charge){
    releasing+=dt/.12
    if(releasing>=1-1e-8){
     const strength=charge
     charge=releasing=0
     pop=1;load=0;lock=true
     return strength
    }
   }
   if(!charge)heldTime=0
   if(releasing){
    pop=releasing*releasing*(3-2*releasing)
    load=charge*(1-pop)
   }else{
    pop=max(0,pop-dt*6)
    load=charge||max(0,load-dt*5)
   }
   return 0
  },
  reset(){heldTime=charge=releasing=load=pop=0;lock=true},
  get longHold(){return heldTime>=1-1e-8},
  get busy(){return charge>0||pop>0},
  get load(){return load},
  get pop(){return pop}
 }
}

export function popFlight(x,z,yaw,v,charge,turn,push,snow,solid,glacier,edge=turn,mountain=false,layout=false){
 // Vertical impulse in m/s above the departure tangent. Tapping on a
 // planar slope gives a small hop. More lift needs time under load.
 const impulse=1.85+2.7*charge
 const j=launch(x,z,yaw,v,snow,solid,0,null,impulse,mountain)
 if(!j)return null
 // A long preload asks for a layout. Require an open, high arc with
 // time to extend and spot the landing. Steering and grab take priority.
 if(mountain&&layout&&!glacier&&!push&&abs(turn)<=.5&&j.duration>=1.55&&j.peak>=2.6&&j.drop>=10)
  return {...j,manual:true,layout:true,sign:1,trick:'backflip',withGrab:false,butter:false,kick:false}
 const spin=!glacier&&abs(turn)>.5&&v>=10&&j.duration>=.9&&j.peak>.93
 // More load, stronger steering and a planted takeoff edge all help
 // the skier build yaw momentum before losing contact with the snow.
 const sign=turn<0?-1:1
 const rate=spin?9.49*(.84+.16*charge)*(.92+.08*abs(turn))*(.97+.03*max(0,edge*sign)):0
 return {...j,manual:true,rate,sign,trick:spin?'360':'straight',withGrab:false,butter:false,kick:push&&!glacier}
}
