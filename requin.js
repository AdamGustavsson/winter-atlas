import {classicUpper,classicLower} from './glacier.js'

// Local coordinates on the front terrace. The ridge runs along local X.
// The survey contains the old roof and the snow apron below the deck.
// East/south grid: a counterclockwise quarter turn puts the original
// glacier approach on the -X side. Keep the physical entrance facing it.
export const requin={x:4642.125,z:753.375,angle:.56-Math.PI/2,deck:2517.22,bench:8.5}
export const gate={edge:-9,center:7.6,halfWidth:1.15,length:3,drop:.92}
const {x:X,z:Z,angle,deck,bench}=requin,c=Math.cos(angle),s=Math.sin(angle)
export const terracePoint=(u,v)=>[X+c*u-s*v,Z+s*u+c*v]
export function terraceFloor(x,z,ground){
 if(Math.abs(x-X)>18||Math.abs(z-Z)>18)return ground
 const u=c*(x-X)+s*(z-Z),v=c*(z-Z)-s*(x-X)
 if(Math.abs(u)<=9&&v>=5.3&&v<=13)return deck
 const along=gate.edge-u
 if(along>0&&along<=gate.length&&Math.abs(v-gate.center)<=gate.halfWidth)return deck-gate.drop*along/gate.length
 return ground
}

// Remove the original roof return from the elevation texture under the
// model. The same bytes feed the mesh and the collision/footfall sampler.
export function clearRequinRoof(pixels,width,stride,heights){
 for(let x=4624;x<=4660;x++)for(let z=737;z<=771;z++){
  const u=c*(x-X)+s*(z-Z),v=c*(z-Z)-s*(x-X)
  // The roof return stays fixed in the survey when the model rotates.
  const oldRoof=Math.abs(v)<=9.7&&Math.abs(u)<=6.4
  const footprint=Math.abs(u)<=9.7&&v>=-5.8&&v<=13.5
  if(!oldRoof&&!footprint)continue
  const i=((z-100)*width+x-3900)*stride
  if(pixels[i]*256+pixels[i+1]>25165){
   if(heights)heights[i/stride]=25165
   pixels[i]=25165>>8;pixels[i+1]=25165&255
  }
 }
}

// Keep height across the snowfield. Carry skis up the last bank
// and clip back in at the same spot after the break. Atlas mesh coordinates only.
export function requinStop(classic){
 const changeover=[4622,807]
 const approach=[...classicUpper(classic),
  [4412,1188],[4416,1166],[4421,1152],[4423,1140],[4424,1126],
  [4428,1116],[4437,1107],[4444,1096],[4449,1084],
  [4459.1,1070.6],[4461.2,1063.1],[4461.6,1053.5],[4463.9,1047.1],[4466,1043.1],
  [4476.7,1027.3],[4481.8,1009.1],[4491.5,992.7],[4496.3,982],[4502.7,969.5],
  [4511.4,961],[4517.3,953.5],[4529,941.7],[4538.8,928],[4548.6,916.1],
  [4553.8,907.8],[4559.4,892.1],[4561.6,888.3],[4570.5,878.2],[4585.7,865.1],
  [4595,855.9],[4602.4,844.5],[4609.2,835.9],[4613,829],[4618,817],changeover]
 const walk=[changeover,[4624,802],[4627,796],[4628,792],[4627,789],[4624,786],
  [4625,783],[4628,779],[4629,776],[4629,773],[4631,771],
  // Turn onto the ramp from the snow apron, skirt the table and
  // approach the bench from in front so the others can pass behind.
  ...[[-17,2.4],[-15,5.6],[-13.8,7.2],[gate.edge-gate.length,gate.center],
   [gate.edge,gate.center],[-7.4,7.7],[-5.35,8.35],[-4.15,9.3],[-3.2,10.45],
   [-2.25,11.02],[-1.2,11.2],[-.4,11.04],[0,10.5],[0,bench+.42]
  ].map(([u,v])=>terracePoint(u,v))]
 return [
  {points:approach,runIn:480,kind:'ski'},
  {points:walk,kind:'foot',step:.5},
  {points:walk.slice().reverse(),kind:'foot',step:.5,terrace:true},
  {points:[changeover,[4618,817],[4614,829],[4610,842],[4605,855],[4608,864],
   [4605,871],[4598,882],[4597,890],[4601,897],[4611,897],[4621,895],
   [4636.4,898.7],[4641.9,894.1],...classicLower(classic,1252),
   [4861,981],[4873,969],[4882,960],[4891,949],...classic.slice(1332)],kind:'ski'}
 ]
}
