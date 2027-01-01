import {CatmullRomCurve3,Vector3} from 'three'

// Bois du Bouchet, Lambert-93. The Chamonix tourist office's green
// circuit and IGN survey guide this game line. The two directions have
// separate tracks at the start and a rounder turn at the far end.
// https://static.apidae-tourisme.com/filestore/objets-touristiques/plans/106/163/43950954/trace%2Bchx%2Bverte.gpx
export const bouchet=[
 [176,-3801],[177,-3819],[183,-3835],[211,-3874],[247,-3924],[275,-3962],[314,-4002],
 [333,-4023],[331,-4042],[307,-4095],[282,-4135],[281,-4150],[295,-4168],[318,-4180],
 [372,-4193],[463,-4224],[517,-4240],[554,-4249],[620,-4286],[679,-4319],[709,-4331],
 [758,-4361],[782,-4371],[814,-4378],[847,-4378],[873,-4383],[895,-4397],[926,-4435],
 [950,-4457],[1017,-4510],[1049,-4524],[1090,-4540],[1130,-4560],[1150,-4575],
 [1159,-4579],[1166,-4575],[1167,-4566],[1158,-4557],[1114,-4534],[1054,-4492],
 [1018,-4468],[976,-4445],[942,-4420],[921,-4399],[906,-4371],[890,-4356],[868,-4349],
 [837,-4350],[807,-4343],[787,-4326],[752,-4291],[735,-4281],[701,-4270],[663,-4254],
 [609,-4224],[563,-4188],[507,-4148],[466,-4136],[413,-4111],[396,-4094],[383,-4058],
 [359,-4034],[341,-4011],[322,-3991],[288,-3962],[267,-3931],[233,-3885],
 [196,-3843],[187,-3823],[187,-3801]
]
let line
export function nordicLine(){
 if(!line){
  line=new CatmullRomCurve3(bouchet.map(([x,z])=>new Vector3(x,0,z)))
  line.arcLengthDivisions=2800
 }
 return line
}

// Trees, ray tests and the course all use the same centreline. Avoid a
// per-stem curve projection when a new sector streams into view.
export function corridor(points,radius){
 const cells=new Map(),scale=1/16
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 for(const {x,z} of points){
  left=Math.min(left,x-radius);right=Math.max(right,x+radius)
  top=Math.min(top,z-radius);bottom=Math.max(bottom,z+radius)
  for(let i=Math.floor((x-radius)*scale);i<=(x+radius)*scale;i++)
   for(let j=Math.floor((z-radius)*scale);j<=(z+radius)*scale;j++){
    const id=i*8192+j
    if(!cells.has(id))cells.set(id,[])
    cells.get(id).push(x,z)
   }
 }
 return (x,z)=>{
  if(x<left||x>right||z<top||z>bottom)return false
  const p=cells.get(Math.floor(x*scale)*8192+Math.floor(z*scale))
  if(p)for(let k=0;k<p.length;k+=2)if((x-p[k])**2+(z-p[k+1])**2<=radius**2)return true
  return false
 }
}
let clear
export function onNordic(x,z){
 if(x<160||x>1185||z< -4595||z> -3765)return false
 clear??=corridor(nordicLine().getSpacedPoints(1400),5.65)
 return clear(x,z)
}

// Keep the narrow summer tracks and drainage channels under the snow
// where they cross the groomer's line. The Arve and Route du Bouchet
// are outside the course. Rasterise only the corridor, even on mobile.
export function nordicGrooming(roads,divisor){
 const width=4096/divisor,step=1.6*divisor,r=3.1/step+.58,r2=r*r
 for(const {x,z} of nordicLine().getSpacedPoints(1700)){
  const u=(x+2600)/step-.5,v=(z+6200)/step-.5
  for(let i=Math.ceil(u-r);i<=u+r;i++)
   for(let j=Math.ceil(v-r);j<=v+r;j++)
    if((i-u)**2+(j-v)**2<=r2)roads[j*width+i]=128
 }
}
