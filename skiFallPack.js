import {MathUtils,Vector3} from 'three'
const {smoothstep:S,clamp}=MathUtils
const v=(x,y,z)=>new Vector3(x,y,z)

// The straps restrain the top of the pack. The bottom swings about
// the yoke until the belt catches it or a lower corner touches snow.
// Use elapsed crash time so a seek, a pause and a slow display agree.
export function settlePack(matrix,fall,frame,guide,head){
 const {weight,down,hit,sign,brace,bounce,skid,recovery:phase}=fall
 if(!weight)return
 const side=v().setFromMatrixColumn(matrix,0),up=v().setFromMatrixColumn(matrix,1)
 const face=v().setFromMatrixColumn(matrix,2)
 const anchor=v(0,.177,0).applyMatrix4(matrix)
 const pull=S(phase,0,.26)*(1-S(phase,.26,.7))
 const settle=S(phase,.34,.63)*(1-S(phase,.63,.94))
 const sag=(.6*sign-.4*side.y)*down
 const roll=.16*sag+sign*(.063*pull-.052*hit-.032*settle)
 const pitch=.057*hit-.058*bounce+.034*pull-.042*settle
 const y=up.clone().addScaledVector(side,-roll).addScaledVector(face,pitch).normalize()
 const x=v().crossVectors(y,face).normalize(),z=v().crossVectors(x,y)
 // The webbing first stretches under load, then the pack rocks back
 // onto the jacket as the pole pushes against the ground.
 anchor.addScaledVector(side,.028*sag-.009*sign*hit)
  .addScaledVector(up,.016*hit-.017*brace+.008*settle)
  .addScaledVector(face,-.009*bounce+.007*hit-.006*skid)
 matrix.makeBasis(x,y,z).setPosition(anchor.addScaledVector(y,-.177))
 // On a steep bank the helmet can tuck below the shovel grip. Slide
 // the harness down the back, preserving the angle of the waist belt.
 const neck=v(0,-.074,-.112).applyMatrix4(head).applyMatrix4(matrix.clone().invert())
 const clearance=S(neck.x,-.074,.039)*S(-neck.z,-.032,.043)
 const lower=clamp(.395-neck.y,0,.108)*clearance*S(weight,0,.45)
 if(lower)matrix.setPosition(anchor.addScaledVector(y,-lower))
 if(down<.48)return
 // Sample both lobes of the corner and the side buckles in pack space.
 // A rounded stop avoids a hard kink at first touch.
 const p=v()
 let raise=-1
 function foot(a,b,c){
  p.set(a*sign,b,c).applyMatrix4(matrix)
  const h=p.y
  raise=Math.max(raise,frame.clear(p,.016).y-h-.012/frame.N.y)
 }
 foot(.154,-.194,-.02)
 foot(.15,-.225,-.021)
 foot(.15,-.104,-.055)
 foot(.142,-.16,-.129)
 if(guide)foot(.223,.111,-.192)
 matrix.elements[13]+=raise>.006?raise:Math.max(0,raise+.006)**2/.024
}

// Follow the roll top on the side opposite the shovel handle. Gravity
// drapes the free end across the pocket, with a delayed swing as the
// shoulders reverse. The free length depends on the helmet position.
export function settleBraid(pack,fall,frame,nape,mid,tip){
 const {weight,down,sign,brace,bounce,hit,recovery:phase}=fall
 if(!weight)return
 const side=v().setFromMatrixColumn(pack,0),up=v().setFromMatrixColumn(pack,1)
 const face=v().setFromMatrixColumn(pack,2)
 const release=S(phase,.04,.32)*(1-S(phase,.32,.72))
 const returnSwing=S(phase,.4,.7)*(1-S(phase,.7,.98))
 const swing=-side.y*down+sign*(.46*release-.28*returnSwing-.23*hit)
 // When the head folds across the tool, route the plait over its
 // inner end and only let it turn downwards past the top of the lid.
 const neck=nape.clone().sub(v().setFromMatrixPosition(pack))
 const over=S(neck.dot(side),-.049,.039)*S(-neck.dot(face),-.092,-.008)*weight
 mid.addScaledVector(side,clamp(.035*swing,-.056,.019))
  .addScaledVector(up,.036*down+.01*brace+.101*over)
  .addScaledVector(face,-.016*down-.009*weight-.018*over)
 frame.clear(mid,.056)
 const free=tip.sub(mid).normalize()
 const tail=side.multiplyScalar(1.27*swing)
  .addScaledVector(up,-1+.55*down+.23*up.y*down)
  .addScaledVector(face,-.28-.18*down-.35*bounce-.16*brace-.17*over)
 free.lerp(tail.normalize(),weight).setLength(clamp(.474-nape.distanceTo(mid),.16,.38))
 tip.add(mid)
 frame.clear(tip,.04)
}
