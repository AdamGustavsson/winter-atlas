import {classicSkiLine} from './glacier.js'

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

// A fictional out-and-back boot track in the game. Keep the two downhill
// sections joined at exactly the same changeover point on the snowfield.
export function requinStop(classic){
 // Below the refuge, the classic overlay doubles back into the party.
 // Keep the descent on the descending shelf across the hairpin.
 const line=classicSkiLine(classic,1252),junction=classic[1177],i=line.indexOf(junction)
 const walk=[junction,[4572,953],[4578,945],[4579,940],[4577,933],[4572,930],
  [4565,927],[4560,919],[4560,912],[4565,902],[4572,895],[4583,886],
  [4595,873],[4604,857],[4612,842],[4623,828],[4629,811],[4635,795],
  [4636,789],[4633,780],[4630,777],[4629,773],[4631,771],
  // Turn onto the ramp from the snow apron, skirt the table and
  // approach the bench from in front so the others can pass behind.
  ...[[-17,2.4],[-15,5.6],[-13.8,7.2],[gate.edge-gate.length,gate.center],
   [gate.edge,gate.center],[-7.4,7.7],[-5.35,8.35],[-4.15,9.3],[-3.2,10.45],
   [-2.25,11.02],[-1.2,11.2],[-.4,11.04],[0,10.5],[0,bench+.42]
  ].map(([u,v])=>terracePoint(u,v))]
 return [
  {points:line.slice(0,i+1),kind:'ski'},
  {points:walk,kind:'foot',step:.5},
  {points:walk.slice().reverse(),kind:'foot',step:.5,terrace:true},
  {points:[...line.slice(i),[4861,981],[4873,969],[4882,960],[4891,949],...classic.slice(1332)],kind:'ski'}
 ]
}
