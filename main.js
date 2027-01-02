import {clearRequinRoof,requinStop,terraceFloor} from './requin.js'
import {classicSkiLine} from './glacier.js'
import {courseObstacles} from './competitionCourse.js'
import {createHud} from './competitionHud.js'
import {skierPicker} from './skierPicker.js'
import {createSite} from './competitionSite.js'
import {createSnowfall} from './snowfall.js'
import {snowPicker} from './snowPicker.js'
import {day} from './snowDay.js'
import {nordicGrooming} from './nordicPath.js'
import {muletsStory} from './muletsStory.js'
import {iceClimbFilm,iceClimbScene} from './iceClimb.js'
import {busFilms,busFlight,skiBuses} from './skiBus.js'
import {nordicFilm,nordicScene} from './nordic.js'
import {cloudFilm,cloudRide,isGlide} from './inversion.js'
import {skyShader,aerialPerspective} from './atmosphere.js'
import heightSheets from './heightSheets.json' with {type:'json'}
import mobileTextures from './mobileTextures.json' with {type:'json'}
import {unpackHeight} from './heightSheets.js'
import {rideSlug,glideSlug,rideControls} from './rideControls.js'
import {speedScene} from './speedFly.js'
import {speedFilm,track as speedTrack} from './speedPath.js'
import {launch as planpraz} from './flightPath.js'
import {paraglideScene} from './paraglide.js'
import {avalancheScene} from './avalanche.js'
import {rescueScene} from './rescue.js'
import {roadFilm,roadFlight} from './roadFlight.js'
import {roadSheet,roadHeight} from './blanche.js'
import {motorway} from './motorway.js'
import {railFilms,railFlight,railway} from './railway.js'
import {railHeight,railSheet,railLayers} from './montenversTrack.js'
import {townCamera} from './townCamera.js'
import {routeNames} from './routeFacts.js'
import {skiButtons,skiInput,standardPad} from './skiInput.js'
import {skiGuide} from './skiGuide.js'
import {skiLens,grabPitch} from './helmetGrab.js'
import {skiChase} from './skiChase.js'
import {freeRun,skiCheckpoint,skiBearing} from './freeride.js'
import {winterRidge} from './winterRidge.js'
import {bridges,underpasses} from './bridges.js'
import {chevreHeight,chevreShader,chevreLayers,installChevre} from './chevre.js'
import {packPourrie,pourrieSurvey,skiCliffs} from './skiCliffs.js'
import {hotelLayers,hotelShader,installHotel} from './hotelRock.js'
import {arveLight,packArve} from './arve.js'
import {adaptive,appleMobileDevice,deviceProfile} from './performance.js'
import {skiValley,areaUniforms} from './valley.js'
import {fieldOfView} from './liftView.js'
import {planApron,planStation,station,loadStation} from './station.js'
import {soundControl} from './soundscape.js'
import {midiLines} from './acoustics.js'
import {sunlight,localLight} from './shadows.js'
import {atlas} from './atlas.js'
import {approach,berardEye,closeViews,detailFrame,detailLight,tourForView} from './close.js'
import * as T from 'three'
import {Line2} from 'three/addons/lines/Line2.js'
import {LineGeometry} from 'three/addons/lines/LineGeometry.js'
import {LineMaterial} from 'three/addons/lines/LineMaterial.js'
import {clipmap, vertex, surveyIndex} from './terrain.js'
import {plant} from './trees.js'
import {skiTracks,trackLight} from './skiTracks.js'
import {snowLight,flurry} from './snow.js'
import {structures,buildings} from './village.js'
import {tourers,puiseux} from './tourers.js'
import {outing,labels as doings} from './outing.js'
import {draw as drawSkis,skis} from './skis.js'
import {sunAim,sunTint,sunUp,sunWay,snowIllumination,daylight,nightlight} from './daylight.js'
import {initLanguage,put,pair,option,joinLabels,chapterLabel} from './i18n.js'

initLanguage()
const $=s=>document.querySelector(s), V=T.Vector3, clamp=T.MathUtils.clamp
import {installMottets,trailHeight,trailShader} from './mottets.js'
let eventSite,snowfall,marks,vehicles,trains,buses,protectEye,grandTrip,backTrips,localRoutes,crowd,redrape,following=null,drapedOn='',resorts,summit,lighting,flakes,nights,renderer, scene=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.6,90000),u={},layersAt=()=>[],farLayer,lines=[],loaded=0
const debug=location.hostname==='127.0.0.1'&&['?stats','?stats=compact'].includes(location.search)
const simulateSmall=debug&&location.search==='?stats=compact'
const appleMobile=appleMobileDevice(navigator)
const hints={
 cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,
 coarse:matchMedia('(pointer:coarse)').matches,saveData:navigator.connection?.saveData,
 handheld:simulateSmall||appleMobile||/Android/i.test(navigator.userAgent)
}
let profile=deviceProfile(hints),quality,terrainFailed=false
function terrainError(message){
 if(terrainFailed)return
 terrainFailed=true
 const notice=document.createElement('section'),retry=document.createElement('button')
 notice.id='terrainError';notice.setAttribute('role','alert')
 put(notice,message);put(retry,'Reload atlas')
 retry.onclick=()=>location.reload()
 notice.append(retry);document.body.append(notice)
 retry.focus()
}
async function start(){
const world=$('#world')
// WebKit can discard the default framebuffer before compositing an
// on-demand frame. Keep the final image available on Apple handhelds.
renderer=new T.WebGLRenderer({antialias:profile.msaa,canvas:world,alpha:false,preserveDrawingBuffer:appleMobile})
world.addEventListener('webglcontextlost',()=>terrainError('The 3D view was interrupted.'))
const gl=renderer.getContext()
const maxTexture=simulateSmall?4096:gl.getParameter(gl.MAX_TEXTURE_SIZE)
profile=deviceProfile({...hints,maxTexture})
quality=adaptive(profile)
// Three.js checks vertex + fragment samplers against the per-stage limit; each stage stays within 16 here
renderer.capabilities.maxTextures=renderer.getContext().getParameter(renderer.getContext().MAX_COMBINED_TEXTURE_IMAGE_UNITS)
const loader=new T.TextureLoader()
const files=['far.png','far.jpg','alps.png','alps.jpg','ice.png','ice.jpg','fissures.jpg','grain.jpg','survey.jpg','canopy.jpg','granite.jpg','aerial.jpg','micro.png','mn.jpg','sun.jpg','iceSun.jpg','powder.jpg','schist.jpg','blueice.jpg','streets.png','midi.png','midiN.jpg','midiC.jpg','alpine.jpg','line.png','lineN.jpg','lineC.jpg','val.png','valN.jpg','valC.jpg','folds.jpg','iceCast.jpg','drifts.jpg','glaze.jpg']
files.push('west.png','westN.jpg','westSun.jpg','westC.jpg','dent.png','dentN.jpg','dentC.jpg','face.png','faceS.jpg','hut.png','hutN.jpg','summit.png','summitN.jpg','summitC.jpg','farSun.jpg','ensaN.jpg','traverseN.jpg','hotelN.jpg','ensa-nor_gl.jpg','ensa-ao.jpg','ensa-disp.jpg','passonN.jpg','rognonN.jpg','tourglacierN.jpg','argentiereN.jpg','argentiereUpperN.jpg','argentiereDepth.jpg','pourrieN.jpg')
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
function pixels(t,scale=1){
 const w=t.image.width/scale,h=t.image.height/scale
 canvas.width=w;canvas.height=h
 ctx.drawImage(t.image,0,0,w,h)
 const data=ctx.getImageData(0,0,w,h).data
 canvas.width=1;canvas.height=1
 return data
}
// Extract large single-channel rasters a strip at a time. Avoid holding
// two additional 100 MB RGBA surfaces just to retain one 25 MB channel.
function channel(t,scale=1){
 const w=t.image.width/scale,h=t.image.height/scale
 const data=new Uint8Array(w*h)
 canvas.width=w;canvas.height=512
 for(let y=0;y<h;y+=512){
  const n=Math.min(512,h-y)
  ctx.drawImage(t.image,0,y*scale,w*scale,n*scale,0,0,w,n)
  const strip=ctx.getImageData(0,0,w,n).data
  for(let i=0;i<strip.length;i+=4)data[y*w+(i>>2)]=strip[i]
 }
 canvas.width=1;canvas.height=1
 return data
}
async function elevation(f,{width,source}){
 const path='heights/'+f.replace('.png','.dat')+'?v='+source.slice(0,12)
 const {heights,pixels,detail}=unpackHeight(new Uint8Array(await fetchBinary(path)),width)
 if(f==='line.png')planApron(pixels,width)
 if(f==='ice.png')clearRequinRoof(pixels,width,detail?4:2,heights)
 // The apron edit and Dent du Géant's extra depth affect CPU sampling too.
 if(f==='line.png'||f==='dent.png'){
  for(let i=0;i<heights.length;i++)heights[i]=pixels[4*i]*256+pixels[4*i+1]+(f==='dent.png'?pixels[4*i+2]*5:0)
 }
 const t=new T.DataTexture(pixels,width,width,detail?T.RGBAFormat:T.RGFormat)
 t.h=heights;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
async function texture(f){
 if(heightSheets[f]){
  try{return await elevation(f,heightSheets[f])}
  catch(error){console.warn('Using original elevation PNG for '+f,error)}
 }

 const compact=profile.mobileTextures?mobileTextures[f]:null
 const compactPath=compact&&compact.path+'?v='+compact.asset.slice(0,12)
 if(compact&&f==='survey.jpg'){
  const data=new Uint8Array(await fetchBinary(compactPath))
  if(data.length!==compact.width*compact.height)throw Error('Incomplete elevation correction sheet')
  return surveyTexture(data,compact.width,compact.height)
 }
 let t
 const path=compactPath||(/^(ensa|west)N\.jpg$/.test(f)?f+'?v=gully2':/^(micro|mn|folds|iceCast|fissures)\./.test(f)?f+'?v=winter-ice':/^(midi|west)[CN]?(Sun)?\.(png|jpg)$|^survey\.jpg$/.test(f)?f+'?v=winterZ':/^(dent|ice|far)\.png$/.test(f)?f+'?v=wall2':f)
 for(let attempt=0;attempt<3;attempt++){
  try{
   t=await loader.loadAsync(attempt?path+(path.includes('?')?'&':'?')+'retry='+attempt:path)
   break
  }catch{
   if(attempt===2)throw Error('Could not read '+f+'. Reload to try again.')
   await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)))
  }
 }
 t.flipY=false
 const {width:w,height:h}=t.image
 if(f.endsWith('.png') && f!=='streets.png'){
  const dat=pixels(t)
  if(f==='line.png'||f==='ice.png'){
   if(f==='ice.png')clearRequinRoof(dat,w,4)
   else planApron(dat,w)
   t.dispose()
   t=new T.DataTexture(new Uint8Array(dat.buffer,dat.byteOffset,dat.byteLength),w,h)
   t.magFilter=T.LinearFilter;t.needsUpdate=true
  }
  t.h=new Uint16Array(w*h)
  for(let i=0;i<t.h.length;i++)t.h[i]=dat[i*4]*256+dat[i*4+1]+(f==='dent.png'?dat[i*4+2]*5:0)
  t.generateMipmaps=false;t.minFilter=T.LinearFilter
 }
 if(f==='survey.jpg'||f==='aerial.jpg'){
  const scale=f==='aerial.jpg'&&profile.compact&&!compact?2:1
  const data=channel(t,scale)
  t.dispose()
  if(f==='survey.jpg')return surveyTexture(data,w,h)
  t=new T.DataTexture(data,w/scale,h/scale,T.RedFormat)
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
 }
 return t
}
function surveyTexture(data,w,h){
 corrections=data
 let t
 if(h>maxTexture){
  // Pair adjacent rows in RG on hardware limited to 4096. Keep every
  // elevation correction, including the ones used by CPU height tests.
  const pairs=new Uint8Array(data.length)
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x++){
   pairs[y*w+2*x]=data[y*w+x];pairs[y*w+2*x+1]=data[y*w+w+x]
  }
  t=new T.DataTexture(pairs,w,h/2,T.RGFormat)
 }else t=new T.DataTexture(data,w,h,T.RedFormat)
 t.magFilter=t.minFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}
const fetchBinary=async f=>{
 const response=await fetch(f)
 if(!response.ok)throw Error('Missing '+f)
 if(f.split('?')[0].endsWith('.dat'))return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return response.arrayBuffer()
}
// Limit concurrent large image decodes to avoid exhausting image memory.
async function loadTerrain(){
 const result=[]
 let index=0
 async function worker(){
  while(!terrainFailed&&index<files.length){
   const k=index++
   result[k]=await texture(files[k])
   if(!terrainFailed)$('#bar').style.width=++loaded*100/files.length+'%'
  }
 }
 await Promise.all(Array.from({length:profile.decoding},worker))
 if(terrainFailed)throw Error('Terrain loading was interrupted')
 return result
}
const [[far,fn,alps,an,ice,ic,fract,grain,survey,canopy,granite,aerial,micro,mn,sunMap,iceSun,powder,schist,blueice,streets,midi,midiN,midiC,alpine,line,lineN,lineC,val,valN,valC,folds,iceCast,drifts,glaze,west,westN,westSun,westC,dent,dentN,dentC,wallMap,wallSun,hut,hutN,crown,crownN,crownC,farSun,ensaN,traverseN,hotelN,wallNormal,wallAO,wallHeight,passonN,rognonN,tourglacierN,argN,argUpperN,argDepth,pourrieN],routes,trees,village,cells,descents,tower,ridges,periades,mulets,tours,down,breventLines,passon,exitLegs,exitSheet,chevre,hotelSheet,stationSpec]=await Promise.all([
 loadTerrain(),fetch('lines.json?v=classic-bend1').then(r=>r.json()),fetchBinary('trees.bin'),fetchBinary('village.dat'),fetch('village.json').then(r=>r.json()),fetch('west.json?v=winterZ').then(r=>r.json()),fetchBinary('dent.bin'),fetchBinary('lod.bin'),fetch('periades.json?v=notch').then(r=>r.json()),fetch('mulets-track.json?v=snow-bends').then(r=>r.json()),fetch('tours.json?v=pass1').then(r=>r.json()),fetch('mulets-down.json').then(r=>r.json()),fetch('brevent-lines.json?v=apron1').then(r=>r.json()),fetch('passon.json?v=bank1').then(r=>r.json()),fetch('mottets.json').then(r=>r.json()),fetchBinary('mottets.dat'),fetchBinary('chevre.dat'),fetchBinary('hotel.dat'),
 loadStation()
])
// Blend each survey tile's measured error into its neighbours. This keeps
// the same displacement on vertices shared by several levels of detail.
const errorField=new T.DataTexture(new Uint8Array(ridges,341),32,32,T.RedFormat)
errorField.magFilter=errorField.minFilter=T.LinearFilter
errorField.needsUpdate=true
u.ridgeError={value:errorField}
// Phones fetch these sheets at their upload size. Keep the existing
// post-decode reduction for low-spec computers that use the desktop assets.
const divisor=profile.compact&&!profile.mobileTextures?2:1
const valleyWidth=canopy.image.width/divisor,valleyHeight=canopy.image.height/divisor
const valleyScale=4096/valleyWidth
const raw=pixels(canopy,divisor),roads=channel(streets,divisor)
underpasses(roads,valleyScale)
nordicGrooming(roads,valleyScale)
for(let i=0;i<roads.length;i++)raw[4*i+3]=roads[i]
const valley=new T.DataTexture(new Uint8Array(raw.buffer),valleyWidth,valleyHeight)
valley.generateMipmaps=true;valley.magFilter=T.LinearFilter
valley.minFilter=T.LinearMipmapLinearFilter;valley.needsUpdate=true
// Pack the local orthophoto and relief detail into an unused alpha channel.
const pack=pixels(granite,divisor),luma=channel(alpine,divisor)
for(let i=0;i<luma.length;i++)pack[4*i+3]=luma[i]
const crags=new T.DataTexture(new Uint8Array(pack.buffer),granite.image.width/divisor,granite.image.height/divisor)
crags.generateMipmaps=true;crags.magFilter=T.LinearFilter
crags.minFilter=T.LinearMipmapLinearFilter;crags.anisotropy=profile.filtering;crags.needsUpdate=true
// The two glacier illumination maps share a sampler, leaving a texture
// unit for ski impressions even at WebGL2's 16-sampler fragment limit.
const shadowSize=iceSun.image.width
const shadowMaps=new Uint8Array(2*shadowSize*shadowSize*4)
shadowMaps.set(pixels(iceSun));shadowMaps.set(pixels(iceCast),shadowMaps.length/2)
const iceLights=new T.DataArrayTexture(shadowMaps,shadowSize,shadowSize,2)
iceLights.generateMipmaps=true;iceLights.magFilter=T.LinearFilter
iceLights.minFilter=T.LinearMipmapLinearFilter;iceLights.needsUpdate=true
marks=skiTracks(profile.compact)
Object.assign(u,marks.uniforms)
const sheets=[grain,powder,schist,blueice,fn,drifts,glaze,westN,westSun,farSun,ensaN,traverseN,hotelN,wallNormal,passonN,rognonN,tourglacierN,argN,argUpperN]
const depth=sheets.length+3+railLayers+chevreLayers+hotelLayers
const maps=new Uint8Array(4*1024*1024*depth)
installChevre(chevre,maps.subarray(4*1024*1024*(20+railLayers)))
maps.set(new Uint8Array(exitSheet),4*1024*1024*19)
installMottets(maps.subarray(4*1024*1024*19,4*1024*1024*20))
maps.set(roadSheet,maps.length-roadSheet.length)
maps.set(railSheet,4*1024*1024*20)
canvas.width=canvas.height=1024
ctx.drawImage(fn.image,0,0,1024,1024)
maps.set(ctx.getImageData(0,0,1024,1024).data,4*1024*1024*4)
sheets.forEach((t,i)=>i!==4&&maps.set(pixels(t),4*1024*1024*i))
packPourrie(maps,pixels(pourrieN))
// Rock Face 03, layer 13. Keep normal XY, pack cavity and relief into BA.
{
 const cavity=channel(wallAO), relief=channel(wallHeight)
 for(let i=0,j=13*1024*1024*4;i<cavity.length;i++,j+=4){
  maps[j+2]=cavity[i]
  maps[j+3]=relief[i]
 }
}
// Cache the spindrift noise lattice in the unused alpha of the drift sheet.
// Both the snow plume and its shadow can share these samples.
let seed=0x65ef851
for(let i=5*1024*1024*4+3;i<6*1024*1024*4;i+=4){
 seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
 maps[i]=seed>>>24
}
packArve(maps)
const hotelPages=maps.subarray(4*1024*1024*(20+railLayers+chevreLayers),maps.length-roadSheet.length)
installHotel(new Uint8Array(hotelSheet),hotelPages)
// Argentière sheets 17 and 18 store normal, ice coverage and depth below the rim.
const rimDepth=channel(argDepth)
for(let i=0,j=17*1024*1024*4+3;i<rimDepth.length;i++,j+=4)maps[j]=rimDepth[i]
// Photo and sunlight share the uniform west grid. Only normals use denser rows.
const westPhoto=pixels(westC)
for(let i=3;i<westPhoto.length;i+=4)maps[i+8*westPhoto.length]=westPhoto[i-3]
const materials=new T.DataArrayTexture(maps,1024,1024,depth)
materials.wrapS=materials.wrapT=T.RepeatWrapping
materials.generateMipmaps=true
materials.magFilter=T.LinearFilter
materials.minFilter=T.LinearMipmapLinearFilter
materials.anisotropy=profile.filtering
materials.needsUpdate=true
grain.wrapS=grain.wrapT=T.RepeatWrapping
farLayer=far.h
layersAt=surveyIndex([[midi,1111,1299,.5],[line,470,-1670,840/1536],[val,-405,-2981,.5],[dent,6236,2936,.5],[hut,-660,2924,.5],[crown,-586,6250,.5],[micro,4300,776,.5],[ice,3900,100,1],[alps,-11000,-11600,8],[far,-36600,-37200,50]])
for(let [k,v] of Object.entries({farTex:far,fn,alps,an,ice,ic,fracture:fract,grain,survey,canopy:valley,granite:crags,aerial,micro,mn,sunMap,iceLights,materials,midi,midiN,midiC,folds}))u[k]={value:v}
u.reach={value:profile.terrain};u.altitude={value:0}
u.wallMap={value:wallMap}
u.wallSun={value:wallSun}
u.west={value:west}
westLayer=west.h
u.mode={value:new V(1,0,0)}
u.snowDay={value:new V(day.cm/45,day.buried,day.fall)}
lighting=sunlight(renderer,scene,camera,u,profile.shadow)
u.windClock={value:0}
const sky=new T.Mesh(new T.SphereGeometry(68000,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:`
varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}
`,fragmentShader:skyShader}))
sky.frustumCulled=false;sky.renderOrder=100;scene.add(sky)
// lighting and haze shared by terrain and structures
const air=`
vec3 sunDir(){return ${sunAim};}
vec3 skyLight(){return mix(vec3(.497,.659,.854),vec3(.344,.415,.619),mode.z);}
vec3 sunLight(){return ${sunTint};}
vec3 airNoise(vec2 p){return texture2D(grain,p).rgb;}
${aerialPerspective('airNoise')}
`
const joints=`
vec2 rnd2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
// granite slabs: x distance to nearest joint, y tone of the slab
vec2 slabs(vec2 p){
 vec2 c=floor(p),f=p-c;float a=9.,b=9.,id=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
 vec2 g=vec2(float(i),float(j)),o=rnd2(c+g);vec2 r=g+o-f;float d=dot(r,r);
 if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d;
 }return vec2(sqrt(b)-sqrt(a),id);
}
`
const shared=`
uniform highp sampler2DArray materials,iceLights;
${trailShader}
${hotelShader}
${chevreShader}
uniform sampler2D folds;
varying vec2 sheetPos;
vec2 windUV(vec2 p){return mat2(.825,.565,-.565,.825)*p/96.;}
uniform sampler2D farTex,fn,alps,an,ice,ic,fracture,survey,canopy,granite,aerial,micro,mn,sunMap,midi,midiN,midiC;
uniform vec3 mode,snowDay;uniform vec4 place;
varying vec3 world;
// The same point measured from the camera. Differences between neighbouring
// pixels a metre away are lost in coordinates counted from the map's origin.
varying vec3 offset;
${snowIllumination}
vec2 iceUV(vec2 p){return (p-vec2(3900.,100.))/2048.;}
vec2 macroUV(vec2 p){return (p-vec2(4300.,776.))/1024.;}
vec2 wallUV(vec2 p){return (p-vec2(300.,-830.))/3072.;}
float wallAmount(vec2 uv){return smoothstep(0.,.03,.5-max(abs(uv.x-.5),abs(uv.y-.5)));}
vec2 westUV(vec2 p){return (p-vec2(352.,1472.))/1024.;}
float westAmount(vec2 p){
 vec2 e=min(p,1.-p);
 return smoothstep(.001,.043,min(e.x,e.y));
}
vec2 midiUV(vec2 p){return (p-place.xy)/place.z;}
vec2 surveyUV(vec2 p){return (p+vec2(2048.,5376.))/vec2(8192.,12288.);}
vec2 farUV(vec2 p){return (p+vec2(36600.,37200.))/76800.;}
bool inside(vec2 p){return max(abs(p.x-.5),abs(p.y-.5))<.5;}
// Drift lobes aligned with the lip of the bench at the icefall. Height
// and its slopes come from the same analytic profiles in both stages.
vec3 lip(vec2 q,float skew,float width,float lengthScale,float amplitude){
 float t=q.y/lengthScale;
 float x=q.x+skew*q.y+.7*t*t+.09*sin(2.4*q.y);
 float w=width*(x<0.?1.:.22);
 float h=amplitude*exp(-x*x/(w*w)-t*t);
 float dx=-2.*x*h/(w*w);
 return vec3(dx,dx*(skew+1.4*t/lengthScale+.216*cos(2.4*q.y))-2.*t*h/lengthScale,h);
}
vec3 cornice(vec2 p){
 vec2 q=p-vec2(5002.,1073.);
 if(dot(q,q)>750.)return vec3(0.);
 return lip(q,.53,1.73,5.1,.49)+lip(q-vec2(4.5,2.4),.62,2.26,6.7,.34)
       +lip(q-vec2(-5.4,-1.7),.33,1.49,3.8,.29)+lip(q-vec2(8.7,-2.5),.44,2.83,6.5,.57);
}
`
Object.assign(u,areaUniforms())
u.pinnacle={value:0};u.time={value:0};u.riverTime={value:0}
// survey insets share three texture slots: every tile and structure uses the one it stands on.
// place: x, z, size in metres, 1 for the granite summit, 1.25 for the snow dome of Mont Blanc and 0 for ordinary ground
const sites=[[midi,midiN,midiC,1111,1299,512,1],[line,lineN,lineC,470,-1670,840,0],[val,valN,valC,-405,-2981,512,0],[dent,dentN,dentC,6236,2936,512,2],[hut,hutN,alpine,-660,2924,192,-1],[crown,crownN,crownC,-586,6250,1024,1.25]].map(([a,b,c,...p])=>({x:p[0],z:p[1],s:p[2],uniforms:{...u,midi:{value:a},midiN:{value:b},midiC:{value:c},place:{value:new T.Vector4(...p)}}}))
const solidVertex=`
 attribute vec4 lit;
 varying vec3 rockNormal;varying vec4 lit4;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   sheetPos=world.xz;rockNormal=normal;lit4=lit;
   offset=world-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const material=(uniforms,solid=false)=>new T.ShaderMaterial({uniforms,defines:solid?{TOWER:1}:{},side:T.DoubleSide,vertexShader:shared+(solid?solidVertex:vertex),fragmentShader:shared+joints+localLight+`

uniform vec4 sector;
#ifdef TOWER
 varying vec3 rockNormal;varying vec4 lit4;
#else
 varying float skirt;
 varying vec3 skiInfo;
 varying vec3 wallSlope;
 varying vec4 wallLight;
#endif
vec3 mapDetail(vec2 p,float sheet){return texture(materials,vec3(p,sheet)).rgb;}
`+snowLight+arveLight+trackLight+`
uniform float riverTime;
// Eight swaths along the routes plus contiguous 50 cm sheets for the two high passes.
float surveyDetail(vec2 p){
 vec2 uv=vec2(0.);
 if(all(lessThan(abs(p-vec2(1392.,1568.)),vec2(512.))))uv=(p-vec2(880.,1056.))/2048.;
 else if(all(lessThan(abs(p-vec2(-560.,3024.)),vec2(512.))))uv=(p-vec2(-1072.,2512.))/2048.+vec2(.5,0.);
 else if(all(lessThan(abs(p-vec2(1024.,-912.)),vec2(512.))))uv=(p-vec2(512.,-1424.))/4096.+vec2(0.,.5);
 else if(all(lessThan(abs(p-vec2(3584.,-4672.)),vec2(512.))))uv=(p-vec2(3072.,-5184.))/4096.+vec2(.25,.5);
 else if(all(lessThan(abs(p-vec2(5120.,-4032.)),vec2(1024.))))uv=(p-vec2(4096.,-5056.))/8192.+vec2(.5,.5);
 else if(all(lessThan(abs(p-vec2(5120.,-1984.)),vec2(1024.))))uv=(p-vec2(4096.,-3008.))/8192.+vec2(.75,.5);
 else if(all(lessThan(abs(p-vec2(-1120.,4768.)),vec2(1024.))))uv=(p-vec2(-2144.,3744.))/8192.+vec2(0.,.75);
 else if(all(lessThan(abs(p-vec2(928.,4768.)),vec2(1024.))))uv=(p-vec2(-96.,3744.))/8192.+vec2(.25,.75);
 else if(all(lessThan(abs(p-vec2(-128.,6816.)),vec2(1024.))))uv=(p-vec2(-1152.,5792.))/8192.+vec2(.5,.75);
 else if(all(lessThan(abs(p-vec2(3008.,1024.)),vec2(1024.))))uv=(p-vec2(1984.,0.))/8192.+vec2(.75,.75);
 else return 0.;
 return texture2D(granite,uv,-.25).a-.502;
}
// Anchor fissures in metres on each wall. Blend the evaluated materials,
// never the coordinates: a tiny change of normal must not slide a joint
// by a fraction of the distance from the origin. Fixed mips for the bend
// keep the crack centreline stable across changes of screen resolution.
vec3 jointsAt(vec2 wall,float px,float spread,float large){
 vec2 bend=(textureLod(materials,vec3(wall/vec2(21.,37.),0.),4.).rg-.5)*5.+vec2(wall.y*.2,0.);
 vec2 s1=slabs((wall+bend)/vec2(5.2,27.)),s2=slabs((wall+bend*.7+31.)/vec2(1.7,7.5));
 float joint=mix(1.,smoothstep(0.,.13+px*.06,s1.x),spread)*mix(1.,smoothstep(0.,.13+px*.12,s2.x),.26*(1.-smoothstep(.3,1.3,px)));
 vec3 outcrop=vec3(joint,s1.y*.65+s2.y*.35,.5);
 if(large>0.){
   vec2 mid=textureLod(materials,vec3(wall/vec2(83.,170.)+.31,0.),3.).rg;
   vec2 s0=slabs((wall+(mid-.5)*26.+vec2(wall.y*.16,0.))/vec2(21.,88.));
   outcrop.xy*=mix(vec2(1.),vec2(mix(.62,1.,smoothstep(0.,.1+px*.02,s0.x)),.72+.56*s0.y),large);
   outcrop.z=mix(.5,s0.y,large);
 }
 return outcrop;
}
void wallSamples(vec3 pos,vec2 weights,out vec4 side,out vec4 front,out vec4 chip){
 vec2 a=vec2(pos.z,-pos.y+.21*pos.z);
 vec2 d=vec2(pos.x,-pos.y-.17*pos.x);
 side=texture(materials,vec3(a,13.));
 front=texture(materials,vec3(d,13.));
 chip=weights.x*texture(materials,vec3(a*4.37+.31,13.))+weights.y*texture(materials,vec3(d*4.37+.31,13.));
}
vec3 grainAt(vec2 p){return mapDetail(p,0.);}
${aerialPerspective('grainAt')}
vec3 triplanar(vec3 p,vec3 n,float sheet){
 vec3 blend=pow(abs(n),vec3(3.));
 blend/=max(.001,dot(blend,vec3(1.)));
 return mapDetail(p.zy,sheet)*blend.x+mapDetail(p.xz,sheet)*blend.y+mapDetail(p.xy,sheet)*blend.z;
}
void main(){
 vec2 p=world.xz,a=localUV(p),i=iceUV(p);
 // Clip the buried back wall of the French portal cut, where the terrain
 // rises through the curved lining. Leave the snow above the crown intact.
 if(p.x> -750. && p.x< -733. && abs(p.y+821.)<6.7 && world.y<1282.6)discard;
 vec3 ray=world-cameraPosition;float dist=length(ray);vec3 v=-ray/dist;
 float nearMix=1.-smoothstep(180.,1780.,dist);
 float etch=surveyDetail(p)*(1.-smoothstep(1700.,5400.,dist));
 vec3 face=normalize(cross(dFdx(offset),dFdy(offset))+vec3(0.,1e-20,0.));
 vec3 trueFace=face;
 if(face.y<0.)face*=-1.;
 float band=0.,depth=0.,argIce=0.;
 vec3 b=mapDetail(farUV(p),4.);
 float light=dot(mode,mapDetail(farUV(p),9.));
 vec3 fr=vec3(0.);
 vec2 area=(p+vec2(6000.,8000.))/18000.;
 vec2 forestUV=(p+vec2(6000.,8000.))/vec2(16384.,12000.);
 vec3 forestShade=texture2D(canopy,forestUV).rgb;
 forestShade*=1.-smoothstep(.475,.5,max(abs(forestUV.x-.5),abs(forestUV.y-.5)));
 float coverage=smoothstep(.002,.045,.5-max(abs(area.x-.5),abs(area.y-.5)));
 float photo=texture2D(aerial,area).r;
 float contrast=photo-texture2D(aerial,area,2.4).r;
 float trees=(1.-smoothstep(1750.,2210.,world.y))*coverage;

 if(inside(a)){
 // The regional map takes over gradually towards the rim of the 8 m map.
 // Its sky visibility is too dark within 880 m of the rim, so that waits longer.
 float edge=.5-max(abs(a.x-.5),abs(a.y-.5)),rim=smoothstep(0.,.05,edge);
 b=mix(b,texture2D(an,a).rgb,vec3(rim,rim,smoothstep(.036,.075,edge)));light=mix(light,dot(mode,texture2D(sunMap,a).rgb),rim);
 if(inside(area)){
 vec3 hq=texture2D(granite,area).rgb;
 // The local Chamonix map contains the same valley shadow as the
 // regional field. Keep its extra contrast for close views only.
 vec2 townEdge=min(p-vec2(-2000.,-5096.),vec2(2096.,-1000.)-p);
 float townAO=smoothstep(0.,260.,min(townEdge.x,townEdge.y))*smoothstep(480.,1830.,dist);
 b=mix(b,vec3(hq.rg,clamp(b.b+(hq.b-.83)*.63*(1.-townAO),.18,1.)),coverage);
 }
 if(inside(i)){
 float edge=smoothstep(.0,.04,.5-max(abs(i.x-.5),abs(i.y-.5)));
 b=mix(b,texture2D(ic,i).rgb,edge);light=mix(light,min(light+.17,dot(mode,texture(iceLights,vec3(i,0.)).rgb)),edge);
 fr=texture2D(fracture,i).rgb*edge;
 fr.r*=smoothstep(.0,.21,i.y)*smoothstep(.0,.14,i.x)*smoothstep(.0,.12,1.-i.y);
 fr.r*=smoothstep(.09,.35,fr.b);
 fr.g*=fr.r;
 photo=mix(photo,fr.b,edge*.65);
 vec2 m=macroUV(sheetPos);
 if(inside(m)){
 float f=smoothstep(.0,.034,.5-max(abs(m.x-.5),abs(m.y-.5)));
 vec3 nearN=texture2D(mn,m).rgb;
 band=f*smoothstep(.03,.63,texture2D(fracture,i).r);
 b=mix(b,nearN,f);
 depth=texture2D(micro,m+.5/2048.).b*19.615;
 light=mix(light,dot(mode,texture(iceLights,vec3(m,1.)).rgb),band);
 fr.g=mix(fr.g,smoothstep(.62,17.,depth),band);
 fr.r=max(fr.r,band);
 }

 }}
 float alpineDetail=0.,shelter=0.,couloirWall=0.,softSnow=0.,hotel=0.;
 float piste=0.,onHill=0.,grooming=0.,fir=0.,canopyEdge=0.;
 #ifndef TOWER
 onHill=skiInfo.z;
 if(onHill>0.){
  // Ski materials use the colour inset's texture unit for normals and
  // canopy masks. Filter at pixel scale even on coarser geometry.
  vec4 mapped=texture2D(midiC,(p-sector.xy+2.)/sector.z,-.24);
  float nearGrid=1.-smoothstep(220.,730.,dist);
  fir=mix(mapped.b,skiInfo.x,nearGrid);
  grooming=mix(mapped.a,skiInfo.y,nearGrid);
  // Preserve the shelf on the coarser mip levels. The neighbouring crowns
  // block skylight on a wooded corner, even in the mountain's shadow.
  float habitat=textureLod(midiC,(p-sector.xy+2.)/sector.z,2.1).b;
  canopyEdge=onHill*habitat;
  float ragged=(mapped.b-habitat)*.052;
  piste=onHill*smoothstep(.14,.27,grooming-ragged);
 }
 // The broader Midi walls sit underneath the 50 cm west and summit surveys.
 // The ski survey records local hollows, while the regional map also
 // measures sky blocked by the surrounding peaks. Use one sky field
 // across distant sector edges. Keep local normals and direct shadows.
 float skyWeight=wallSlope.z*(1.-smoothstep(480.,1830.,dist)*step(.0001,onHill));
 b.rg=mix(b.rg,wallSlope.xy*.5+.502,wallSlope.z);
 b.b=mix(b.b,wallLight.w,skyWeight);
 light=mix(light,dot(mode,wallLight.xyz),wallSlope.z);
 if(onHill>0.){
   vec4 hill=texture2D(midiC,(p-sector.xy+2.)/sector.z,-.24);
   b.rg=mix(b.rg,hill.rg,onHill*smoothstep(220.,780.,dist));
   // The two fractured reaches share the Géant wall material below.
   // Their own relief and snow depth control where it reaches the surface.
   if(p.x>6660.&&p.x<8708.&&p.y< -7296.&&p.y> -8896.){
    vec3 origin=p.x<7684.?vec3(6660.,-8896.,17.):vec3(7684.,-8320.,18.);
    vec2 uv=(p-origin.xy+.5)/1024.;
    if(inside(uv)){
     vec4 iceField=texture(materials,vec3(uv,origin.z));
     argIce=smoothstep(.04,.92,iceField.b)*onHill*(1.-piste);
     b.rg=mix(b.rg,iceField.rg,argIce);
     depth=iceField.a*15.9375;
     fr.r=argIce;
     fr.g=argIce*smoothstep(.6,9.,depth);
    }
   }
   ${pourrieSurvey}
   // One-metre winter normals and shelter in Brévent and Passon close-ups.
   bool passonArea=p.x>6360.&&p.x<8804.&&p.y< -6096.&&p.y> -11200.;
   if(passonArea||(p.x< -1400.&&p.x> -3010.&&p.y< -3356.&&p.y> -6324.)){
    vec3 sheet=passonArea?(p.y< -10176.?vec3(6900.,-11200.,16.):p.y< -8500.?vec3(7780.,-10028.,14.):vec3(6360.,-7120.,15.)):
     p.y> -4358.?vec3(-2912.,-4380.,10.):p.y> -5330.?vec3(-3008.,-5360.,11.):vec3(-2440.,-6324.,12.);
    vec2 uv=p-sheet.xy;
    vec2 edge=min(uv,1024.-uv);
    alpineDetail=onHill*(1.-piste)*smoothstep(2.,24.,min(edge.x,edge.y))*(1.-smoothstep(2600.,4800.,dist));
    // Match tools/couloir.py. Spend half the existing texture rows on
    // the 256 m band around ENSA, including the apron below the rappel.
    if(sheet.z==10.){
     float offset=uv.y-clamp(.67*uv.x+118.,182.,590.);
     couloirWall=alpineDetail*(1.-smoothstep(80.,128.,abs(offset)));
     uv.y=(uv.y+2.*clamp(offset+128.,0.,256.))*(2./3.);
    }
    vec3 surveyN=mapDetail((uv+.5)/1024.,sheet.z);
    b.rg=mix(b.rg,surveyN.rg,.88*alpineDetail);
    if(inHotel(p)&&dist<1100.){
     // Use world-space derivatives across the overlapping page seam.
     vec3 fine=textureGrad(materials,hotelUV(p),dFdx(p)/512.,dFdy(p)/512.).rgb;
     hotel=fine.b*alpineDetail*(1.-smoothstep(480.,1100.,dist));
     b.rg=mix(b.rg,fine.rg,hotel);
    }
    shelter=(surveyN.b-.502)*alpineDetail;
    b.b=clamp(b.b-.28*max(shelter,0.),0.,1.);
   }
 }
 #endif
 // One continuous strip of surveyed granite, debris and snow across
 // the boundary between the Montets sector and the regional grid.
 vec3 page=chevrePage(p);
 if(page.z>=0.&&dist<4200.){
  vec3 field=chevreMask(page);
  float w=field.b*(1.-smoothstep(2200.,4200.,dist));
  vec2 slope=textureLod(materials,vec3((page.xy+.5)/1024.,chevreBase()+page.z),clamp(log2(max(.01,length(fwidth(p)))),0.,3.)).ba;
  b.rg=mix(b.rg,slope,w);
  alpineDetail=max(alpineDetail,w);
  softSnow=w*(1.-smoothstep(70.,210.,dist));
  shelter=mix(shelter,field.g-.502,w);
  b.b=clamp(b.b-.31*max(0.,field.g-.502)*w,0.,1.);
  couloirWall=max(couloirWall,w*(1.-smoothstep(.59,.84,field.r)));
  photo=mix(photo,field.r,w);
  contrast=mix(contrast,(field.r-.5)*.49,w);
 }
 vec4 pathSnow=mottets(p);
 if(pathSnow.b>0.){
  grooming=max(grooming,pathSnow.a);
  piste=max(piste,smoothstep(.15,.26,pathSnow.a));
  // Light the level snow bed independently of the steep hillside.
  vec2 stepX=vec2(2.,0.),decodeM=vec2(6528.,25.5);
  vec2 slopeM=vec2(dot(mottets(p-stepX).rg-mottets(p+stepX).rg,decodeM),
                    dot(mottets(p-stepX.yx).rg-mottets(p+stepX.yx).rg,decodeM));
  b.rg=mix(b.rg,normalize(vec3(slopeM,4.)).xy*.5+.502,pathSnow.b*(1.-smoothstep(220.,650.,dist)));
 }
 float westSide=westAmount(westUV(p));
 if(westSide>0.){
  vec2 q=westUV(p);
  // The Cosmiques and Rond walls get 768 of the 1024 normal rows.
  vec2 slopeUV=vec2(q.x,.5*q.y+clamp(q.y-344./1024.,0.,.5));
  vec4 sunPhoto=texture(materials,vec3(q,8.));
  b=mix(b,mapDetail(slopeUV+.5/1024.,7.),westSide);
  light=mix(light,min(light+.32,dot(mode,sunPhoto.rgb)),westSide);
  photo=mix(photo,sunPhoto.a,westSide);
  contrast=mix(contrast,sunPhoto.a-texture(materials,vec3(q,8.),2.6).a,westSide);
  couloirWall=westSide*smoothstep(1816.,1850.,p.y)*(1.-smoothstep(2280.,2328.,p.y));
 }
 // Aiguille du Midi: 0.5 m relief, sunlight and orthophoto detail
 vec2 mu=midiUV(p);float inset=0.,peak=0.;vec3 tex=vec3(.5,0.,0.);
 if(inside(mu)){
 inset=smoothstep(0.,.07,.5-max(abs(mu.x-.5),abs(mu.y-.5)));peak=inset*clamp(place.w,0.,1.);
 vec2 q=clamp(mu,.001,.999)*vec2(.5,1.);
 b=mix(b,texture2D(midiN,q).rgb,inset);
 light=mix(light,dot(mode,texture2D(midiN,q+vec2(.5,0.)).rgb),inset);
 if(place.w>=0.&&sector.w<=0.){ // The refuge already uses the local aerial survey in surveyDetail.
 tex=texture2D(midiC,mu).rgb;
 float plain=inset-peak;photo=mix(photo,tex.r,plain);contrast=mix(contrast,tex.r-texture2D(midiC,mu,3.5).r,plain);
 }
 }
 vec2 g=(b.rg-.502)*2.;
 vec3 n=normalize(vec3(g.x,sqrt(max(.002,1.-dot(g,g))),g.y));
 vec3 even=n; // the surveyed slope, free of triangle edges
 float up=n.y;
 vec3 big=grainAt(p/4700.);
 // At boot or ski distance, a triangle can span a whole rock. Use
 // the continuous survey field for both illumination and exposure.
 float closeGround=1.-smoothstep(45.,160.,dist);
 n=normalize(mix(n,face,nearMix*mix(.24,.09,peak)*(1.-.85*fr.r)*(1.-closeGround)));
 if(band>.01){
   // The survey normal is free of triangle edges. Only the underside of an
   // overhanging snow lip needs the direction of the mesh itself.
   n=normalize(mix(n,trueFace,band*smoothstep(.02,-.25,trueFace.y)*(1.-smoothstep(50.,220.,dist))));
 }
 float sheer=0.;
 #ifdef TOWER
  n=normalize(rockNormal);
  b.b=lit4.w;light=dot(mode,lit4.xyz);sheer=1.-smoothstep(.42,.66,n.y);
 #endif
 up=n.y;
 vec3 detail=grainAt(p/530.);
 vec2 rockUV=vec2(p.x+p.y*.63,world.y*1.35+p.y*.39-p.x*.21);
 vec3 rock=grainAt(rockUV/vec2(610.,1890.)+big.r*.032);
 vec3 grit=grainAt(rockUV/vec2(173.,345.));
 float cliff=1.-smoothstep(.48,.84,up);
 float rnd=(rock.b-.5)*.8+(big.b-.5)*.7+(detail.b-.5)*.4;
 float snow=smoothstep(.60,.79,up+.48*rnd+.07*n.z+.07*smoothstep(3100.,4400.,world.y));
 float forest=(1.-smoothstep(1680.,2180.,world.y+rnd*650.))*smoothstep(.05,.4,1.-up+rnd*.42);
 float crack=fr.g;
 float forestMask=mix(1.-smoothstep(.15,.43,photo),forestShade.r,1.-smoothstep(550.,2150.,dist));
 float urban=trees*(1.-smoothstep(1200.,1440.,world.y));
 forest=mix(forest,forestMask,trees);
 snow=smoothstep(.59,.83,up+.27*rnd+.12*etch+.07*n.z+.07*smoothstep(3100.,4400.,world.y)+coverage*(photo-.63)*.55);

 vec2 hutOffset=mat2(.914,-.406,.406,.914)*(p-vec2(-563.,3021.));
 float refuge=1.-smoothstep(.42,1.36,length(hutOffset/vec2(18.,43.)));
 float needle=1.-smoothstep(41.,124.,length(p-vec2(1390.,1552.)));
 float outcrop=max(refuge,needle);
 // At arm's length the face normal is constant across a triangle.
 // Use the survey normal for snow cover to avoid square rock cutouts.
 float surfaceUp=mix(abs(face.y),even.y,closeGround);
 float relief=1.-surfaceUp;
 snow*=1.-outcrop*smoothstep(.02,.37,relief+.63*(grit.b-.51)+.33*rnd);
 cliff=max(cliff,outcrop*relief);
 cliff*=1.-fr.r; // walls in the icefall are smooth ice
 // Fade the alpine rock layer out along the icefall and low forests.
 float rockPixel=length(fwidth(world))*1.15;
 float rockNear=(1.-smoothstep(1200.,5000.,dist))*smoothstep(1500.,2100.,world.y)*(1.-fr.r)*(1.-band);
 float rockWeight=max(peak,smoothstep(.12,.55,cliff)*(1.-fr.r)*(1.-band)*(1.-smoothstep(5000.,12000.,dist))*smoothstep(1500.,2100.,world.y+rnd*300.));
 float summitFine=max(peak*(1.-smoothstep(500.,2600.,dist)),rockWeight*(1.-smoothstep(900.,4000.,dist)));
 float lasting=0.;
 // On Mont Blanc a steep side may just as well be snow or glacier ice. The
 // photograph tells rock from snow, so slope alone never exposes stone.
 float dome=place.w>1.1&&place.w<1.5?peak:0.;
 if(peak<1.)tex.rg=mix(vec2(clamp(.5+contrast*1.3,.2,.85),.55*smoothstep(.45,.7,big.g)),tex.rg,peak);
 vec3 crag=vec3(.5);vec2 slab=vec2(1.,.5);
 // Open snow on the dome needs none of the granite below.
 bool stony=dome*tex.b<.97;
 if(!stony)snow=1.;
 // Skip the wall projections where they cannot change the surface.
 // Zero rockWeight means zero peak and no large seam offset. At up >= .85
 // the lower bound on lies (.6926) exceeds the widest snow threshold (.681).
 // Alpine stone still needs the two horizontal samples where cliff is zero.
 else if(rockWeight==0.&&up>=.85&&(alpineDetail==0.||cliff==0.)){
  if(alpineDetail>0.&&rockNear>0.)crag=mix(grainAt(p/23.),grainAt(p/7.),.42);
  snow=mix(snow,1.,rockNear);
 }else if(rockWeight>0.||rockNear>0.){
 // Blend colours and joint masks on two stationary vertical projections.
 float side=smoothstep(.35,.65,abs(even.x)/(abs(even.x)+abs(even.z)+.001));
 vec2 wall=world.xy,otherWall=world.zy;
 #ifdef TOWER
  wall=vec2((p.x-p.y)*.8,world.y);
  side=0.;
 #endif
 vec3 coarseRock=mix(grainAt(wall/vec2(21.,37.)),grainAt(otherWall/vec2(21.,37.)),side);
 vec3 fineRock=mix(grainAt(wall/vec2(7.,12.)),grainAt(otherWall/vec2(7.,12.)),side);
 crag=mix(mix(grainAt(p/23.),coarseRock,cliff),mix(grainAt(p/7.),fineRock,cliff),.42);
 float px=rockPixel;
 float spread=.12+.55*smoothstep(.38,.62,big.b+.5*(crag.g-.5));
 float large=rockWeight*(1.-peak)*(1.-smoothstep(5.,13.,px));
 float fineJoints=smoothstep(.25,.7,cliff)*(1.-smoothstep(1.2,4.,px));
 vec3 seams=vec3(1.,.5,.5);
 if(fineJoints>0.||large>0.){
  if(side<1.)seams=jointsAt(wall,px,spread,large);
  if(side>0.)seams=mix(seams,jointsAt(otherWall,px,spread,large),side);
 }
 slab=mix(vec2(1.,.5),seams.xy,max(fineJoints,large));
 if(peak<1.){
 vec3 mid=mix(grainAt(wall/vec2(83.,170.)+.31),grainAt(otherWall/vec2(83.,170.)+.31),side);
 // Transition to finer grain as the camera approaches.
 rnd=mix(rnd,(crag.b-.5)*.75+(mid.b-.5)*.5+(big.b-.5)*.45,rockWeight*rockNear*(1.-peak));
 // snow lies in gullies and on ledges with a crisp edge
 float lies=up+.1*etch+.07*n.z+.05*smoothstep(3100.,4400.,world.y)+(.24*(crag.b-.5)+.2*(mid.b-.5))*(1.-smoothstep(.72,.88,up))+.1*(seams.z-.5);
 // crevasse walls are ice, not rock: trust white in the photograph and a gentle slope over 70 m
 vec2 wide=(textureLod(granite,area,4.).rg-.502)*2.;
 lies+=coverage*(.38*smoothstep(.74,.93,photo)*smoothstep(.34,.6,up)+.4*smoothstep(.80,.91,sqrt(max(0.,1.-dot(wide,wide))))*smoothstep(.55,.72,photo)-.05);
 snow=mix(snow,smoothstep(.535,.585+min(px,8.)*.012,lies),rockNear*(1.-peak));
 }
 // Dent du Géant. Winter photographs show the north side plastered, flecks on small flat
 // ledges elsewhere, and snow gathered in clefts and between the two summits.
 float plaster=0.,drift=0.;
 if(place.w>1.5&&peak>0.){
 float px=fwidth(world.x)+fwidth(world.y)+fwidth(world.z);
 float shade=smoothstep(-.1,.9,-n.z);
 vec2 l=vec2(wall.x,world.y);l+=(grainAt(l/67.).rg-.5)*9.;
 float patches=grainAt(l/vec2(74.,96.)+.13).b-.5;
 float ledge=(grainAt(l/vec2(31.,13.)).b-.5)+.8*(grainAt(l/vec2(11.,4.3)+.37).b-.5)*(1.-smoothstep(1.5,5.,px));
 drift=smoothstep(-.04,.1,patches+.6*(crag.b-.5)+.12*shade);
 float hold=up*1.35+.31*shade+.55*patches+ledge*mix(.95,.66,shade)+.30*(.72-b.b)+.2*smoothstep(3965.,4008.,world.y)-.13*smoothstep(.2,.8,-n.x)*(1.-shade); // afternoon sun clears the west
 plaster=smoothstep(.555,.60+min(px,6.)*.015,hold)*mix(.88,.97,shade);
 }
 if(sheer>0.){
 // smooth pale slabs broken by leaning cracks and stains
 vec2 w=wall+(textureLod(materials,vec3(wall/61.,0.),5.).rg-.5)*14.;w.x+=w.y*.22;
 vec2 A=slabs(w/vec2(10.,27.)),B=slabs((w+17.)/vec2(3.4,10.));vec3 g1=grainAt(wall/vec2(31.,47.)).rgb,g2=grainAt(wall/vec2(6.3,7.1)).rgb;
 float px=fwidth(wall.x)+fwidth(wall.y),near=1.-smoothstep(.5,2.2,px);
 float cut=smoothstep(0.,.035+px*.05,A.x),cut2=mix(1.,smoothstep(0.,.05+px*.1,B.x),near*step(.55,B.y));
 slab=mix(slab,vec2(mix(.57,1.,cut)*mix(.68,1.,cut2),.4+.22*A.y+.14*B.y+.35*(g1.b-.5)),sheer);
 // wind packs snow into the joints; the open crack stays dark along one edge
 float seam=smoothstep(.02,.05,A.x)*(1.-smoothstep(.09+.10*g2.b,.15+.10*g2.b+px*.05,A.x));
 plaster=max(plaster,.95*seam*drift*(1.-smoothstep(1.5,6.,px)*.5));
 tex.r=mix(tex.r,.5+.35*(g2.b-.5)*near+.4*(g1.r-.5),sheer);tex.g=mix(tex.g,smoothstep(.3,.8,A.y*.5+g1.g*.7),sheer);
 }
 snow=mix(snow,clamp(tex.b*smoothstep(.34,.52,up+.3*(crag.b-.5))+smoothstep(.70,.86,up+.5*(crag.b-.5)+.16*rnd)*.92,0.,1.)*(1.-sheer)+plaster*sheer,peak);
 snow=mix(snow,smoothstep(.38,.62,tex.b+.42*(crag.b-.5)*smoothstep(.02,.3,1.-tex.b)),dome);
 lasting=plaster*peak*(1.-sheer)*smoothstep(.12,.5,cliff);
 }
 #ifndef TOWER
 // At a near-vertical drop the photo at the rim stretches down the wall.
 // Use its real face direction for light and exposure, excluding tile skirts.
 float steep=(1.-smoothstep(.30,.52,surfaceUp+.12*(rock.b-.5)))*(1.-fr.r)*(1.-dome*snow)*step(-.00001,skirt);
 if(steep>0.){
   n=normalize(mix(n,normalize(trueFace+.25*n),steep*.75*(1.-closeGround)));
   b.b=mix(b.b,max(b.b,.55),steep*.6);
   cliff=mix(cliff,1.,steep);snow*=1.-steep*(1.-.5*smoothstep(.62,.78,rock.b+.35*(grit.b-.5)));
   contrast*=1.-steep;photo=mix(photo,.5,steep*.7);
 }
 #endif
 snow=max(snow,lasting); // after the rule above, which works per triangle
 // Winter snow covers the flatter ice that lies bare in the summer photograph.
 float blue=fr.r*smoothstep(.24,.80,1.-up+crack*.7)*.7;
 snow=mix(snow,1.,fr.r);
 // Crevasse walls and ice cliffs show old blue ice under the fresh snow.
 float glace=dome*snow*smoothstep(.40,.62,1.-even.y+.24*(grit.b-.5));
 blue=max(blue,glace*.3);
 b.b=mix(b.b,.45+.55*b.b,glace);
 // Vertical texture coordinates remain in metres down the fracture wall.
 vec3 ribs=vec3(.5);
 float broken=0.,flute=.5,dust=0.,sheet=0.;
 // Seen from afar a side needs a clear step in tone where the snow ends.
 float away=smoothstep(150.,480.,dist);
 if(fr.r>.001&&even.y<.82){
   depth=mix(9.*smoothstep(.2,.6,1.-even.y)+4.*crack,depth,max(band,argIce)); // no surveyed depth outside the patch
   // Clean breaks: pale ice under a thick snow cap and above a snowy foot. On a
   // sheer side a map seen from above smears downwards, so the pattern follows
   // the wall's own direction, and the snow lines use the height of each pixel.
   // The facet direction belongs to the ice, independent of screen mips.
   vec2 side=argIce>0.?even.xz:textureLod(ic,i,1.6).rg-.502;
   vec2 patchUV=macroUV(sheetPos);
   if(inside(patchUV)){
    float rim=smoothstep(.0,.034,.5-max(abs(patchUV.x-.5),abs(patchUV.y-.5)));
    side=mix(side,textureLod(mn,patchUV,2.4).rg-.502,rim);
   }
   // Two continuous planes cut across the glacier. Changing projection
   // at every bend of the wall produces seams down the full height of it.
   vec2 along=vec2(.79,-.613);
   vec2 block=p-vec2(4800.,1300.);
   float crosscut=dot(block,vec2(-along.y,along.x));
   vec2 f=vec2(dot(block,along),world.y);
   f+=vec2(.64*sin(f.y*.38+crosscut*.22),.48*sin(f.x*.23)-.16*crosscut);
   float foot=9.;
   if(band>.99&&dist<1600.){
    vec2 q=macroUV(sheetPos)*2048.;ivec2 c0=ivec2(clamp(q,vec2(0.),vec2(2046.)));vec2 w=clamp(q-vec2(c0),0.,1.);
    const vec3 metres=vec3(6528.,25.5,19.615);
    float crown=mix(mix(dot(texelFetch(micro,c0,0).rgb,metres),dot(texelFetch(micro,c0+ivec2(1,0),0).rgb,metres),w.x),
                    mix(dot(texelFetch(micro,c0+ivec2(0,1),0).rgb,metres),dot(texelFetch(micro,c0+ivec2(1,1),0).rgb,metres),w.x),w.y);
    depth=mix(crown-world.y,depth,smoothstep(1000.,1600.,dist));
    foot=mix(texture2D(fracture,i).g*25.5-depth,9.,smoothstep(1000.,1600.,dist));
   }
   ribs=mapDetail(f/vec2(9.,11.),6.);
   vec3 chips=mapDetail(vec2(crosscut+.38*world.y,f.y+.21*f.x)/vec2(6.8,4.1)+.3,3.);
   // Each wall is broken into flat, angular faces that catch the light differently.
   vec2 plate=slabs((f+vec2(.32*f.y,-.35*f.x)+.57*(chips.rg-.5))/vec2(3.2,2.1));
   flute=.5+.35*(ribs.b-.5)+.35*(chips.b-.5);
   sheet=mix(.34,.5,away)*(plate.y-.5);
   float years=world.y+.9*(chips.r-.5)+.05*p.x-.07*p.y;
   sheet+=(.08*sin(years*2.9)+.06*sin(years*7.1+2.))*(1.-smoothstep(60.,260.,dist));
   sheet-=.26*(1.-smoothstep(.005,.032+.07*rockPixel,plate.x))*(1.-smoothstep(90.,260.,dist));
   float rim=.86+1.6*(chips.b-.5)+.79*(plate.y-.5);
   float wall=smoothstep(.27,.42,1.-even.y);
   float soft=.05+.09*smoothstep(60.,700.,dist)+.4*smoothstep(700.,1600.,dist);
   broken=wall*smoothstep(rim-soft,rim+soft,depth)*smoothstep(.35-soft,.35+soft,foot-.8*(ribs.g-.5))*smoothstep(1.4+.7*away,2.4+.9*away,foot+depth);
   dust=broken*(1.-smoothstep(rim+.1,rim+1.3+chips.r,depth));
   // One steady direction, light and shade for each face, free of vertical streaks.
   float steady=broken*max(band,argIce)*.96;
   n=normalize(mix(n,normalize(vec3(side.x,.34*length(side)+.0001,side.y)),steady));
   if(band>0.)light=mix(light,dot(mode,textureLod(iceLights,vec3(macroUV(sheetPos),1.),2.4).rgb),steady);
   b.b=mix(b.b,max(.42,.98-.035*depth),steady);
   // The old ice fractures across the wall. Add fine fluting in its own
   // vertical plane so the detail does not pull down from the snow cap.
   vec3 cleave=vec3(along.x,0.,along.y)*(ribs.r-.5)+vec3(0.,chips.g-.5,0.);
   n=normalize(n+broken*fr.r*(.32*vec3(plate.y-.5,.6*(fract(plate.y*7.3)-.5),fract(plate.y*3.7)-.5)+.57*cleave));
   blue=mix(blue,broken*.14,fr.r);
   // Light travels through the ice, so even a deep slot is not black.
   b.b=mix(b.b,.36+.64*b.b,fr.r);
 }
 crack*=mix(1.,broken,fr.r);
 forest=mix(forest,fir,onHill)*(1.-piste);
 forestShade.r=mix(forestShade.r,fir,onHill);
 urban*=1.-piste;
 // Deep gullies hold snow while the wind exposes convex ribs.
 if(alpineDetail>0.){
  float bed=even.y+.19*shelter+.065*(grit.b-.5)+.055*(rock.b-.5);
  snow=mix(snow,smoothstep(.50,.66,bed),alpineDetail*.88);
 }
 // At rope distance, project into the walls so vertical drops retain full resolution.
 // The cliff zones are kilometres apart. Select one local origin
 // before the distance fade, keeping the same metre scale on each wall.
 vec3 wallOrigin=p.y>2500.?vec3(-581.,3021.,3072.): // Grands Mulets hut approach
                 p.x>7800.&&p.y< -9000.?vec3(8330.,2940.,-9520.): // Passon
                 p.y < -8000. ? vec3(-120.,2726.,-10754.) : // Col du Belvédère
                 p.x > 2000. ? vec3(7069.,3406.,1717.) :   // Brèche Puiseux
                 p.y>1472. ? vec3(900.,3300.,2060.) :     // Midi west face
                                vec3(-2780.,2360.,-4096.);  // ENSA
 if(hotel>0.)wallOrigin=vec3(-2180.,2400.,-5900.);
 vec3 facePos=world-wallOrigin;
 // Keep the glaciated west face snow-covered where the survey shows ice.
 couloirWall*=1.-westSide*max(inset,smoothstep(.57,.91,photo));
 // Carry the projected rock down the couloir on steep faces only.
 float wallReach=(hotel>0.?hotel:1.-smoothstep(74.,185.,length(facePos)))*(1.-westSide)*(1.-smoothstep(.72,.91,even.y));
 float wallMix=max(wallReach,couloirWall*(1.-smoothstep(.63,.77,even.y)))*(1.-smoothstep(45.,160.,dist));
 // At Brévent the upper cable span looks straight across the crags.
 // Keep the summit separate from the ENSA chute farther down the ridge.
 vec3 breventPos=world-vec3(-2721.,2478.,-4354.);
 float brevent=(1.-smoothstep(116.,201.,length(breventPos)))*smoothstep(2375.,2440.,world.y)
               *(1.-smoothstep(118.,305.,dist))*(1.-smoothstep(.59,.83,even.y));
 wallMix=max(wallMix,brevent);
 vec3 faceNormal=even,faceStone=vec3(0.);
 if(wallMix>0.){
  vec2 weights=pow(abs(even.xz),vec2(4.));
  weights/=max(.0001,weights.x+weights.y);
  // At the transition blend the samples, never the UVs. Changing the
  // projection scale with camera distance would slide the fractures.
  vec4 side=vec4(0.),front=vec4(0.),chip=vec4(0.);
  if(brevent<1.)wallSamples(facePos/8.7,weights,side,front,chip);
  if(brevent>0.){
   vec4 summitSide,summitFront,summitChip;
   wallSamples(breventPos/21.,weights,summitSide,summitFront,summitChip);
   float amount=brevent/wallMix;
   side=mix(side,summitSide,amount);
   front=mix(front,summitFront,amount);
   chip=mix(chip,summitChip,amount);
  }
  vec4 block=weights.x*side+weights.y*front;
  vec3 relief=vec3(weights.y*(front.r-.5),block.g-.5,weights.x*(side.r-.5));
  relief+=.36*vec3(weights.y*(chip.r-.5),chip.g-.5,weights.x*(chip.r-.5));
  faceNormal=normalize(even+2.55*(relief-even*dot(even,relief)));
  float value=clamp(.49+1.15*(block.a-.57)+1.55*(block.b-.91)+.42*(chip.b-.91)+.38*(chip.a-.57)+.38*rnd,.04,.96);
  faceStone=mix(vec3(.115,.13,.16),vec3(.69,.66,.62),value);
  faceStone*=clamp(.83+.51*faceNormal.y,.47,1.31);
  float shelf=even.y+.19*shelter+.27*(faceNormal.y-even.y)+.16*(block.a-.57)+.08*(chip.a-.57);
  snow=mix(snow,smoothstep(.555,.617,shelf),wallMix);
 }
 ${skiCliffs}
 // In the snowy Belvédère scene the apron fills in below the lip.
 // Fade by elevation and cross-slope distance to retain the rocky ribs.
 vec2 chute=p-vec2(-109.9,-10754.1);
 float pack=(1.-smoothstep(66.,145.,length(chute)))*(1.-smoothstep(2743.,2767.,world.y));
 if(pack>0.){
  float bank=abs(dot(chute,vec2(.694,-.72))+5.);
  float bed=even.y+.10*shelter+.046*(grit.b-.5)+.035*(rock.b-.5);
  float limit=mix(.285,.55,smoothstep(14.,42.,bank));
  snow=max(snow,pack*smoothstep(limit-.075,limit+.055,bed));
 }
 snow=mix(snow,1.,piste);
 float wind=0.;
 vec3 driftN=vec3(.5);
 if(dist<850.){
  wind=(1.-smoothstep(320.,845.,dist))*smoothstep(1650.,2500.,world.y)*snow*smoothstep(.39,.92,n.y)*(1.-blue);
 }
 // At close range the visible canopy is geometry. Preserve clearings and
 // allow cold snow under the branches instead of projecting summer trees.
 wind*=.84*(1.-.96*piste)*(1.-fr.r*broken);
 float local=1.-smoothstep(490.,1670.,dist);
 forest*=1.-.86*local;
 snow=mix(snow,max(snow,smoothstep(.56,.82,up)),trees*local);
 float cabinShade=dot(forestShade.gb,vec2(mode.x,mode.y+mode.z));
 float visibilitySun=occlusion(world+vec3(0.,.20,0.));
 float openSun=light;
 light*=min(1.-.75*cabinShade,visibilitySun);
 // Soft contact under boughs and eaves is preserved outside the small shadow map.
 light*=1.-.22*cabinShade*local;
 vec2 roadUV=(p+vec2(2600.,6200.))/vec2(6553.6,4800.);
 float markings=inside(roadUV)?texture2D(canopy,roadUV).a-.502:0.;
 float asphalt=smoothstep(.04,.37,markings);
 float river=smoothstep(.025,.25,-markings);

 // 1 where the near snow light of snow.js takes over from the painted detail
 asphalt*=1.-piste;
 float near=snow*(1.-smoothstep(.3,.75,blue*smoothstep(.06,.30,1.-even.y+crack*1.3)))*(1.-forest)*(1.-asphalt)*(1.-river)*(1.-fr.r*max(broken,smoothstep(.40,.52,1.-even.y)))*smoothstep(.45,.8,even.y)*(1.-smoothstep(400.,700.,dist));
 #ifdef TOWER
 near=0.;
 #endif
 // The painted detail is only read where it still shows.
 if(dist<850.&&near<.998)driftN=mapDetail(windUV(p),5.);
 vec3 powder=vec3(.5),strata=vec3(.5),veins=vec3(.5);
 float crystals=0.;
 if(dist<1450.&&near<.998){
   vec3 surf=world+vec3(big.r*.14,detail.g*.07,big.g*.1);
   vec2 drift=mat2(.825,.565,-.565,.825)*p;
   powder=mapDetail(drift/vec2(15.,10.)+detail.rg*.046,1.);
   powder+=.62*(mapDetail((drift+powder.rg*.135)/vec2(5.8,4.4),1.)-.5);
   if(dist<260.){
    vec3 granules=mapDetail(p/1.94,1.);
    powder+=(granules-.5)*.51*(1.-smoothstep(45.,250.,dist));
    vec3 frost=mapDetail(drift/vec2(.73,.79),1.);
    powder+=(frost-.5)*.51*(1.-smoothstep(2.,16.,dist));
    // Stationary grain, angular glint response and mip filtering keep highlights coherent.
    vec3 halfVector=normalize(v+${sunAim});
    float aligned=dot(normalize(n+vec3(granules.r-.5,.0,granules.g-.5)*2.8),halfVector);
    crystals=smoothstep(.925,.994,aligned)*smoothstep(.52,.67,granules.b)*(1.-smoothstep(4.,26.,dist));
   }
   // The projected wall supplies both the normal and the stone colour.
   if(snow<.999&&couloirWall*wallMix<.999){
    strata=triplanar(surf*vec3(.065,.039,.065),n,2.);
    strata+=.40*(triplanar(surf*.254,n,2.)-.5);
   }
   if(blue>.01){
    veins=triplanar(surf*.103,n,3.);
    vec2 faceUV=vec2(p.x*.68-p.y*.74,world.y);
    veins+=.57*(mapDetail(faceUV/vec2(28.,10.)+veins.rg*.035,3.)-.5);
   }
 }
 veins=mix(veins,ribs,.65*fr.r);
 vec3 fine=mix(strata,powder,snow);
 fine=mix(fine,veins,blue);
 fine=mix(fine,ribs,fr.r*broken);
 vec3 tangent=normalize(cross(n,abs(n.z)<.88?vec3(0.,0.,1.):vec3(1.,0.,0.)));
 vec2 slopeFine=(fine.rg-.502)*nearMix*mix(.94,.31,snow-.31*blue)*(1.-near);
 n=normalize(n+tangent*slopeFine.x+cross(tangent,n)*slopeFine.y);

 vec2 scoured=mat2(.825,-.565,.565,.825)*(driftN.rg-.502);
 vec3 banks=cornice(p);
 vec2 driftSlope=scoured*1.82-banks.xy*.98;
 n=normalize(n+wind*vec3(driftSlope.x,0.,driftSlope.y)*(1.-near));
 // Hollows keep loose powder, open ground is carved by the wind.
 n=normalize(mix(n,even,near));
 // Keep snow cover on the mapped corridor. Only the grooming is buried.
 piste*=1.-snowDay.y;
 vec3 calm=n;
 float carved=smoothstep(.38,.62,big.b*.5+grainAt(p/190.).g*.5),ridgeSun=1.;
 vec2 drifts=vec2(.75+.45*carved,(.05+.12*carved)*(1.-smoothstep(90.,300.,dist)))*mix(.35,1.,smoothstep(1500.,2300.,world.y))*(1.-.78*fr.r);
 drifts*=.83*(1.-.965*piste)*(1.+.22*alpineDetail-.45*shelter);
 float comb=0.,powderHeight=0.;
 if(near>.01){
  vec3 ripples=rippleSlopes(p,dist);
  powderHeight=ripples.z;
  vec2 s=driftSlopes(p,drifts)*.82+ripples.xy*(.61+.28*carved)*(1.-.87*piste)-banks.xy*.98*wind;
  n=normalize(n+vec3(s.x,0.,s.y)*near*(1.-softSnow*mix(.72,.49,carved)));
 }
 // Piste width is a distance field. The tiller's broad passes and fine
 // ridges align with the local run, with an analytic subpixel fade.
 float track=(grooming-.204)*51.;
 vec2 da=dFdx(offset.xz),db=dFdy(offset.xz);
 vec2 dr=vec2(dFdx(track),dFdy(track));
 vec2 dh=vec2(dFdx(offset.y),dFdy(offset.y));
 if(piste>.001&&dist<390.){
  // At junctions the distance to either edge can be nearly constant.
  // Fade the comb out there instead of stretching it into broad stripes.
  float det=da.x*db.y-da.y*db.x;
  vec2 slopeT=vec2(db.y*dr.x-da.y*dr.y,da.x*dr.y-db.x*dr.x)*sign(det)/max(1e-8,abs(det));
  float fade=smoothstep(.43,.88,length(slopeT))*(1.-smoothstep(1.6,2.4,length(slopeT)));
  // The finest grooves disappear first as the viewing angle flattens.
  // Fade each wavelength according to its footprint in screen pixels.
  float px=length(dr);
  float ribs=sin(6.283185*track/.095)*(1.-smoothstep(.17,.36,px/.095))*fade;
  float streaks=(sin(track*15.7+1.7*sin(track*1.9))*(1.-smoothstep(.17,.36,px/.37))
                +.9*sin(track*5.1+2.1*sin(track*.83))*(1.-smoothstep(.17,.36,px/1.1)))*smoothstep(.06,.3,px/.095)*fade;
  float groom=sin(6.283185*track/5.45);
  // Broken ridges, granules and a shallow seam at the edge of a tiller pass.
  // Keep the subtle ambient contrast in shadow when the sun is behind a ridge.
  vec3 grains=mapDetail(p/vec2(4.6,4.1),1.)-.5;
  vec3 rut=grainAt(p/92.)-.5;
  // Repeated traffic wears out the tiller's teeth first. Polished patches
  // and the windrows along their edges retain a different sky response.
  float wear=smoothstep(-.18,.21,rut.r+grains.b*.29+.08*groom);
  float relief=ribs*(1.-.88*wear);
  float pass=pow(.5+.5*groom,14.)*fade;
  vec2 old=vec2(0.);
  if(dist<95.&&fade>0.)old=oldTurns(track,world.y,p,dr,dh,grains.g)*fade*(1.-smoothstep(41.,95.,dist));
  comb=piste*(1.-smoothstep(105.,390.,dist))*(.058*relief+.019*streaks+.018*groom*fade
       -(.054+.05*grains.g)*pass+.16*grains.b+.073*rut.b-.045*wear+old.x);
  vec2 scuff=grains.rg*(.035+.15*wear+.09*pass);
  n=normalize(n+vec3(scuff.x,0.,scuff.y)*piste+vec3(slopeT.x,0.,slopeT.y)*(.04*(relief+.22*streaks)+old.y)*piste);
 }
 // A handful of paired, fading ski impressions on the open snow shelf.
 float tracks=0.;
 vec2 slopeMark=vec2(0.);
 vec2 shelf=p-vec2(5004.,1070.);
 if(dot(shelf,shelf)<2600. && dist<130.){
  float filterWidth=clamp(fwidth(shelf.y)+.3*fwidth(shelf.x),.0,.38);
  float mask=(1.-smoothstep(14.,42.,abs(shelf.x)))*(1.-smoothstep(.055,.32,filterWidth))*wind;
  for(int j=0;j<4;j++){
   float id=float(j),curve=shelf.x*(.126+.018*id)+id*2.15;
   float side=shelf.y-2.85*id+4.8+.12*shelf.x+sin(curve)*(2.2+.22*id)+.028*(powder.b-.5);
   float r=abs(side)-(.17+.027*sin(curve*2.));
   float w=.053+filterWidth*.54;
   float trench=exp(-r*r/(w*w))*mask;
   float edge=exp(-pow(abs(abs(r)-.098)/(.056+.5*filterWidth),2.))*mask;
   slopeMark+=vec2(.12+cos(curve)*(.126+.018*id)*(2.2+.22*id),1.)*sign(side)*sign(r)*(.24*trench-.10*edge);
   tracks+=trench*(.83+.41*powder.b)-.23*edge;
  }
  n=normalize(n-vec3(slopeMark.x,0.,slopeMark.y));
 }
 float cuts=0.;
 if(near>.01&&cutWindow.z>0.)cuts=near*skiRelief(p,dist,piste,da,db,calm,n,comb);
 vec2 slope=(mix(detail.rg-.5,rock.rg-.5,cliff)+.48*(grit.rg-.5))*(1.-.75*rockWeight*rockNear);
 n=normalize(n+vec3(slope.x,0.,slope.y)*(1.-fr.r*broken)*(.096+.86*cliff+.27*blue+.41*forest));
 vec3 sun=${sunAim};
 n=normalize(n+vec3(crag.r-.5,(crag.b-.5)*.5,crag.g-.5)*1.7*summitFine*(1.-.88*snow)*(1.-.6*sheer));
 float bareWall=wallMix*(1.-snow);
 n=normalize(mix(n,faceNormal,bareWall));
 float nd=dot(n,sun);
 float flatSun=dot(calm,sun);
 if(near>.01&&light>.02&&flatSun>.02&&dist<420.){
  vec3 along=sun-calm*flatSun;float run=length(along.xz);
  // The rise is eased, which gives the longer shadows of a low winter sun.
  ridgeSun=mix(1.,driftSun(p,drifts,along.xz/max(run,.001),.68*flatSun/max(run,.12),fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),dist),near*(1.-smoothstep(150.,420.,dist)));
 }
 float ao=clamp(1.16*b.b-.09,.21+.13*rockWeight,1.);
 float lit=light*smoothstep(-.1,.12,nd);
 float rough=clamp(.6+.22*rock.b+.15*cliff-.46*blue+nearMix*(fine.b-.5)*.35,.17,.98);
 float spec=pow(max(0.,dot(n,normalize(sun+v))),mix(160.,9.,rough*rough))*(1.-rough);
 vec3 stone=mix(vec3(.125,.14,.18),vec3(.69,.66,.64),clamp(.4+rnd*1.5+(grit.b-.5)*.87,0.,1.));
 // warm protogine granite with darker cracks
 vec3 granite_=mix(vec3(.37,.375,.40),mix(vec3(.60,.565,.53),vec3(.70,.55,.42),tex.g*.6*smoothstep(.35,.7,big.b+.3*rnd)),clamp(.45+tex.g*.3+rnd*1.1,0.,1.));
 granite_*=(.66+.76*mix(tex.r,.5,cliff*.45))*mix(1.,smoothstep(.2,.56,crag.b)*.6+.55,(.35+.65*summitFine)*(1.-.75*sheer))*slab.x*(.74+.52*slab.y);
 granite_=mix(granite_,vec3(dot(granite_,vec3(.33)))*vec3(1.05,1.01,.96)*1.45+.05,sheer*.6);
 stone=mix(stone,granite_*mix(.86,1.,peak),max(peak,rockWeight*.9));
 stone*=1.+alpineDetail*(.36*(grit.b-.5)+.24*(crag.b-.5))-.19*shelter;
 stone=mix(stone,faceStone,bareWall);
 // Oxidised planes stand proud of darker, water-stained seams. Sample
 // the packed wall cavity and displacement at a larger, metre-locked scale.
 float mineral=cliff*(1.-bareWall)*(1.-snow)*(1.-fr.r)*rockWeight;
 if(mineral>.004){
  vec2 uv=vec2(.74*p.x-.67*p.y,-world.y+.18*p.x);
  vec4 crust=texture(materials,vec3(uv/vec2(71.,116.)+.08*grit.rg,13.));
  float stain=clamp(.65*(crust.a-.57)+1.4*(crust.b-.91)+.26*(slab.y-.5),-.48,.34);
  stone*=1.+mineral*stain*vec3(1.05,.96,.78);
  ao*=1.-mineral*(1.-slab.x)*.22;
 }
 vec3 albedo=mix(stone,vec3(.97,.989,1.)*(.98+.04*detail.b),snow);
 albedo=mix(albedo,vec3(.255,.325,.35)*(.55+detail.b),forest);
 albedo=mix(albedo,vec3(.84,.91,.98)*(.40+.89*photo),urban*(.88-.49*local));
 albedo*=1.+(1.-peak)*coverage*((photo-.63)*(.42-.32*snow)+contrast*.7)*(1.-.88*fr.r);
 albedo=mix(albedo,vec3(.60,.80,.87),blue*(1.-fr.r)*.8);
 if(glace>.001){
  // Pale firn above, bluer where the wall is sheer, in large uneven patches.
  float clear=smoothstep(.48,.85,1.-even.y+.35*(grainAt(vec2(p.x+p.y,world.y*1.6)/61.).b-.5));
  albedo=mix(albedo,mix(vec3(.86,.915,.945),vec3(.66,.785,.855),clear)*(1.+.16*(grit.b-.5)),glace);
 }
 if(fr.r>.001){
  vec3 iceTone=mix(mix(vec3(.75,.825,.855),vec3(.62,.735,.80),away),vec3(.56,.695,.775),smoothstep(1.,15.,depth));
  iceTone*=.97+.54*(flute-.5)+.46*sheet;
  iceTone=mix(iceTone,iceTone*vec3(.88,.84,.80),dust*(.6+.5*away));
  vec3 firn=vec3(.955,.975,.998)*(.985+.03*powder.b);
  albedo=mix(albedo,mix(firn,iceTone,broken),fr.r);
 }
 albedo*=1.+wind*(driftN.b-.5)*.23*(1.-near);

 albedo*=1.+(1.-bareWall)*(fine.b-.5)*nearMix*(.84-.68*snow+.39*blue)*(1.-near)*(1.-fr.r*broken);
 albedo*=1.+(1.-bareWall)*etch*mix(.67,.34,snow)*(1.-.73*peak)*(1.-.8*near)*(1.-fr.r*broken);
 albedo*=1.-local*(.14*cabinShade+.25*forestShade.r);
 albedo=mix(albedo,vec3(.39,.425,.443)*(.97+.21*powder.b+.06*detail.b),asphalt);
 albedo=mix(albedo,vec3(.112,.339,.396)*(.8+.41*detail.b),river);
 if(river>.0&&dist<850.){
  vec3 water=current(albedo,p,riverTime,rockPixel,pow(1.-abs(v.y),3.),light);
  albedo=mix(albedo,water,river*(1.-smoothstep(450.,850.,dist)));
 }
 albedo*=1.-.22*(1.-visibilitySun)*openSun;

 vec3 ambient=mix(vec3(.453,.563,.713),vec3(.344,.415,.619),mode.z)*(.78+.22*n.y)*ao;
 vec3 c=albedo*(ambient+${sunTint}*lit*pow(max(nd,0.),.64));
 // wrapped diffuse and backlit transmission approximate scattering through snow and ice
 float scatter=pow(max(0.,dot(-v,sun)),3.)*.25+.1;
 c+=vec3(.45,.84,1.)*scatter*light*(1.-max(0.,nd))*snow*(.54+blue);
 if(near>.01){
  // Direct irradiance varies with incidence. Normalise micro relief against
  // a wrapped term, avoiding blown highlights near the terminator.
  float key=clamp((nd+.18)/(max(flatSun,0.)+.18),.0,1.42);
  float sunny=snowExposure(light,flatSun);
  vec3 sunTone=snowBeam(),shadeTone=snowShade();
  float beam=sunny*ridgeSun*(.56+.56*sqrt(max(flatSun,0.)))*key*(.85+.15*key);
  // Diffuse sky light also reveals the snow in deep valley shade.
  // Read the same world-space relief as sunlit snow, even with no direct beam.
  float shadeDetail=1.-smoothstep(42.,170.,dist);
  float textureLight=1.;
  if(shadeDetail>.001){
   // The same mips drive light and relief, so hollows stay in register.
   float reliefLight=dot(n-calm,vec3(.62,.44,-.65));
   textureLight+=shadeDetail*clamp(.64*reliefLight+.56*powderHeight*(1.-.84*piste),-.26,.22);
  }
  // Overhanging branches and steep banks also block diffuse sky in shade.
  float skyAccess=mix(.56,1.,ao)*(1.-local*(.16*cabinShade+.19*forestShade.r));
  // Shorter wavelengths reach deeper into the shaded hollows.
  vec3 skyFill=1.+(textureLight-1.)*vec3(1.22,1.,.66);
  vec3 s=shadeTone*(.77+.23*n.y)*skyAccess*skyFill+sunTone*beam;
  // light leaks through the thin crests and tints the edge of each shadow
  s+=mix(vec3(.05,.17,.24),vec3(.22,.07,.12),mode.z)*sunny*(ridgeSun*(1.-ridgeSun)*2.2+.5*(1.-smoothstep(.0,.6,key)));
  // cold sheen towards the horizon, warm towards the sun
  float graze=pow(1.-clamp(dot(calm,v),0.,1.),4.);
  s+=graze*(.08*shadeTone+.23*sunTone*sunny*pow(max(0.,dot(-v,sun)),2.));
  // a touch darker underfoot leaves room for the crystals to shine
  s*=mix(.95-.049*piste*sunny,1.,smoothstep(20.,260.,dist));
  c=mix(c,s,near);
 }
 c+=vec3(1.,.92,.8)*spec*lit*.68*(1.-near);
 c*=1.-crack*mix(.38,.16,fr.r);
 c*=1.-wind*smoothstep(.02,.24,.50-driftN.b)*.195*(1.-near);
 float lee=max(0.,-dot(driftSlope,sun.xz));
 c*=1.-wind*min(1.,lee*2.4)*vec3(.29,.194,.117)*(1.-near);
 c*=1.-wind*(1.-smoothstep(5.,40.,dist))*smoothstep(.04,.44,.51-powder.b)*.12*(1.-near);
 c*=1.-.145*tracks;
 c*=1.+comb;
 c=mix(c,c*vec3(.975,.992,1.016)+vec3(.016,.017,.021),piste);
 // Attenuate skylight at the forest edge. Distant grooming blends into
 // those banks instead of forming a luminous stripe across a dark hillside.
 float rim=1.-smoothstep(.2,4.4,track);
 c*=1.-canopyEdge*(.085*local*fir+piste*(.08+.21*rim+.20*(1.-local)))*vec3(1.,.92,.76);
 c+=vec3(.044,.045,.032)*piste*local*(1.-lit)*(1.-canopyEdge);
 c+=vec3(.86,.95,1.)*crystals*lit*snow*.42*(1.-near)*(1.-fr.r*broken);
 c*=1.-nearMix*max(.0,.48-veins.b)*blue*.65*(1.-fr.r);
 c*=1.-smoothstep(.15,.80,crack)*.09;
 c*=1.-.065*nearMix*pow(1.-up,2.);
 c+=fr.r*vec3(.014,.036,.047)*(.45+.55*up);
 c+=vec3(.01,.05,.058)*blue*light+vec3(.022,.046,.060)*broken*fr.r*(.5+.5*light);
 c+=vec3(.022,.046,.060)*glace*(.5+.5*light);
 // Sky visibility falls off down a slot, with longer wavelength light
 // absorbed sooner. Keep the snow cap white and the deepest ice legible.
 if(fr.r>.001){
  float slot=fr.r*max(broken,smoothstep(.15,.83,crack));
  float extinction=slot*(.13+.34*smoothstep(.2,12.,depth)+.12*(1.-ao));
  c*=1.-extinction*vec3(1.16,.85,.68);
  c+=vec3(.008,.04,.055)*slot*(1.-light);
 }
 c-=max(c-.857,vec3(0.))*.65;
 c*=1.-cuts;
 if(near>.01){
  float windy=dist<240.?near*smoothstep(1900.,2600.,world.y)*smoothstep(4.,16.,dist)*(1.-smoothstep(110.,240.,dist))*(.45+.55*carved):0.;
  if(windy>.01){
   // White on white needs a shadow, so each tongue darkens the ground beside it.
   vec2 blown=spindrift(p)*windy*.77*(1.-piste);
   c*=1.-light*.26*blown.y*vec3(1.,.72,.38);
   c=mix(c,mix(vec3(.90,.94,.99),vec3(.88,.72,.74),mode.z)*(.72+.28*light),blown.x*.62);
  }
  // The sparkle lattice is horizontal. Fade the flashes alone on a
  // foreshortened or near-vertical surface, leaving diffuse light smooth.
  if(dist<170.&&light>0.&&nd>.03){
   float glint=sparkle(p,dist,n,normalize(v+sun))*(1.-smoothstep(70.,170.,dist));
   float footprint=max(length(da),length(db))/max(.002,dist*.0015);
   float shape=smoothstep(.20,.64,abs(trueFace.y))*(.72-.56*smoothstep(2.,6.,footprint));
   c+=vec3(1.,.97,.92)*glint*near*light*ridgeSun*smoothstep(.03,.3,nd)*shape;
  }
 }
 c=atmosphere(c,ray,dist,v,sun);
 // Suspended crystals scatter light and reduce direct contrast.
 c=mix(c,c*vec3(.85,.87,.91)+vec3(.05,.06,.073),snowDay.z);
 c=mix(c,mix(vec3(.74,.805,.875),vec3(.46,.51,.63),mode.z),snowDay.z*.84*(1.-exp(-dist*.00058)));
 gl_FragColor=vec4(c,1.);
}`})
for(const s of sites)s.mat=material(s.uniforms)
{ // Dent du Géant: vertices as x, y, z in centimetres, normal, then morning, afternoon, alpenglow light and sky visibility
 const [nv,nt,x,y,z]=new Int32Array(tower,0,5),g=new T.BufferGeometry(),b=new T.InterleavedBuffer(new Int8Array(tower,20,nv*8),8),l=new T.BufferAttribute(new Uint8Array(tower,20+nv*8,nv*4),4,true)
 const p=new Uint16Array(tower,20+nv*12,nv*3),v=new Float32Array(nv*3);for(let i=0;i<nv*3;i++)v[i]=p[i]/100
 g.setAttribute('position',new T.BufferAttribute(v,3));g.setAttribute('normal',new T.InterleavedBufferAttribute(b,3,0,true));g.setAttribute('lit',l)
 g.setIndex(new T.BufferAttribute(new Uint32Array(tower.slice(20+nv*18+(nv%2)*2)),1))
 const m=new T.Mesh(g,material(sites[3].uniforms,true));m.position.set(x,y,z);scene.add(m)
}
flakes=flurry(scene,camera,u)
snowfall=createSnowfall(scene,camera,profile.compact,(x,z)=>Math.max(height(x,z),resorts.solid(x,z,0)))
eventSite=createSite(scene,camera,height,u,lighting.extra)
summit=station(stationSpec,scene,sites.slice(0,3).map(s=>s.uniforms),air,lighting.extra,cables=>{highLines=midiLines(cables)})
const forest=plant(renderer,scene,camera,u,height,trees,lighting.extra)
const shells=buildings(new Int16Array(village))
protectEye=townCamera(new Int16Array(village),shells)
nights=nightlight(renderer,camera,shells)
bridges(scene,u,lighting.extra,height)
trains=railway(scene,camera,u,lighting.extra)
buses=skiBuses(scene,camera,u,lighting.extra,height)
vehicles=motorway(scene,camera,u,lighting.extra)
const homes=structures(scene,camera,u,village,cells,lighting.extra,shells,height)
resorts=skiValley({tracks:marks,snow:(x,z)=>crowd.snow(x,z,{x,z}),scene,camera,shells,renderer,material,filtering:profile.filtering,base:sites[2].uniforms,extra:lighting.extra,air,draw,still,
 focus(view,hash,direct,lightPreset=0){
   rememberView(hash)
   if(!view){go(0);return}
   if(touring)stopTour()
   active=-1;focusTour('')
   if(!chosenLight)setLighting(lightPreset)
   buttons.forEach(b=>b.classList.remove('on'))
   if(direct||still.matches){fly=0;state=view.slice();draw()}
   else animate(view,1470)
 },
 async ride(data,name,key,enter=false){
   savedArea=location.hash.slice(1)
   rememberView(key)
   films.area=Promise.resolve(data)
   const end=(data.length-1)/10
   areaStages=[[0,name]]
   if(data.park||data.mountain){
    areaStages.push(...data.next,[data.stop,data.destination||'Finish'])
   }else if(data.view){
    const finish=Math.max(end*.72,end-12)
    const changes=(data.next||[]).filter(([at])=>at>4&&at<finish-4).sort((a,b)=>a[0]-b[0])
    if(!changes.length)changes.push([end/2,'Halfway'])
    areaStages.push(...changes,[finish,'Finish'])
   }else areaStages.push([Math.floor(end*.77),'Arrival'])
   await startFlight('area')
   if(enter&&touring&&flight===data&&flight.competition&&!manual)startRide()
 }
})
tiles=clipmap(scene,camera,sites,height,(frustum,reach)=>{forest(frustum,resorts.sectors,reach);homes(frustum,resorts.sectors)},resorts.sectors)
localRoutes=[...breventLines,passon]
const routesToDraw={...routes,'Couloir des Cosmiques':descents['Couloir des Cosmiques'],'Glacier Rond':descents['Glacier Rond'],Approach:descents.Approach,Return:descents.Return}
const draped=[]
// Finer relief arrives square by square. Lay the lines back on the snow each time.
const pendingLines=new Set()
drapedOn=resorts.revision()
redrape=squares=>{
 if(squares!==drapedOn){
  const changed=resorts.sectors.filter((_,k)=>squares[k]!==drapedOn[k])
  for(const entry of draped){
   const {min,max}=entry.geom.boundingBox
   if(changed.some(s=>max.x>=s.x&&max.z>=s.z&&min.x<=s.x+s.w&&min.z<=s.z+s.w))pendingLines.add(entry)
  }
  drapedOn=squares
  crowd.refresh()
 }
 if(!pendingLines.size)return false
 const end=performance.now()+2
 for(const entry of pendingLines){
  pendingLines.delete(entry)
  const {geom,path,lift}=entry;let moved=false
  for(let i=0;i<path.length;i+=3){
   const y=height(path[i],path[i+2])+lift
   if(Math.abs(y-path[i+1])>.05){path[i+1]=y;moved=true}
  }
  if(moved){
   // Keep the existing interleaved buffers and fitted dash distances.
   const {instanceStart:start,instanceEnd:end}=geom.attributes
   for(let j=0;j<start.count;j++){
    start.setY(j,path[3*j+1]);end.setY(j,path[3*j+4])
   }
   start.needsUpdate=true
   geom.computeBoundingBox();geom.computeBoundingSphere()
  }
  if(performance.now()>end)break
 }
 return pendingLines.size>0
}
function drape(pts,step,lift,indices){

 const path=[]
 for(let k=1;k<pts.length;k++){
 if(indices)indices.push(path.length/3)
 let [x,z]=pts[k-1],dx=pts[k][0]-x,dz=pts[k][1]-z,N=Math.ceil(Math.hypot(dx,dz)/step)
 for(let t=0;t<N;t++){let X=x+dx*t/N,Z=z+dz*t/N;path.push(X,height(X,Z)+lift,Z)}
 }
 let [X,Z]=pts.at(-1)
 if(indices)indices.push(path.length/3)
 path.push(X,height(X,Z)+lift,Z)
 const geom=new LineGeometry().setPositions(path)
 geom.lift=lift
 draped.push({geom,path,lift})
 return geom
}
function stroke(geom,color,linewidth,order,opacity=1,pattern){
 const m=new LineMaterial({color,linewidth,transparent:true,opacity,depthWrite:false,dashed:!!pattern,...pattern})
 m.customProgramCacheKey=()=>(pattern&&order>=16?'tour-'+order:'route')+geom.lift
 m.onBeforeCompile=s=>{
  // Up close a line lies on the snow instead of at waist height.
  for(const [name,at] of [['start','instanceStart'],['end','instanceEnd']])
   s.vertexShader=s.vertexShader.replace(`vec4 ${name} = modelViewMatrix * vec4( ${at}, 1.0 );`,
    `vec4 ${name} = modelViewMatrix * vec4( ${at}-vec3(0.,${(geom.lift-.4).toFixed(2)}*(1.-smoothstep(60.,420.,distance(${at},cameraPosition))),0.), 1.0 );`)
  s.vertexShader=s.vertexShader.replace('gl_Position = clip;','clip.z -= 0.00000032 * clip.w + 0.0038;gl_Position = clip;')
  // Match the outline to the ink on tour climbs. Use continuous strokes
  // when the gap is subpixel to avoid shimmer in the overview and in motion.
  if(pattern&&order>=16)s.fragmentShader=s.fragmentShader
   .replace('if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard;', '')
   .replace('if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard;',`
    float cycle=dashSize+gapSize;
    float span=max(.0001,fwidth(vLineDistance));
    float phase=abs(mod(vLineDistance+dashOffset+.5*gapSize,cycle)-.5*cycle)-.5*dashSize;
    float gap=smoothstep(-.55,.55,phase/span)*smoothstep(1.,3.,gapSize/span);`)
   .replace('float alpha = opacity;',`float alpha = opacity*(1.-${order===16?'.68':'1.'}*gap);`)
 }
 const line=new Line2(geom,m)
 line.renderOrder=order
 scene.add(line)
 return line
}
Object.values(routesToDraw).forEach((pts,j)=>{
 // The fourth entry is the mapped Grands Mulets axis. Its fitted sections
 // are drawn below, with different strokes for skiing and travel on foot.
 if(j===3){lines.push([]);return}
 const geom=drape(pts,j>=4?1:3,j>=4?1.8:1.2)
 if(j<6){
  lines.push([stroke(geom,0x132331,5.2,10,.62),stroke(geom,colors[j],3.2,11)])
 }else{
  const outline=stroke(geom,0x132331,5.4,12,.62)
  outline.computeLineDistances()
  lines.push([outline,...[4,5].map(k=>stroke(geom,colors[k],3.2,9+k,1,{dashSize:30,gapSize:34,dashOffset:k===5?32:0}))])
 }
})
// Keep the two shared stretches attached to the original Vallée Blanche
// vertices. The tour can be followed even with the classic overlay disabled.
const classic=routes['Vallée Blanche classique']
winterRidge(scene,u,lighting.extra,height,classic.slice(0,26))
function leg(pts,shared,pattern,turns,id=6,host=0){
 const indices=turns?[]:null
 const geom=drape(pts,shared?3:2,shared?1.2:1.9,indices)
 const outline=stroke(geom,0x132331,5.6,16,.68,pattern)
 if(pattern)outline.computeLineDistances()
 if(turns){
  // Fit whole dash periods to each traverse, centred on both corners.
  // A single continuous line keeps the kick turns legible at all zooms.
  const {instanceDistanceStart:start,instanceDistanceEnd:end}=geom.attributes
  const period=pattern.dashSize+pattern.gapSize
  let base=0
  for(let i=1;i<turns.length;i++){
   const a=indices[turns[i-1]],b=indices[turns[i]]
   const offset=start.getX(a),length=end.getX(b-1)-offset
   const span=period*Math.max(1,Math.round(length/period))
   for(let j=a;j<b;j++){
    start.setX(j,base+span*(start.getX(j)-offset)/length)
    end.setX(j,base+span*(end.getX(j)-offset)/length)
   }
   base+=span
  }
 }
 tourLines.push({id,shared,host,lines:[outline,stroke(geom,colors[id],3.4,17,1,pattern)]})
}
leg(classic.slice(0,periades.enter+1),true)
const toe=periades.turns[0]
leg(periades.glacier.slice(0,toe+1),false)
leg(periades.glacier.slice(toe),false,{dashSize:25,gapSize:9,dashOffset:12.5},periades.turns.map(k=>k-toe))
const crossing=puiseux(periades.crossing)
const rappel={dashSize:2,gapSize:2.5,dashOffset:1}
for(const {points,kind} of crossing)leg(points,false,kind==='rope'?rappel:{dashSize:6,gapSize:9})
leg(periades.descent,false)
leg(classic.slice(periades.rejoin),true)
const patterns={skin:{dashSize:25,gapSize:9,dashOffset:12.5},foot:{dashSize:5,gapSize:8,dashOffset:2.5}}
for(const {points,mode,turns} of mulets)leg(points,false,patterns[mode],turns,3)
patterns.rope=rappel
localRoutes.forEach(({legs},k)=>legs.forEach(({points,kind})=>leg(points,false,patterns[kind],null,9+k)))
tours.forEach((tour,k)=>tour.legs.forEach(({points,mode,turns},j)=>
 leg(points,j===tour.legs.length-1,patterns[mode],turns.length?turns:undefined,7+k,8-k)))
for(const {key,chapters} of tours)tourChapters[key]=chapters
{ // People on the routes. Each group travels one route from end to end.
 const west=descents,[first,second]=tours,ridge={points:classic.slice(0,26),kind:'foot',step:.5}
 // The descent follows its own snow line. Averaging the uphill switchbacks
 // cut across the gaps between them and through the ice below the hut.
 const back=p=>({points:p.points.slice().reverse(),kind:'foot'})
 // Up by way of the hut spur, on foot along the summit ridge and back, then down on skis.
 const mountain=[...mulets.flatMap((p,i)=>i<mulets.length-1&&p.mode==='foot'?[{points:p.points,kind:'foot'},{...back(p),night:[-563,3021]}]:[{points:p.points,kind:p.mode==='link'?undefined:p.mode}]),back(mulets.at(-1)),{points:down}]
 // The two Envers leave the classic line and come back to it.
 const nearest=(line,[x,z])=>line.reduce((k,p,i)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(line[k][0]-x,line[k][1]-z)?i:k,0)
 const moyen=routes['Moyen Envers du Plan'],grand=routes['Grand Envers du Plan']
 const home=[{points:classic.slice(nearest(classic,moyen.at(-1)))}]
 const join=nearest(moyen,grand.at(-1)),tail=moyen.slice(join)
 // The Grand Envers map must still be continuous with the other lines off.
 leg(classic.slice(0,27),true,null,null,2)
 leg(tail,true,null,null,2,1)
 leg(home[0].points,true,null,null,2)
 for(const {points,kind} of exitLegs)leg(points,false,patterns[kind],null,2)
 const lead=line=>{const i=nearest(classic,line[0]);return i>25?[ridge,{points:[...classic.slice(25,i+1),...line]}]:[{points:classic.slice(0,i+1),kind:'foot',step:.5},{points:line}].filter(p=>p.points.length>1)}
 const legs=tour=>tour.legs.map(l=>({points:l.points,kind:l.mode==='ski'?undefined:l.mode}))
 const {width:n}=drifts.image,sheet=pixels(drifts),N=256,k=n/N,soft=new Float32Array(N*N)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)soft[(j/k|0)*N+(i/k|0)]+=sheet[4*(j*n+i)+2]/255/(k*k)
 const drift=(x,z)=>{
  const a=(.825*x-.565*z)/96*N-.5,b=(.565*x+.825*z)/96*N-.5,i=Math.floor(a),j=Math.floor(b),r=a-i,q=b-j
  const h=(i,j)=>soft[(j&N-1)*N+(i&N-1)]
  return ((h(i,j)*(1-r)+h(i+1,j)*r)*(1-q)+(h(i,j+1)*(1-r)+h(i+1,j+1)*r)*q)*2-1
 }
 backTrips=[first,second].map(t=>({legs:legs(t)}))
 grandTrip={legs:[...lead(grand),{points:tail},...home,...exitLegs.map(l=>({...l,glacier:false}))]}
 crowd=tourers({tracks:marks,scene,camera,u,extra:lighting.extra,air,height,lane:resorts.lane,solid:resorts.solid,drift,still,
  topography:{shared,sectors:resorts.sectors},routes:[
  {ids:[0],glacier:true,pieces:[ridge,...requinStop(classic)],lunch:[classic[nearest(classic,[5175,455])]]},
  {ids:[0,6],lunch:[classic[nearest(classic,[3432,3407])]]},
  {ids:[1],glacier:true,pieces:[...lead(moyen),...home],lunch:[moyen[nearest(moyen,[3521,1300])]]},
  {ids:[2],glacier:true,pieces:grandTrip.legs,lunch:[grand[nearest(grand,[2796,951])]]},
  {ids:[3],glacier:true,pieces:mountain,lunch:[[-581,3076,9],[-830,5310],[-1190,6040]]},
  {ids:[4],glacier:true,pieces:[{points:west.Approach,kind:'foot',step:.5},{steep:true,points:west['Couloir des Cosmiques'].concat(west.Return.slice(1))}],lunch:[west['Couloir des Cosmiques'].at(-3)]},
  {ids:[5],glacier:true,pieces:[{points:west.Approach,kind:'foot',step:.5},{points:west['Glacier Rond'].slice(0,west.climb+1),kind:'foot'},{steep:true,points:west['Glacier Rond'].slice(west.climb).concat(west.Return.slice(1))}],lunch:[west['Glacier Rond'].at(-3)]},
  {ids:[4,5],lunch:[west.Return[Math.round(west.Return.length*.6)]]},
  {ids:[6],glacier:true,pieces:[ridge,{points:classicSkiLine(classic,periades.enter+1)},{points:periades.glacier},...crossing,{points:periades.descent},{points:classic.slice(periades.rejoin)}],lunch:[periades.glacier[toe],periades.descent[Math.round(periades.descent.length*.3)]]},
  {ids:[7],pieces:backTrips[0].legs,lunch:[[-972,-10169],[-1397,-10967]]},
  {ids:[8],pieces:backTrips[1].legs,lunch:[[1183,-9865,15],second.legs[2].points[Math.round(second.legs[2].points.length*.62)]]},
  {ids:[7,8],lunch:[[-727,-12141,16]]},
  ...localRoutes.map((route,k)=>({ids:[9+k],glacier:route===passon,pieces:route.legs}))
 ],draw})
}
// Locations in the URL give shared links an immediate, still first frame.
 async function openLocation(){
 const link=location.hash.slice(1)
 const linkedTour=backTours.find(key=>link===key+'-flight')
 const rail=[...railFilms,...busFilms,roadFilm].find(f=>link===f.slug+'-flight')
 const initial=link===rideSlug||link===slug(speedFilm.title)?'pas-de-chevre':link==='tunnel-du-mont-blanc-flight'?'tunnel-du-mont-blanc':rail?rail.slug:linkedTour?slug(closeViews[tourMap[tourRoute[linkedTour]]][0]):link==='grands-mulets-flight'||link==='bosses-ridge'?'grands-mulets':link==='piton-nord-approach'?'piton-nord-station':
  link==='icefall-approach'||link==='panoramic-crossing'?'icefall':link
 const direct=closeViews.findIndex(([title])=>slug(title)===initial)
 const preset=buttons.findIndex(b=>slug(b.dataset.viewKey)===initial)
 ui.locationView(preset,direct)
 if(!initial){active=0;state=views[0].slice()}
 else if(preset>=0){active=preset;state=views[preset].slice()}
 else if(initial&&direct>=0){active=-1;state=detailFrame(direct)}
 buttons.forEach((b,j)=>b.classList.toggle('on',active===j))
 if(!chosenLight)setLighting(detailLight(direct))
 focusTour(tourForView(direct))
 directRoutes(direct)
 resize()
 if(link!==glideSlug&&link!==rideSlug&&link!==cloudRide)$('#load')?.remove()
 if(link==='aiguilles-open')chooseSkier()
 else await resorts.init(link)
 if(link!==location.hash.slice(1))return
 // A shared mountain highlight opens paused on the approach. Consume
 // the jump number once so subsequent skier choices start at the gate.
 const url=new URL(location.href),highlight=url.searchParams.get('air'),air=Number(highlight)
 if(touring&&flight.mountain&&(highlight==='finish'||Number.isInteger(air)&&flight.jumps[air-1])){
  if(playing)toggle()
  progress=Math.max(0,highlight==='finish'?flight.stop-3:flight.jumps[air-1].time-1.35)
  marks.reset();place()
  url.searchParams.delete('air')
  history.replaceState(null,'',url)
 }
 if(link===rideSlug||link===glideSlug||link===cloudRide){
  await pilot(link===cloudRide?cloudFilm.kind:link===rideSlug?speedFilm.kind:'paraglide')
  $('#load')?.remove()
 }else if(link===slug(speedFilm.title))startFlight(speedFilm.kind)
 else if(link===slug(cloudFilm.title))startFlight(cloudFilm.kind)
 else if(link==='flight-over-chamonix')startFlight('paraglide')
 if(link===slug(iceClimbFilm.title))startFlight('iceClimb')
 if(link===slug(nordicFilm.title))startFlight('nordic')
 if(link==='avalanche-rescue')startFlight('avalanche')
 if(link==='glacier-rescue')startFlight('rescue')
 if(rail)startFlight(rail.kind)
 if(link==='tunnel-du-mont-blanc-flight')startFlight(roadFilm.kind,undefined,389)
 if(linkedTour)startFlight(linkedTour)
 const along=link.match(/^(ski|follow)-(.+)$/)
 if(along){
  const aliases={'refuge-du-requin':'vallee-blanche-classique','mont-blanc':'grands-mulets','grand-envers-du-plan':'grand-envers-du-plan-chamonix'}
  const key=aliases[along[2]]??along[2]
  const route=routeInputs.findIndex((_,i)=>slug(routeNames[i])===key)
  if(route>=0)goOuting(route,along[1],undefined,along[2]==='refuge-du-requin'?'requin':undefined)
 }
 if(link==='bosses-ridge')startFlight('mulets',157.5)
 if(link==='grands-mulets-story'){
  const summit=url.searchParams.get('scene')==='summit'
  if(summit){url.searchParams.delete('scene');history.replaceState(null,'',url)}
  goOuting(3,'story',summit?115:undefined)
 }
 if(link==='grands-mulets-flight')startFlight('mulets')
 if(link==='piton-nord-approach')startFlight('tram',79.4)
 if(link==='icefall-approach')startFlight('flight',62.6)
 if(link==='panoramic-crossing')startFlight('flight',75.5)
 }
 // Follow shared views even when the browser reuses the already open tab.
 addEventListener('hashchange',()=>{
  const link=location.hash
  field.dismiss()
  stopTour();fly=0
  if(location.hash!==link)history.replaceState(null,'',location.pathname+location.search+link)
  resorts.clear();openLocation()
 })
 ui.thumbs()
 await openLocation()
}
let corrections,westLayer
function variation(x,z){
 const a=(x+2048)*.5,b=(z+5376)*.5
 if(a<0||a>=4095||b<0||b>=6143)return 0
 const k=(b|0)*4096+(a|0),r=a%1,q=b%1,h=corrections
 return ((h[k]*(1-r)+h[k+1]*r)*(1-q)+(h[k+4096]*(1-r)+h[k+4097]*r)*q-128)/13
}
function height(x,z){
 const h=terraceFloor(x,z,groundHeight(x,z))
 return railHeight(x,z,roadHeight(x,z,trailHeight(x,z,chevreHeight(x,z,resorts?resorts.height(x,z,h):h))))
}
function groundHeight(x,z){
 let inset,alpha=0
 for(const {X,Z,s,n,h} of layersAt(x,z)){
 let a=(x-X)/s,b=(z-Z)/s
 if(a<0||a>=n-1||b<0||b>=n-1)continue
 let k=Math.floor(b)*n+Math.floor(a),r=a%1,q=b%1
 let y=((h[k]*(1-r)+h[k+1]*r)*(1-q)+(h[k+n]*(1-r)+h[k+n+1]*r)*q)*.1+(s===8?variation(x,z):0)
 if(s===8){
  const edge=Math.min(a,b,n-a,n-b)
  if(edge<48){
   const t=farLayer,i=(x+36600)/50,j=(z+37200)/50,k=(j|0)*1536+(i|0),r=i%1,q=j%1
   const far=((t[k]*(1-r)+t[k+1]*r)*(1-q)+(t[k+1536]*(1-r)+t[k+1537]*r)*q)*.1
   y=T.MathUtils.lerp(far,y,T.MathUtils.smoothstep(edge,3.2,48))
  }
 }
 if(s===8&&x>300&&x<3370.5&&z>-830&&z<2240.5){
  const i=(x-300)/1.5,j=(z+830)/1.5
  const w=T.MathUtils.smoothstep(Math.min(i,j,2048-i,2048-j)/2048,0,.03)
  const k=Math.floor(j)*2048+Math.floor(i),r=i%1,q=j%1,h=u.wallMap.value.h
  y=T.MathUtils.lerp(y,((h[k]*(1-r)+h[k+1]*r)*(1-q)+(h[k+2048]*(1-r)+h[k+2049]*r)*q)*.1,w)
 }
 if(s===8&&x>352&&x<1376&&z>1472&&z<2496){
  let i=(x-352)*2,j=(z-1472)*2
  let alphaWest=T.MathUtils.smoothstep(Math.min(i,j,2048-i,2048-j)/2048,.001,.043)
  if(alphaWest>0){
   const k=Math.floor(j)*2048+Math.floor(i),r=i%1,q=j%1,h=westLayer
   y=T.MathUtils.lerp(y,((h[k]*(1-r)+h[k+1]*r)*(1-q)+(h[k+2048]*(1-r)+h[k+2049]*r)*q)*.1,alphaWest)
  }
 }
 if(X===1111||X===470||X===-405||X===6236||X===-660||X===-586){
  alpha=T.MathUtils.smoothstep(Math.min(a,b,n-1-a,n-1-b),0,n*.0664)
  if(alpha===1)return y
  inset=y;continue
 }
 return alpha?T.MathUtils.lerp(y,inset,alpha):y
 }return 1000
}
const routeInputs=[...document.querySelectorAll('#panel input[type=checkbox]')].sort((a,b)=>a.dataset.route-b.dataset.route)
const colors=routeInputs.map(input=>input.closest('label').style.getPropertyValue('--c').trim())
const tourLines=[],tourChapters={}
const tourRoute={mulets:3,tour:6,crochues:7,belvedere:8},backTours=['crochues','belvedere']
const tourMap={0:64,1:63,3:19,4:13,5:14,6:17,7:25,8:27,9:34,10:35,11:36}
const passonSurveys=['montets','balme']
const backSurveys=['berard','brevent'],overviewSurveys=[...backSurveys,'balme']
let tourFocus='',filmKind='',savedArea=''
function syncRoutes(){
 ui.updateRoutes()
 for(const leg of tourLines){
  // Both tours use the same last descent. Draw it once in the focused
  // tour's colour even when both checkboxes are enabled.
  const preferred=leg.id>=7?(tourFocus==='belvedere'?8:7):tourRoute[tourFocus]
  // People on a tour see the snow, not the line on the map.
  const visible=touring?filmKind!=='outing'&&!flight.story&&tourRoute[filmKind]===leg.id:
    routeInputs[leg.id].checked&&(!leg.shared||!routeInputs[leg.host].checked||preferred===leg.id)
  leg.lines.forEach(line=>line.visible=visible&&(touring||!resorts?.active))
 }
 lines.forEach((pair,j)=>{
  if(j<6){
   for(const l of pair)l.visible=routeInputs[j].checked&&!touring&&!resorts?.active
   return
  }
  const c=routeInputs[4].checked,r=routeInputs[5].checked
  pair[0].visible=(c||r)&&!touring&&!resorts?.active
  for(let k=1;k<=2;k++){
   pair[k].visible=(k===1?c:r)&&!touring&&!resorts?.active
   pair[k].material.gapSize=c&&r?34:3
  }
 })
}
const views=[
 [2460,2870,1000,11300,-.18,.388],
 [5120,2520,-510,4370,-.18,.269],
 [4540,2525,1450,480,1.04,.26],
 [-210,3210,3210,8560,-.18,.54],
 [-210,1150,-3100,2780,-.52,.51],
 [1396,3796,1562,255,.72,.13]
]
let state=views[0].slice(),tiles,fly=0,W,H,active=0
const spots=[
 ['Mont Blanc',-74,6762,'4,806 m',3],['Mer de Glace',5420,-1870,'',1],['Aiguille du Midi',1396,1580,'3,842 m',5,30],['Chamonix',-268,-3268,'1,035 m',4],['Grands Mulets',-563,3021,'Refuge · 3,051 m',3],['Séracs du Géant',4930,1150,'Icefall',2],['Plan de l’Aiguille',1078,-950,'Mid-station',3,28],['Les Drus',6461,-3712,'',1],['Téléphérique',-153,-2735,'Valley station',4,24]]
spots.push(['Glacier Rond',1035,1836,'',1,12],['Couloir des Cosmiques',788,2233,'',1,16],['Dent du Géant',6492,3187,'4,013 m',1,14])
spots.push(['Brèche Puiseux',7050,1730,'Tour des Périades',1,32],['Glacier du Mont Mallet',8100,746,'',1],['Glacier de Leschaux',7620,-734,'',1],['Glacier des Périades',6040,1500,'',1])
spots.push(['La Jonction',-534,2270,'',3],['Petit Plateau',-790,4563,'',3],['Grand Plateau',-809,5310,'',3],['Abri Vallot',-1118,6105,'',3],['Arête des Bosses',-681,6574,'',3])
spots.push(['Col des Crochues',-362,-9497,'2,704 m',7],['Col de Bérard',-1500,-10795,'2,460 m',7],['Lac Blanc',1184,-9857,'Refuge · 2,352 m',8],['Col du Belvédère',-93.4,-10716,'2,780 m',8],['Pierre à Bérard',-727,-12141,'Refuge · 1,924 m',7],['Le Buet',3120,-14072,'Station',7])
spots.push(['Col du Passon',8324,-9616,'3,028 m',11],['Grands Montets',6678,-6418,'3,295 m',11],['Le Tour',5390,-12210,'',11],['Glacier d’Argentière',7040,-8470,'',11])
spots.push(['Tunnel du Mont Blanc',-776,-810,'N205',-1,12])
spots.forEach(([name,x,z,sub,id],i)=>{
 let el=document.createElement('button');el.className='spot';el.innerHTML=(i==0||i==2?'<span>△</span> ':'')+name+(sub?'<small>'+sub+'</small>':'')+'<i></i>'
 if(sub)put(el.querySelector('small'),sub)
 el.onclick=()=>{if(id===-1)return visit(56);if(id===11)return visit(i===27?37:i===30?38:36);const dest=[, , ,1,5,2,3,,8,14,13,16,17,17,17,18,20,19,19,19,19,26,25,28,28,tourFocus==='belvedere'?27:25,tourFocus==='belvedere'?27:25][i];dest===undefined?go(id):visit(dest)};$('#spots').append(el)
 if(i>=9&&i<=10){el.classList.add('westLabel');el.style.setProperty('--route',colors[i===9?5:4])}
})
let mode=0,chosenLight=false
const byDay={night:0,dawn:0,name:''}
let sky24=byDay
// A tour has a time of day. The light follows the clock, second by second.
function passTime(hour){
 sky24=daylight(hour,u.mode.value)
 if(sky24.name===passTime.name)return
 passTime.name=sky24.name;put($('#time span'),sky24.name)
}
function setLighting(next){
 mode=next
 if(!u.mode)return
 sky24=byDay;passTime.name='';u.mode.value.set(+(mode===0),+(mode===1),+(mode===2))
 const name=['Morning','Afternoon','Alpenglow'][mode]
 put($('#time span'),name)
 $('#time').className='light'+mode
 put($('#time'),joinLabels(name,'Change lighting'),'title')
}
$('#time').onclick=()=>{chosenLight=true;setLighting((mode+1)%3);draw()}
function labels(){
 if(touring)return
 if(previousMap)return positionLaunches()
 const taken=[]
 ;[...$('#spots').children].forEach((el,j)=>{
 el.hidden=true
 if(resorts?.active||state[3]<300)return
 if(j===15&&(W<720||state[3]<1700))return
 const beyond=backTours.includes(tourFocus)
 const passonView=routeInputs[11].checked&&!tourFocus&&state[2]< -5400&&state[0]>4300
 if(passonView!==(spots[j][4]===11))return
 if(spots[j][4]===-1&&(tourFocus||state[3]>8000))return
 if(!passonView&&((j>=21&&spots[j][4]!==-1)!==beyond||beyond&&!routeInputs[tourRoute[tourFocus]].checked))return
 if(beyond&&(j===21||j===22)&&tourFocus!=='crochues'||beyond&&(j===23||j===24)&&tourFocus!=='belvedere')return
 if(j>=16&&j<21&&(tourFocus!=='mulets'||!routeInputs[3].checked))return
 if(tourFocus==='mulets'&&j<16&&j!==0&&j!==4&&j!==6)return
 if(j>=12&&j<16&&(!routeInputs[6].checked||!tourFocus&&Math.hypot(state[0]-7070,state[2]-400)>2200))return
 if(tourFocus==='tour'&&j<12&&j!==1&&j!==5)return
 if(j===12)el.classList.toggle('tourLabel',tourFocus==='tour')
 if(j===4)el.classList.toggle('hutLabel',tourFocus==='mulets')
 // On the classic overview the line passes just above both glacier pins.
 if(j===1||j===5)el.classList.toggle('belowRoute',location.hash==='#vallee-blanche-classique'&&routeInputs[0].checked)
 if(j>=9&&j<=10&&(state[3]<720||state[3]>3250||Math.hypot(state[0]-882,state[2]-2040)>920||!routeInputs[j===9?5:4].checked))return
 let [,x,z,,,lift=13]=spots[j],p=new V(x,height(x,z)+lift,z),d=p.distanceTo(camera.position),q=p.clone().project(camera)
 let X=(q.x+1)*W/2,Y=(1-q.y)*H/2
 el.disabled=false
 if(Y<145&&X>W-520&&W>740&&j!==0)return
 if(j>=9&&j<=10)X=clamp(X,j===9?69:105,W-(j===9?69:105))
 if(q.z>1||q.z<0||Y<(W<960?126:139)||Y>H-(W<960?155:118)||X<68||X>W-68||taken.some(([a,b])=>Math.abs(X-a)<135&&Math.abs(Y-b)<68)||d<130||d>state[3]*2.4)return
 if(state[3]<1200&&j===5)return
 for(let r=.04;r<.97;r+=.024){
 let pt=p.clone().lerp(camera.position,r)
 if(height(pt.x,pt.z)>pt.y+24)return
 }
 taken.push([X,Y]);el.hidden=false;el.style.left=X+'px';el.style.top=Y+'px'
 })
}
let perfStart=0,flightTimes=[],times=[],prev=0,shadowStart=[0,0],drawn=0
if(debug)document.body.insertAdjacentHTML('beforeend','<output id="metrics" style="position:fixed;z-index:5;left:0;top:82px;background:#10243aaf;font-size:12px;pointer-events:none"></output>')
// All inputs, tour animation and idle effects share this one frame pump.
// A trackpad can send several events before the display presents one image.
let highLines=[]
const sound=soundControl(draw,()=>({
 pilot:touring&&flight.pilot,evening:touring&&flight.evening,
 height,grooming:resorts.lane,night:sky24.night,canopy:u.canopy.value.image,sectors:resorts.sectors,people:crowd.meshes,
 traffic:vehicles.traffic,enclosure:touring&&filmKind===roadFilm.kind?T.MathUtils.smoothstep(progress,392,395):0,
 high:highLines,rail:trains.rail,still:still.matches,compact:profile.compact,rider:crowd.rider
}))
const still=matchMedia('(prefers-reduced-motion: reduce)')
let frameId=0,dirty=false,moveUntil=0,lastPaint=0,ambient=false,streaming=false
let lastStep=0,step=1/60,late=0
function breeze(ground){
 const clear=camera.position.y-ground
 const amount=day.fall?0:(1-T.MathUtils.smoothstep(clear,25,90))*T.MathUtils.smoothstep(camera.position.y,1900,2600)*(still.matches?0:1)
 u.time.value=still.matches?0:performance.now()*.00084%3600
 flakes(amount*.8)
 return amount>.01
}
function schedule(){
 if(!terrainFailed&&!frameId&&tiles&&!document.hidden)frameId=requestAnimationFrame(now=>{
  if(terrainFailed){frameId=0;return}
  try{paint(now)}catch(error){
   terrainError('The 3D view was interrupted.')
   console.error(error)
  }
 })
}
function draw(interactive=false){
 dirty=true
 if(interactive===true)moveUntil=performance.now()+195
 schedule()
}
document.addEventListener('visibilitychange',()=>{
 if(frameId)cancelAnimationFrame(frameId)
 frameId=0;lastStep=0;prev=0;quality?.reset()
 if(!document.hidden)draw()
})
still.addEventListener('change',()=>draw())
function paint(now){
 frameId=0
 if(document.hidden||!tiles)return
 const wasStreaming=streaming,changed=dirty||!!fly||playing||wasStreaming
 const continuous=!!fly||playing
 const moving=continuous||now<moveUntil
 // Wind and distant lift motion do not require a constant high refresh rate.
 const period=quality.level===0?48:32
 if(!changed&&(moving||ambient&&now-lastPaint<period)){
  // Gaps between independent wheel or key events are not slow frames.
  if(moving)quality.reset()
  schedule();return
 }
 dirty=false
 if(fly)fly(now)
 // Capture the interval actually played, excluding scrubber and chapter jumps.
 const frameStart=progress
 if(manual){
  if(playing)skiStep(lastStep?(now-lastStep)*.001:0)
  lastStep=now
 }else if(playing){
  const delta=lastStep?clamp((now-lastStep)*.001,.001,flight.frame?1.4:flight.frameRescue?.14:.05):1/60
  lastStep=now
  // Smooth the camera clock over occasional late frames. A tour keeps real
  // time on slow displays too, so late frames count in full.
  step+=(delta-step)*.24
  late=flight.frame?late+delta-step:0
  const catchUp=late*.1;late-=catchUp
  progress=Math.min(duration,progress+rate*(step+catchUp));place(false)
  if(progress>=duration){if(flight.frame&&!flight.story){progress=0;marks.reset()}else toggle()}
 }
 const phase=moving?'motion':ambient&&!touring?'idle':'still'
 const budget=quality.frame(now,phase,W,H,devicePixelRatio)
 const geometry=changed||!!following&&!touring
 if(renderer.getPixelRatio()!==budget.ratio||renderer.domElement.width!==Math.floor(W*budget.ratio)||renderer.domElement.height!==Math.floor(H*budget.ratio)){
  renderer.setDrawingBufferSize(W,H,budget.ratio)
 }
 if(following&&!touring){
  // Any pan, preset or tour takes the camera back.
  const p=state[0]===following[0]&&state[2]===following[2]&&crowd.where(ui.activity)
  if(p){following=p;for(let i=0;i<3;i++)state[i]=p[i]}else following=null
 }
 const rescue=touring&&flight.frameRescue
 if(rescue){state=rescue(progress,camera,manual?.motion);roll=flight.roll??0}
 const [x,y,z,d,a,e]=state
 if(!rescue)camera.position.set(x+Math.sin(a)*Math.cos(e)*d,y+Math.sin(e)*d,z-Math.cos(a)*Math.cos(e)*d)
 const surfaceY=height(camera.position.x,camera.position.z),own=povView()
 const portrait=portraitShot()
 const lens=portrait?2*1.48*Math.tan(camera.fov*Math.PI/360)/portrait.size:1
 if((!manual||manual.wing)&&camera.zoom!==lens){camera.zoom=lens;camera.updateProjectionMatrix()}
 const kick=manual&&!manual.wing?skiLens(camera,own?manual.motion?.rider:null,flight.competition?Math.min(own?.28:.4,manual.near):manual.near,still.matches,flight.competition&&height):0
 if(own){
  // Eye level on the snow as drawn, looking straight along the film's line.
  // A fallen skier's helmet can descend below the normal crouch.
  const clearance=manual?.motion?.rider?.crash?.hard ? .46 : 1
  const floor=(crowd?crowd.snow(camera.position.x,camera.position.z,camera.position):surfaceY)+clearance
  const up=Math.max(0,floor-camera.position.y)
  camera.position.y+=up
  // Rotate about the eyes, keeping the skier and pole strokes on course.
  // Keep the bottom of the frame above the missing torso. Allow less
  // downward travel when looking sideways toward a sleeve or leaning.
  const side=Math.min(1,Math.abs(lookYaw)/1.35)
  // At a changeover the wearer bends to the bindings. The legs and
  // boots fill the lower frame here, so the lens can follow the hands.
  const bend=crowd?.rider?.tour?.kind==='change'?22*(1-side):0
  const limit=T.MathUtils.degToRad((filmKind==='nordic'?80:filmKind===speedFilm.kind?94:isGlide(filmKind)?96:66)+bend-15*side-camera.fov/2)-Math.abs(roll)*.6
  const base=Math.min(e,limit)
  lookDip=clamp(lookDip,-1.48-base,limit-base)
  const yaw=-a+lookYaw,pitch=grabPitch(camera,kick,-a,base)+lookDip
  camera.lookAt(camera.position.x+Math.sin(yaw)*Math.cos(pitch),camera.position.y-Math.sin(pitch),camera.position.z+Math.cos(yaw)*Math.cos(pitch))
  camera.rotateZ(roll)
  if(filmKind===speedFilm.kind&&flight.rotation)camera.quaternion.premultiply(flight.rotation)
 }else if(!rescue){
  if(touring&&flight.story)camera.position.y=Math.max(camera.position.y,surfaceY+.44)
  else if(!(touring&&filmKind===roadFilm.kind&&progress>=389))camera.position.y=Math.max(camera.position.y,surfaceY+(portrait?.28:Math.min(30,Math.max(2.4,d*.075))))
  // Dip under the fabric like a skier following through the start arch.
  // Limit the effect to the gate so it never pulls down the chase on airs.
  if(touring&&flight.competition){
   const [gx,gz]=flight.competition.start
   const gap=Math.hypot(camera.position.x-gx,camera.position.z-gz)
   const low=1-T.MathUtils.smoothstep(gap,.5,6.6)
   if(low>0){
    // At a convex summit the skier drops out of sight before the
    // lens reaches the arch. Keep the ray to the chest above the roll.
    let floor=surfaceY+1.75
    for(let i=1;i<12;i++){
     const f=i/12,u=x+(camera.position.x-x)*f,v=z+(camera.position.z-z)*f
     floor=Math.max(floor,y+(height(u,v)+.46-y)/f)
    }
    camera.position.y=T.MathUtils.lerp(camera.position.y,floor,low)
   }
  }
  if(!touring&&!following&&!resorts.active)protectEye(camera.position,x,y,z)
  camera.lookAt(x,y,z)
 }
 camera.updateMatrixWorld()
 if(changed)$('#needle').style.transform='rotate('+(Math.PI-a)+'rad)'
 const sceneTime=touring?flightEpoch+(flight.valleyTime?.(progress)??progress)+(manual?.elapsed||0):now*.001
 // On the summit the scene is blocked independently of the tour. Don't
 // reconstruct the approach tracks of every party on the same shelf.
 marks.begin(touring&&!anchor?.tour?.summit,sceneTime,camera.position,touring&&filmKind==='outing'&&doing==='ski')
 if(touring&&filmKind===speedFilm.kind)flight.tracks(marks)
 const effects=resorts.update(state,touring,sceneTime,touring&&!manual&&!flight.frame&&!rescue?cameraFrames()[Math.min(flight.length-1,Math.floor(progress*10)+75)]:null,filmKind,touring?progress/duration:0,changed,
  touring&&busFilms.includes(flight.railFilm)?flight.railFilm.sectors:
  touring&&filmKind==='iceClimb'?['balme']:
  touring&&(filmKind==='nordic'||isGlide(filmKind)||filmKind==='outing'&&tourRoute.outing===2)?['brevent']:
  (touring?filmKind==='outing'&&tourRoute.outing===11:routeInputs[11].checked&&!tourFocus&&!resorts.active)?passonSurveys:
  (touring&&flight.frame?tourRoute.outing>=7:backTours.includes(touring?filmKind:tourFocus))?(touring||d>3000?overviewSurveys:backSurveys):undefined,touring?flight:null,progress)
 const relaying=redrape(resorts.revision())
 streaming=effects.streaming
 if(geometry||streaming){tiles(profile.branches);summit(camera)}
 const filmed=touring?tourRoute[filmKind]:undefined
 const ridgeView=location.hash==="#midi-z"&&!routeInputs.some(input=>input.checked)
 const walking=crowd.update(id=>filmed!==undefined?id===filmed:!resorts.active&&(ridgeView?id<3:routeInputs[id].checked),sceneTime,!!following&&!touring)
 marks.render(renderer)
 const competitionMotion=eventSite.update(sceneTime,manual?.motion?.rider??anchor)
 snowfall.shelter(touring&&filmKind===roadFilm.kind?T.MathUtils.smoothstep(progress,392,395):0)
 const snowMotion=snowfall.update(sceneTime,day.fall,day.wind,still.matches)
 const movingCars=vehicles.update(sceneTime,still.matches,touring&&filmKind===roadFilm.kind&&progress>=394.6)
 const busMotion=buses.update(sceneTime,touring?filmKind:'',progress,location.hash.slice(1),still.matches)
 const trainMotion=trains.update(sceneTime,touring?filmKind:'',progress,location.hash.slice(1),still.matches)
 const refresh=wasStreaming||streaming
 lighting.update(state,touring,Math.max(0,camera.position.y-surfaceY),effects.cast||competitionMotion||crowd.casting||movingCars||busMotion||trainMotion||touring&&!!flight.railFilm,budget.shadowMs,refresh)
 u.windClock.value=still.matches?0:touring?progress+(manual?.elapsed||0):now*.001
 u.riverTime.value=still.matches?0:sceneTime
 const eye=camera.position
 const byRiver=!still.matches&&eye.y<2000&&eye.x>-3450&&eye.x<2400&&Math.abs(eye.x+eye.z+3970)<2170
 ambient=(breeze(surfaceY)||snowMotion||byRiver||effects.animate||walking||movingCars||busMotion||trainMotion)&&!touring
 const nearby=sound(now,camera,surfaceY,touring,playing,!fly&&!moving&&!ambient&&!streaming,touring?rate:1,
  touring&&filmKind==='rescue'?progress:undefined,touring&&filmKind==='avalanche'?progress:undefined,touring&&isGlide(filmKind)?manual?.motion?.time??(progress+(flight.offset||0)):undefined,touring?flight.birds:undefined,isGlide(filmKind)?manual?.motion:undefined,touring?flight.motion:undefined,frameStart,touring&&filmKind==='iceClimb'?progress:undefined,sceneTime,
  touring&&flight.competition?{...flight.competition,rider:manual?.motion?.rider??anchor,remaining:manual?undefined:duration-progress}:null)
 if(nearby&&!touring)ambient=true
 if(changed)labels()
 if(touring&&flight.story&&progress>=34&&progress<52)nights.prepare()
 if(rescue&&flight.clouds)flight.clouds(renderer,scene,camera,still.matches)
 else nights.render(scene,sky24,sky24.night?crowd.lamps():[],sunWay(u.mode.value),profile.msaa?4:0,!!portrait)
 if(rescue)flight.render(renderer)
 lastPaint=now
 const settle=!moving&&((phase==='idle')!==ambient)
 if(dirty||continuous||ambient||streaming||relaying||settle||moving)schedule()
 if(debug){
  drawn++
  const settled=phase==='still'&&!frameId
  const t=performance.now();if(t-prev<500&&prev)times.push(t-prev)
  if(touring&&playing&&prev&&progress>0)flightTimes.push(t-prev)
  prev=t
  if(settled||t-perfStart>700&&times.length>3){
   const f=renderer.info.render
   const parts={trees:0,land:0,lifts:0}
   scene.traverseVisible(obj=>{
    const g=obj.geometry
    if(!g||!obj.isMesh||!obj.layers.test(camera.layers))return
    const n=(g.index?.count||g.attributes.position?.count||0)/3
    if(g.attributes.stem)parts.trees+=n*g.instanceCount
    else if(obj.isInstancedMesh)parts.lifts+=n*obj.count
    else if(obj.material?.uniforms?.reach)parts.land+=n
   })
   const pace=settled?'at rest':Math.round(1000*times.length/times.reduce((a,b)=>a+b,0))+'fps · '+Math.round(Math.max(...times))+' ms max'
   $('#metrics').textContent=pace+' · '+Math.round(f.triangles/1000)+'k / '+f.calls+
    ' · '+phase+' Q'+budget.level+' ×'+budget.ratio.toFixed(2)+' · trees/land/lifts '+Object.values(parts).map(x=>Math.round(x/1000)).join('/')+'k'
   if(touring&&flightTimes.length){
    const sample=flightTimes.slice().sort((a,b)=>a-b)
    $('#metrics').textContent+=' | '+sample.length+' samples · p95 '+sample[Math.floor(.95*sample.length)].toFixed(1)+'ms · >33.4 '+sample.filter(x=>x>33.4).length
   }
   if(flight?.frame)$('#metrics').textContent+=' | eye '+camera.position.toArray().map(Math.round)+' target '+state.slice(0,3).map(Math.round)
   const {fixed,moving}=lighting.passes
   $('#metrics').textContent+=' | shadows '+(moving-shadowStart[0])+' moving / '+(fixed-shadowStart[1])+' fixed / '+drawn+' frames'
   drawn=0
   shadowStart=[moving,fixed]
   perfStart=t;times=[]
  }
 }
}
function resize(){
 // Reframe an untouched map when the phone turns. A user who has
 // panned or zoomed keeps their own camera.
 if(W){
  const view=touring?prior:previousMap?.state??state
  for(let id=0;id<closeViews.length;id++){
   if(!detailFrame(id,W/H).every((v,k)=>Math.abs(view[k]-v)<.001))continue
   if(touring)prior=detailFrame(id)
   else if(previousMap)previousMap.state=detailFrame(id)
   else state=detailFrame(id)
   break
  }
 }
 if(W&&resorts?.active){
  if(touring)prior=resorts.reframeLine(prior)
  else if(previousMap)previousMap.state=resorts.reframeLine(previousMap.state)
  else state=resorts.reframeLine(state)
 }
 if(touring&&flight.railFilm&&Math.abs(W/H-innerWidth/innerHeight)>.001){
  const film=flight.railFilm
  flight=film===roadFilm?roadFlight(height,innerWidth/innerHeight):(busFilms.includes(film)?busFlight:railFlight)(film,height,innerWidth/innerHeight,resorts.solid,protectEye)
  flight.railFilm=film
  place(false)
 }
 W=innerWidth;H=innerHeight
 camera.aspect=W/H;camera.fov=povView()?(W<H?82:74):fieldOfView(W,H)
 if(previousMap)frameLaunches()
 camera.updateProjectionMatrix();draw()
}
let buttons
function slug(str){
 return str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-')
}
function rememberView(label){
 const hash=label?'#'+slug(label):''
 if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash)
}
function animate(end,ms=1050){
 const path=approach(state,end,height),start=performance.now()
 function frame(t){
 const f=clamp((t-start)/ms,0,1)
 state=path(f*f*(3-2*f))
 if(f>=1)fly=0
 }fly=frame;draw()
}
function focusTour(enabled){
 following=null
 tourFocus=enabled
 if(enabled)routeInputs[tourRoute[enabled]].checked=true
 syncRoutes()
}
function directRoutes(i){
 for(const id of [0,1])if(i===tourMap[id])routeInputs[id].checked=true
 if(i===37)routeInputs[11].checked=true
 if(i>=34&&i<=36)routeInputs[i-34+9].checked=true
 if([12,15].includes(i))routeInputs[4].checked=routeInputs[5].checked=true
 else if(i===13||i===14)routeInputs[i===13?4:5].checked=true
 syncRoutes()
}
function routeFocus(id){
 if(resorts?.active)go(0)
 if(id!==null){
  routeInputs.forEach((r,j)=>r.checked=id===j)
  if(id===2)go(1,[3070,2300,-1700,8250,-1.23,.8])
  else visit(tourMap[id])
 }
 syncRoutes();draw()
}
// The launch picker temporarily frames both starts. Keep the original map
// and URL intact, including a skier or lift being followed behind the menu.
let previousMap
const speedStart=speedTrack(0)
const launches=[
 ['paraglide',...planpraz],
 [speedFilm.kind,speedStart.x,speedStart.z]
]
function launchView(open){
 if(open){
  previousMap={state,following,fly}
  fly=0;following=null
  frameLaunches()
 }else if(previousMap){
  ;({state,following,fly}=previousMap)
  previousMap=null
  camera.clearViewOffset()
 }
 draw()
}
function frameLaunches(){
 const box=$('#drawer').getBoundingClientRect()
 const side=box.left<50&&box.right<W*.65
 const left=side?box.right+8:0,top=$('header').getBoundingClientRect().bottom+10
 const bottom=side?H-32:box.top-6
 const width=W-left,space=bottom-top
 // Centre the camera on the midpoint of the two launch coordinates.
 // Shift its projection into the part of the screen clear of the drawer.
 const [[,x,z],[,u,v]]=launches
 const compact=width<370
 const labelSpace=compact ? 144 : width<550 ? 208 : 256
 const span=Math.max(120,Math.min(width*.6,width-labelSpace,space*2.1))
 const focal=H/(2*Math.tan(camera.fov*Math.PI/360))
 const distance=Math.min(42000,Math.max(7400,(u-x)*focal/span))
 const rotation=compact&&space>160 ? .43 : space>width*.65 ? .16 : -.12
 state=[(x+u)/2,(height(x,z)+height(u,v))/2,(z+v)/2,distance,Math.PI+rotation,.88]
 camera.setViewOffset(W,H,-left/2,(H-top-bottom)/2-25,W,H)
}
function positionLaunches(){
 for(const [kind,x,z] of launches){
  const pt=new V(x,height(x,z)+5,z).project(camera)
  const pin=$('[data-launch="'+kind+'"]')
  pin.style.left=(pt.x+1)*W/2+'px'
  pin.style.top=(1-pt.y)*H/2+'px'
 }
}
const ui=atlas({outing:goOuting,go,visit,fly:startFlight,pilot,launchView,views,area:()=>resorts,terrain:groundHeight,changeRoute:routeFocus,routeInputs,chooseSkier})
function visit(j){
 resorts?.clear()
 focusTour(tourForView(j));directRoutes(j);ui.locationView(-1,j)
 if(!chosenLight)setLighting(detailLight(j))
 rememberView(closeViews[j][0]);active=-1
 buttons.forEach(b=>b.classList.remove('on'))
 animate(detailFrame(j),1300)
}

function go(i,frame=views[i]){
 resorts?.clear();ui.locationView(i)
 focusTour('')
 if(!chosenLight)setLighting(0)
 rememberView(i?buttons[i].dataset.viewKey:'')
 active=i;buttons.forEach((b,j)=>b.classList.toggle('on',i===j))
 animate(frame)
}
buttons=[...document.querySelectorAll('#landmarks button')]
function portraitShot(){return touring&&filmKind==='outing'&&!manual&&crowd?.rider?.scene}
function zoom(k){
 fly=0
 // Close-ups start inside the map's minimum orbit. Keep the shot's
 // original radius and head height as the limit when zooming back in.
 const portrait=portraitShot()
 state[3]=clamp(state[3]*k,portrait?framed[3]:4.2,26000)
 if(!portrait&&(active>=0&&active!==5||resorts?.active&&state[3]>160)&&state[3]<2500)
  state[1]=clamp(state[1],height(state[0],state[2]),height(state[0],state[2])+state[3]*.11)
 draw(true)
}
function pan(dx,dy){
 let a=state[4],m=state[3]/H*.87,c=Math.cos(a),s=Math.sin(a)
 state[0]=clamp(state[0]+m*(dx*c+dy*s),-11240,12600)
 state[2]=clamp(state[2]+m*(dx*s-dy*c),-17600,11700)
 state[1]=height(state[0],state[2])+Math.min(90,state[3]*.04)
}
const surface=$('#world'),pointers=new Map()
surface.oncontextmenu=e=>e.preventDefault()
surface.onpointerdown=e=>{fly=0;surface.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)}
surface.onlostpointercapture=e=>pointers.delete(e.pointerId)
surface.onpointermove=e=>{
 const b=pointers.get(e.pointerId);if(!b||!tiles)return
 let dx=e.clientX-b.clientX,dy=e.clientY-b.clientY
 pointers.set(e.pointerId,e)
 if(povView()){
  if(pointers.size===1)look(-dx*.005,dy*.004)
  return
 }
 if(pointers.size===2){
 let o=[...pointers.values()].find(k=>k!==e),dis=t=>Math.max(1,Math.hypot(o.clientX-t.clientX,o.clientY-t.clientY))
 if(!portraitShot())pan(dx*.5,dy*.5)
 zoom(dis(b)/dis(e));return
 }
 if(e.shiftKey||e.buttons===2)pan(dx,dy)
 else{state[4]-=dx*.005;state[5]=clamp(state[5]+dy*.004,.02,1.56)}draw(true)
}
surface.onwheel=e=>{e.preventDefault();if(povView()||previousMap)return;fly=0;zoom(Math.exp(clamp(e.deltaY*.0017,-.31,.31)))}
surface.ondblclick=e=>{
 if(povView())return centerLook()
 let ray=new V(e.clientX/W*2-1,1-e.clientY/H*2,.5).unproject(camera).sub(camera.position).normalize()
 for(let t=10;t<32000;t*=1.008){
 let p=camera.position.clone().addScaledVector(ray,t)
 if(p.y<height(p.x,p.z)){
 animate([clamp(p.x,-11240,12600),height(p.x,p.z),clamp(p.z,-17600,11700),Math.max(18,t*.37),state[4],state[5]],550);break
 }}
}
$('#plus').onclick=()=>zoom(.71);$('#minus').onclick=()=>zoom(1.41)
$('#north').onclick=()=>animate([...state.slice(0,4),Math.PI,state[5]],700)
$('#home').onclick=()=>go(0)
$('#info').onclick=()=>{$('#settings').hidePopover();$('#about').showModal()}
$('#close').onclick=()=>$('#about').close()
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
$('#full').hidden=!document.fullscreenEnabled
$('#names').onclick=()=>{
 const hidden=$('#spots').hidden=!$('#spots').hidden
 $('#names').setAttribute('aria-pressed',String(!hidden));draw()
}
// Visit people on the visible routes, one way of travelling at a time.
$('#meet').onclick=()=>{
 const selected=routeInputs.some(input=>input.checked)
 const p=crowd?.meet(state[0],state[2],id=>!selected||routeInputs[id].checked)
 if(!p)return
 const route=p.ids.find(id=>routeInputs[id].checked)??p.ids[0]
 if(!selected)routeInputs[route].checked=true
 const view=tourMap[route]??-1
 resorts.clear();focusTour(tourForView(view));ui.following(view,route,p.kind)
 rememberView('');active=-1;fly=0
 buttons.forEach(b=>b.classList.remove('on'))
 // Look along the moving party from behind the last skier. At a stop
 // face the group. In both cases favour an unobstructed view.
 const y=height(p.x,p.z),moving=p.slope!==undefined
 const pitch=moving?clamp(.30-p.slope,-.35,.85):.17
 const offset=clamp(.31*W/H,.14,.33)
 const angles=moving?[offset,-offset,offset*.6,-offset*.6,.65,-.65,1,-1]:[.7,-.7,1.2,-1.2,1.9,-1.9,2.6]
 let best
 for(const [i,turn] of angles.entries()){
  const a=(moving?0:Math.PI)-p.yaw-turn
  let clear=Infinity
  for(const t of [.35,.7,1]){
   const d=p.range*t,r=d*Math.cos(pitch)
   clear=Math.min(clear,y+.9+d*Math.sin(pitch)-height(p.x+Math.sin(a)*r,p.z-Math.cos(a)*r))
  }
  const score=Math.min(clear,1.2)-i*.04
  if(!best||score>best.score)best={score,a}
 }
 state=[...crowd.where(),p.range,best.a,pitch]
 following=state.slice(0,3);draw()
}
const field=skierPicker()
function chooseSkier(){
 const current=touring&&flight.competition?.skier
 const view=current?flight.view:'follow'
 const resume=current&&playing
 if(resume)manual?pauseRide():toggle()
 field.open(current,(skier,enter)=>{
  if(current&&current===skier&&enter&&!manual)return startRide()
  if(touring)stopTour()
  resorts.init('brevent-'+view+'-'+skier.id,enter)
 },()=>{
  if(resume&&touring&&!playing)manual?pauseRide():toggle()
  if(location.hash==='#aiguilles-open')rememberView('')
 })
}
const eventHud=createHud(chooseSkier)
const cycleSnow=snowPicker(({cm,buried,fall})=>{
 u.snowDay?.value.set(cm/45,buried,fall)
 if(snowfall)draw(true)
})
addEventListener('keydown',e=>{
 if(field.visible)return
 if(e.target.id==='volume'||e.target.classList.contains('snowPick'))return
 if(e.code==='KeyP'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!$('#about').open){
  if(!e.repeat)cycleSnow()
  return
 }
 if(guide.shortcut(e))return
 if(touring){
  const clean=document.body.classList.contains('cleanFilm')
  if(e.code==='KeyH'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!$('#about').open){
   if(!e.repeat)document.body.classList.toggle('cleanFilm')
   return
  }
  if(clean&&(e.key==='Escape'||e.key==='Tab')){
   document.body.classList.remove('cleanFilm')
   if(e.key==='Escape')return
  }
  if(e.key.toLowerCase()==='v'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
     (e.target===seek||!['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName))&&!$('#about').open){
   switchCamera(povView()?'follow':'ski');return
  }
  if(manual){
   if(e.altKey||e.ctrlKey||e.metaKey)return
   if(e.key==='Escape')leaveRun()
   else if(e.code==='Space'||e.code==='KeyR'){
    e.preventDefault()
    if(!e.repeat)e.code==='Space'?pauseRide():retryRide()
   }
   else if(driveKeys[e.code]){e.preventDefault();if(!manual.wing||manual.nordic)guide.input(0);hold(e.code,driveKeys[e.code],e.repeat)}
   return
  }
  if(povView()&&!['SELECT','INPUT'].includes(e.target.tagName)){
   if(e.code==='KeyR')centerLook()
   if(e.key.startsWith('Arrow')){
    e.preventDefault()
    look(.13*((e.key==='ArrowLeft')-(e.key==='ArrowRight')),.1*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
   }
  }
  if(e.key==='Escape')stopTour()
  if(e.key.toLowerCase()==='n'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
     !['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName)&&!$('#about').open)skipTransition()
  if(e.code==='Space'&& !['SELECT','BUTTON'].includes(e.target.tagName)){e.preventDefault();toggle()}
  return
 }
 if($('#about').open||['INPUT','SELECT'].includes(e.target.tagName)||!$('#drawer').hidden)return
 if(e.key==='+'||e.key==='=')zoom(.8)
 if(e.key==='-')zoom(1.25)
 if(e.key.startsWith('Arrow')){
 state[4]+=(e.key==='ArrowRight')*.12-(e.key==='ArrowLeft')*.12
 state[5]=clamp(state[5]+(e.key==='ArrowUp')*.08-(e.key==='ArrowDown')*.08,.02,1.56);draw(true)
 }
})
addEventListener('resize',resize)
start().catch(error=>{terrainError('Unable to load 3D terrain.');console.error(error)})
let beforeRescue=''
let touring=false,playing=false,progress=0,flightEpoch=0,flight,prior,priorLight,duration=0,rate=1
let beforeTourRate=null
let stages,areaStages,roll=0
// Is a piste being skied through the skier's own eyes?
function povView(){return touring&&flight?.view==='ski'}
const mainFlight=[[0,'Chamonix'],[23,'Montenvers'],[43,'Mer de Glace'],[60,'Séracs du Géant'],[81,'Aiguille du Midi'],[101,'Grands Mulets'],[112,'Mont Blanc']]
const liftFlight=[[0,'Chamonix station'],[11,'Above the forest'],[27,'The pylons'],[46,'Plan de l’Aiguille'],[55,'Upper span'],[75,'Piton Nord'],[88,'Summit terrace']]
const periadesFlight=[[0,'Aiguille du Midi'],[11,'Vallée Blanche'],[34,'Séracs du Géant'],[47,'Salle à Manger'],[52,'Les Périades'],[68,'Brèche Puiseux'],[74,'Rappel'],[78,'Mont Mallet'],[93,'Leschaux'],[117,'Mer de Glace']]
const muletsFlight=[[0,'Plan de l’Aiguille'],[14,'Les Pèlerins'],[27,'Glacier des Bossons'],[38,'La Jonction'],[46,'Montée au refuge'],[62,'Grands Mulets'],[76,'Au-dessus du refuge'],[96,'Petit Plateau'],[114,'Grand Plateau'],[132,'Col du Dôme'],[146,'Abri Vallot'],[154,'Arête des Bosses'],[174,'Mont Blanc']]
let stage=-1
const films={}
const seek=$('#seek'),play=$('#play'),player=$('#player')
function stopTour(){
 guide.dismiss()
 if(isGlide(filmKind))camera.near=.6
 if(!touring)return
 if(filmKind===speedFilm.kind||filmKind==='nordic')camera.near=.6
 if(manual)leaveRun()
 eventSite.set(null);eventHud.set(null)
 flight.release?.()
 if(flight.story)delete films.muletsStory
 if(flight.frameRescue&&location.hash==='#'+slug(flight.title))rememberView(beforeRescue)
 marks.reset()
 if(beforeTourRate!==null){setRate(beforeTourRate);beforeTourRate=null}
 else if(rate===.5)setRate(1)
 $('#skiControls').hidden=true;anchor=null;lookYaw=lookDip=0
 touring=false;playing=false;lastStep=0;moveUntil=0
 if(filmKind==='area'&&/-(ride|ski|follow)-/.test(location.hash))rememberView(savedArea)
 crowd?.ride(null);roll=0;rest(false);awake(false)
 if(filmKind==='outing'||flight.story){crowd.arrive();rememberView(savedOuting);resumeArea?.(savedOuting);resumeArea=null}
 if(location.hash==='#tunnel-du-mont-blanc-flight')rememberView('Tunnel du Mont Blanc')
 if(flight.railFilm&&location.hash==='#'+flight.railFilm.slug+'-flight')rememberView(flight.railFilm.title)
 if(backTours.includes(filmKind)&&location.hash==='#'+filmKind+'-flight')rememberView(closeViews[tourMap[tourRoute[filmKind]]][0])
 if(location.hash==='#grands-mulets-flight'||location.hash==='#grands-mulets-story'||location.hash==='#bosses-ridge')rememberView('Grands Mulets')
 if(location.hash==='#piton-nord-approach')rememberView('Piton Nord station')
 if(location.hash==='#icefall-approach'||location.hash==='#panoramic-crossing')rememberView('Icefall')
 document.body.classList.remove('cinema','cleanFilm')
 setLighting(priorLight);nightfall(0)
 syncRoutes()
 state=prior;resize()
}
// How far the viewer has turned or zoomed away from the chosen camera.
let swing=[0,0,1],framed=null
// The night in the hut passes in a few dark seconds.
let sheet=null,shade=0
function nightfall(dark){
 if(dark===shade)return
 if(!sheet){sheet=document.createElement('div');sheet.id='night';sheet.append(document.createElement('span'));document.body.append(sheet)}
 if(!shade)put(sheet.firstChild,'Grands Mulets hut')
 shade=dark;sheet.style.opacity=dark;sheet.hidden=!dark
}
function accompany(){
 const live=flight.frame(progress,W/H)
 if(!live)return
 if(flight.story&&flight.cut!==live.cut){flight.cut=live.cut;marks.reset();swing=[0,0,1]}
 const [x,y,z,tx,ty,tz]=live.shot,d=Math.hypot(x-tx,y-ty,z-tz)
 if(framed&&flight.view==='follow'){
  swing[0]+=state[4]-framed[4];swing[1]=clamp(swing[1]+state[5]-framed[5],-.3,1.2);swing[2]=clamp(swing[2]*state[3]/framed[3],.55,12)
 }
 if(live.terrace)swing=[clamp(swing[0],-.38,.38),clamp(swing[1],-.08,.4),clamp(swing[2],.85,1.8)]
 if(live.rider?.scene)swing=[0,0,1]
 state=[tx,ty,tz,d*swing[2],Math.atan2(x-tx,tz-z)+swing[0],clamp(Math.asin((y-ty)/d)+swing[1],flight.view==='ski'||flight.story?-1.5:.02,1.5)]
 framed=state.slice();roll=live.roll
 passTime(live.hour)
 nightfall(live.dark||0)
 anchor=live.dark||live.terrace||live.rider?.tour?.line?null:live.rider
 crowd.ride(live.rider&&{...live.rider,skis:flight.skis,woman:flight.woman})
 const scene=live.rider?.scene,activity=scene?scene.roles[scene.who]:live.activity??live.kind
 if(!flight.story&&activity!==doing){doing=activity;put($('#filmName'),doings[doing])}
}
let resumeArea=null,doing='',savedOuting='',lady=Math.random()<.5
// Go on a tour with one skier, from the first step to the last.
async function goOuting(route,view,pausedAt,chapter){
 if(touring)stopTour()
 const name=routeNames[route]
 savedOuting=location.hash.slice(1);if(/^(ski|follow)-/.test(savedOuting))savedOuting=''
 fly=0;resumeArea=resorts.suspend();focusTour('')
 routeInputs[route].checked=true
 const localTrip=route===2?grandTrip:backTrips[route-7]??localRoutes[route-9]
 if(localTrip)await resorts.prepare([],route===11?passonSurveys:route===7||route===8?overviewSurveys:['brevent'])
 const story=view==='story',epoch=performance.now()*.001,woman=story||!lady,trip=crowd.depart(route,epoch,woman,localTrip?.legs,story)
 if(!trip)return
 const start=chapter&&trip.chapters.find(([,kind,activity])=>activity===chapter)?.[0]
 rememberView(story?'grands-mulets-story':view+' '+(start?doings[chapter]:name))
 const solid=route===3?planStation(resorts.solid):resorts.solid
 const film=story?muletsStory(trip,height,crowd.snow,solid):outing(trip,{view,height,solid,snow:crowd.snow})
 film.skis=drawSkis(film.woman=lady=woman);film.epoch=epoch
 tourRoute.outing=route;tourChapters.outing=trip.chapters.map(([t,kind,activity])=>[t,doings[activity??kind],kind])
 swing=[0,0,1];framed=null;doing=''
 const key=story?'muletsStory':'outing'
 if(story)tourRoute.muletsStory=3
 films[key]=Promise.resolve(film)
 await startFlight(key,pausedAt,start)
}
// The story keeps its pause button and pointer while the rest fades.
let resting=0,lock=null
function rest(on){
 clearTimeout(resting);document.body.classList.remove('resting')
 if(on)resting=setTimeout(()=>{
  if(!touring||!playing||player.querySelector(':focus-visible')||$('#eventCard :focus-visible'))return
  if(flight.story&&document.querySelector('header :focus-visible'))return
  document.body.classList.add('resting')
 },3500)
}
const stir=()=>{if(touring&&!manual&&(flight.view||flight.frameRescue||filmKind==='outing'||flight.story))rest(playing)}
for(const type of ['pointermove','pointerdown','keydown','wheel'])addEventListener(type,stir,{passive:true})
async function awake(on){
 if(!on){lock?.release?.().catch(()=>{});lock=null;return}
 if(lock||!navigator.wakeLock||document.hidden)return
 try{
  const got=await navigator.wakeLock.request('screen')
  if(!playing||!touring){got.release().catch(()=>{});return}
  lock=got;got.addEventListener('release',()=>{if(lock===got)lock=null})
 }catch{}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&touring&&playing&&filmKind==='outing')awake(true)})
const clock=t=>{const h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=String(Math.floor(t%60)).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+s:m+':'+s}
function cameraFrames(){return flight.cameraFor?.(flight.view)??flight}
function place(request=true){
 if(flight.frame)accompany()
 else if(!flight.frameRescue){
 const frames=cameraFrames()
 let t=progress*10,i=Math.floor(t),p=frames[i],q=frames[Math.min(i+1,flight.length-1)]
 let a=frames[Math.max(i-1,0)],b=frames[Math.min(i+2,flight.length-1)],f=t-i
 let [x,y,z,tx,ty,tz,tip,sx,sz,yaw,lean,tuck,skid]=p.map((v,k)=>v+.5*f*((q[k]-a[k])+f*(2*a[k]-5*v+4*q[k]-b[k]+f*(3*(v-q[k])+b[k]-a[k]))))
 if(filmKind==='crochues')y+=berardEye(progress)
 let d=Math.hypot(x-tx,y-ty,z-tz)
 state=[tx,ty,tz,d,Math.atan2(x-tx,tz-z),Math.asin((y-ty)/d)]
 roll=tip||0
 if(sx!==undefined){
  const air=flight.air?.(progress)
  let speed=Math.hypot(q[7]-p[7],q[8]-p[8])*10
  // At fractional frames the camera spline can borrow velocity from
  // the next turn. Keep the rider on the checked ballistic line.
  if(flight.mountain&&air?.airborne){
   const j=flight.flights.find(j=>progress>=j.time&&progress<j.time+j.duration)
   if(j){
    speed=j.speed
    const d=speed*(progress-j.time)
    sx=j.x+d*Math.sin(j.yaw);sz=j.z+d*Math.cos(j.yaw)
   }
  }
  anchor={x:sx,z:sz,yaw,speed,lean}
  const slip=flight.slip&&!air?.airborne?flight.slip[i]*(1-f)+(flight.slip[i+1]??0)*f:0
  crowd.ride({x:sx,z:sz,yaw,lean,tuck,skid,slip,speed,air,crash:flight.crash?.(progress),elapsed:progress,flex:flight.flex?.(i,f),skis:flight.skis,woman:flight.woman,look:flight.competition?.skier.look,own:povView(),
   gaze:Math.atan2(tx-x,tz-z),dip:Math.asin((y-ty)/d),roll:-roll})
 }
 }
 if(flight.competition&&!manual)eventHud.update(null,flight.slaps().some(t=>progress>=t&&progress<t+2.25))
 if(flight.view)$('#freeToggle').hidden=!anchor&&!flight.takeOver
 const stamp=clock(progress);if($('#elapsed').textContent!==stamp)$('#elapsed').textContent=stamp
 const current=stages.findLastIndex(([at])=>progress>=at)
 if(current!==stage){
  stage=current;$('#sceneName').value=stage
  // Kick turns are chapter highlights within a climb, not a new activity.
  nextStage=filmKind==='outing'?stages.findIndex(([,name,kind],i)=>i>stage&&kind!=='kick'):-1
  nextTransition.hidden=nextStage<0
  if(nextStage>=0)put(nextTransition.querySelector('strong'),stages[nextStage][1])
 }
 seek.value=progress
 const position=(progress/duration*100).toFixed(3)+'%'
 seek.style.setProperty('--pos',position)
 if(flight.story)play.style.setProperty('--pos',position)
 if(request)draw()
}
let manual=null,anchor=null,lookYaw=0,lookDip=0
function look(dx,dy){
 lookYaw=clamp(lookYaw+dx,-Math.PI,Math.PI)
 lookDip=clamp(lookDip+dy,-1.9,1.9)
 draw(true)
}
function centerLook(){lookYaw=lookDip=0;draw()}
const held=new Map(),driveKeys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'push',KeyW:'push',ArrowDown:'brake',KeyS:'brake',KeyJ:'jump'}
const deck=rideControls(pauseRide,retryRide)
const guide=skiGuide(()=>{
 const who=manual,wasPlaying=playing
 const togglePlayback=()=>manual?pauseRide():toggle()
 if(wasPlaying)togglePlayback()
 return {
  label:wasPlaying?pair('Resume','Reprendre'):pair('Close','Fermer'),
  resume(){if(wasPlaying&&manual===who&&touring&&!playing&&!document.hidden)togglePlayback()}
 }
})
function hold(id,key,repeat=false){
 if(!manual||manual.motion.ended||manual.wing&&!manual.nordic&&key==='jump')return
 if(!playing){
  if(repeat)return
  pauseRide()
 }
 if(key==='jump'&&!repeat)manual.tap=true
 held.set(id,key)
}
const pads=[...document.querySelectorAll('[data-drive]')]
for(const pad of pads){
 const key=pad.dataset.drive
 if(key==='jump'){
  put(pad,pair('Jump','Saut'))
  const hint=pair('Hold and release to jump (J) · Hold Push for a grab','Maintenir et relâcher pour sauter (J) · Maintenir Pousser pour un grab')
  put(pad,hint,'aria-label');put(pad,hint,'title')
  // Slide the jumping thumb upward to add a grab, leaving the other
  // thumb free to steer. Buffer the gesture even between rendered frames.
  let slide
  pad.onpointermove=e=>{
   if(!manual||manual.nordic||slide?.id!==e.pointerId)return
   manual.grabSlide=slide.y-e.clientY>26
  }
  pad.onpointerup=e=>{
   if(!manual||manual.nordic||slide?.id!==e.pointerId)return
   manual.grabTap=manual.grabSlide||slide.y-e.clientY>26
   manual.grabSlide=false;slide=null
  }
  pad.onpointercancel=()=>{if(manual){manual.cancelJump=true;manual.tap=manual.grabSlide=manual.grabTap=false}slide=null}
  pad.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')slide={id:e.pointerId,y:e.clientY}})
  pad.onclick=e=>{if(!e.detail&&manual&&(!manual.wing||manual.nordic)){hold('tap','jump')}}
 }
 const label={left:pair('Turn left','À gauche'),right:pair('Turn right','À droite'),push:pair('↑ Push','↑ Pousser'),brake:pair('↓ Brake','↓ Freiner')}[key]
 if(key==='push'||key==='brake')put(pad,label)
 if(label)put(pad,label,'aria-label')
 pad.onpointerdown=e=>{
  e.preventDefault();pad.setPointerCapture(e.pointerId)
  if(manual&&(!manual.wing||manual.nordic))guide.input(e.pointerType==='mouse'?0:1)
  hold(e.pointerId,key)
 }
 pad.onlostpointercapture=e=>held.delete(e.pointerId)
 pad.oncontextmenu=e=>e.preventDefault()
}
addEventListener('keyup',e=>held.delete(e.code))
function releaseInputs(){
 held.clear()
 if(manual&&playing)pauseRide()
}
addEventListener('blur',releaseInputs)
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseInputs()})
const cameraButtons=document.querySelectorAll('#skiCamera button')
for(const button of cameraButtons)button.onclick=()=>switchCamera(button.dataset.camera)
function switchCamera(view){
 if(!touring||!flight.view||flight.view===view)return
 flight.view=view
 lookYaw=lookDip=0;swing=[0,0,1];framed=null
 const key=location.hash.slice(1)
 rememberView(key.replace(/(^|-)(ski|follow)-/,'$1'+view+'-'))
 if(filmKind==='area')put($('#filmName'),povView()?'Ski 1st person':'Ski 3rd person')
 resize()
 if(manual)skiStep(0)
 else place()
 skiControls()
}
function skiControls(){
 $('#skiControls').hidden=!flight.view
 const nordic=filmKind==='nordic'
 guide.visible(!!flight.view&&(!flight.takeOver||nordic),manual,nordic,flight.mountain,flight.competition)
 $('#centerLook').hidden=!povView()
 put($('#centerLook'),manual?pair('Recenter','Recentrer'):pair('Drag to look around · R to recenter','Glisser pour regarder · R pour recentrer'),'title')
 put($('#skiCamera'),flight.takeOver&&!nordic?pair('Flight camera','Caméra de vol'):'Ski camera','aria-label')
 for(const button of cameraButtons){
  const own=button.dataset.camera==='ski'
  put(button,flight.takeOver?(own?'1st person':'3rd person'):(own?'Ski 1st person':'Ski 3rd person'),'aria-label')
  button.setAttribute('aria-pressed',String(button.dataset.camera===flight.view))
 }
 $('#steer').hidden=!manual
 $('#velocity').hidden=!manual
 deck.show(manual)
 document.body.classList.toggle('manual',!!manual)
 put($('#freeToggle'),nordic?(manual?pair('Back to film','Retour au film'):pair('Ski the loop','Skier la boucle')):flight.takeOver?
  manual?pair('Back to film','Retour au film'):pair('Freeride','Vol libre'):
  manual?pair('Back to route','Retour au parcours'):flight.competition?pair('Enter event','Participer'):pair('Free skiing','Ski libre'))
}
put($('#centerLook span'),pair('Recenter','Recentrer'))
put($('#centerLook'),pair('Recenter','Recentrer'),'aria-label')
$('#centerLook').onclick=centerLook
$('#freeToggle').onclick=()=>manual?leaveRun():startRide()
function controllers(){
 // Embedded viewers may block access to the Gamepad API.
 try{return navigator.getGamepads?.()||[]}catch{return []}
}
// A paused skier has no animation loop. Read only the controller buttons
// while paused, so Menu can resume a run without waking the renderer.
function watchSkiPad(ride){
 const read=skiButtons()
 let frame=0
 function poll(){
  frame=0
  if(manual!==ride)return
  const pad=standardPad(controllers())
  const action=read(pad)
  if(!pad)return
  frame=requestAnimationFrame(poll)
  if(!action||!document.hasFocus()||$('#about').open)return
  guide.input(2)
  if(field.visible||guide.command(action))return
  if(action==='pause')pauseRide()
  if(action==='retry')retryRide()
  if(action==='camera')switchCamera(povView()?'follow':'ski')
  if(action==='back')leaveRun()
 }
 function connected(){if(!frame)poll()}
 addEventListener('gamepadconnected',connected)
 ride.dropPad=()=>{
  removeEventListener('gamepadconnected',connected)
  if(frame)cancelAnimationFrame(frame)
 }
 poll()
}
function startRide(){
 if(flight.competition){progress=0;place(false)}
 const wing=!!flight.takeOver
 if(!wing&&!anchor)return
 manual={wing,nordic:filmKind==='nordic',playing,rate,view:flight.view,near:camera.near,start:wing?progress:skiCheckpoint(anchor,height)}
 if(manual.nordic)watchSkiPad(manual)
 else if(wing)rememberView(filmKind===cloudFilm.kind?cloudRide:isGlide(filmKind)?glideSlug:rideSlug)
 else {
  watchSkiPad(manual)
  manual.course=flight.course(progress)
  manual.start.mountain=flight.mountain
  manual.start.gear=skis[flight.skis]
 }
 retryRide()
}
function retryRide(){
 if(flight.competition)eventHud.reset()
 held.clear();marks.reset()
 manual.tap=manual.cancelJump=manual.grabSlide=manual.grabTap=false
 manual.controller=skiInput()
 if(!manual.wing){
  manual.bearing=skiBearing(manual.course)
  manual.back=manual.chase=undefined
 }
 manual.advance=manual.wing?flight.takeOver(manual.start,resorts.skiSolid):
  freeRun(manual.start,height,courseObstacles(flight.competition,resorts.skiSolid.skier,height),(x,z)=>crowd.snow(x,z,{x,z}),resorts.lane,resorts.rails)
 playing=true;rate=1;lastStep=0
 rest(false);awake(true);centerLook();skiControls();skiStep(0)
}
addEventListener('pointerdown',e=>{if(e.pointerType==='touch')document.body.classList.remove('cleanFilm')})
function pauseRide(){
 if(manual.motion.ended)return retryRide()
 playing=!playing;lastStep=0
 manual.cancelJump=true;manual.tap=manual.grabSlide=manual.grabTap=false
 held.clear();awake(playing);skiStep(0);draw()
}
function skiStep(dt){
 const keys={}
 for(const key of held.values())keys[key]=true
 if((!manual.wing||manual.nordic)&&playing&&dt>0){
  if(manual.controller(keys,controllers()))guide.input(2)
  if(manual.tap){keys.jump=true;manual.tap=false}
  if(manual.grabSlide||manual.grabTap){keys.push=true;manual.grabTap=false}
 }
 for(const pad of pads)pad.classList.toggle('active',!!keys[pad.dataset.drive])
 if(manual.cancelJump){keys.cancelJump=true;manual.cancelJump=false}
 if(dt)held.delete('tap')
 const run=manual.advance(dt,keys)
 manual.motion=run
 manual.elapsed=run.elapsed
 if(flight.competition)eventHud.update(manual)
 const pace=manual.wing?run.speed:run.rider.speed
 const speed=manual.wing&&run.ended?Math.round(run.distance)+' m':Math.round(pace*3.6)+' km/h'
 if($('#velocity').textContent!==speed)$('#velocity').textContent=speed
 if(run.ended&&playing){
  playing=false;held.clear();awake(false)
  for(const pad of pads)pad.classList.remove('active')
 }
 if(!manual.wing)run.direction=manual.bearing(run.rider)
 deck.update(run,playing)
 if(manual.wing)return
 const checkLip=flight.competition&&!run.rider.crash&&!run.rider.air?.airborne&&
  (!playing||keys.jump&&run.rider.load>=.99&&!keys.brake&&!keys.left&&!keys.right&&!keys.push)
 guide.update(run,keys,playing,checkLip?manual.advance.dropAhead(!playing):undefined)
 const {x,z,view:yaw,crash}=run.rider
 state=run.state;roll=-run.rider.roll
 if(!povView()){
  // Follow the same free skier, lifting the camera over terrain and obstacles.
  // Keep the chase camera moving as the skis come to an abrupt stop.
  const follow=crash?T.MathUtils.lerp(crash.speed,pace,T.MathUtils.smoothstep(crash.time,0,.49)):pace
  const y=(run.rider.air?.y??crowd.snow(x,z,{x,z}))+1.05,reach=7+follow*.18
  manual.back??=reach
  manual.back+=(reach-manual.back)*(1-Math.exp(-11*dt))
  manual.chase??=skiChase()
  state=manual.chase(x,y,z,yaw,manual.back,dt,height,resorts.solid,resorts.skiSolid.skier.wall,flight.competition?run.rider:null)
  roll=0
 }else{
  manual.back=manual.chase=undefined
 }
 crowd.ride({...run.rider,flex:undefined,own:povView(),skis:flight.skis,woman:flight.woman,look:flight.competition?.skier.look})
}
function leaveRun(){
 manual.dropPad?.()
 if(manual.wing){flight.view=manual.view;rememberView(flight.title)}
 else skiLens(camera,null,manual.near)
 marks.reset()
 playing=manual.playing;rate=manual.rate;lastStep=0
 manual=null;held.clear();framed=null;centerLook();skiControls();place()
 const cinema=playing&&(filmKind==='outing'||flight.story||!!flight.frameRescue)
 rest(playing&&(cinema||flight.view));awake(cinema)
}
function playbackButton(){
 play.textContent=playing?'Ⅱ':'▶'
 const label=flight.story
  ? playing?pair('Pause film','Mettre le film en pause'):pair('Play film','Lire le film')
  : playing?'Pause flight':'Play flight'
 put(play,label,'aria-label')
}
function toggle(){
 playing=!playing;lastStep=0;step=1/60;late=0;prev=0;times=[]
 playbackButton()
 if(playing&&progress>=duration){progress=0;marks.reset()}
 if(flight.view||flight.frameRescue||filmKind==='outing'||flight.story)rest(playing)
 if(flight.frameRescue||filmKind==='outing'||flight.story)awake(playing)
 moveUntil=0;draw()
}
async function pilot(kind){
 await startFlight(kind,kind===cloudFilm.kind?24:isGlide(kind)?20:0)
 if(touring&&filmKind===kind&&!manual)startRide()
}
async function startFlight(kind,pausedAt,startAt){
 if(kind==='muletsStory'&&!films.muletsStory)return goOuting(3,'story')
 const requestedView=location.hash
 const railFilm=[...railFilms,...busFilms,roadFilm].find(f=>f.kind===kind)
 if(railFilm){
  if(railFilm!==roadFilm||(startAt??roadFilm.start)<174)await resorts.prepare([],railFilm.sectors)
  if(touring||requestedView!==location.hash)return
  const frames=railFilm===roadFilm?roadFlight(height,W/H):(busFilms.includes(railFilm)?busFlight:railFlight)(railFilm,height,W/H,resorts.solid,protectEye)
  frames.railFilm=railFilm
  films[kind]=Promise.resolve(frames)
 }
 if(kind==='iceClimb'){
  await resorts.prepare([],['balme'])
  if(touring||requestedView!==location.hash)return
  films.iceClimb??=Promise.resolve(iceClimbScene(height,u.grain.value,profile.compact))
 }
 if(kind==='nordic'){
  await resorts.prepare([],['brevent'])
  if(touring||requestedView!==location.hash)return
  films.nordic??=Promise.resolve(nordicScene((x,z)=>crowd.snow(x,z,{x,z}),u,()=>still.matches))
 }
 if(kind===speedFilm.kind){
  await resorts.prepare([],['montets'])
  if(touring||requestedView!==location.hash)return
  films.speedfly??=Promise.resolve(speedScene((x,z)=>crowd.snow(x,z,{x,z}),u,()=>still.matches))
 }else if(isGlide(kind)){
  await resorts.prepare([],['brevent'])
  if(touring||requestedView!==location.hash)return
  const lift=resorts.sectors.find(s=>s.key==='brevent')?.scene?.paths.find(p=>p.id===4821092)
  if(lift)films[kind]??=Promise.resolve(paraglideScene(height,lift,(x,z)=>crowd.snow(x,z,{x,z}),profile.compact,kind===cloudFilm.kind))
 }
 if(kind==='avalanche')films.avalanche??=Promise.resolve(avalancheScene(u.grain.value,profile.compact))
 if(kind==='rescue')films.rescue??=Promise.resolve(rescueScene(u.grain.value,profile.compact))
 const suffix={tour:'?v=wall2',mulets:'?v=ridge'}[kind]||''
 const data=isGlide(kind)?await films[kind]:await (films[kind]??=fetch(kind+'.json'+suffix).then(r=>r.json()).catch(()=>{
  delete films[kind]
  return null
 }))
 if(!data){
  const note=document.createElement('div')
  note.id='filmError';note.setAttribute('role','alert')
  put(note,'Flight could not load. Check your connection and try again.')
  document.body.append(note)
  setTimeout(()=>note.remove(),5000)
  return
 }
 if(touring)return
 if(kind==='flight'||kind==='tram'||backTours.includes(kind))await resorts.prepare(data,backTours.includes(kind)?overviewSurveys:[])
 if(kind==='outing'&&tourRoute.outing>=7){const {shot}=data.frame(0);await resorts.prepare([shot],tourRoute.outing===11?passonSurveys:overviewSurveys)}
 if(touring||requestedView!==location.hash){if(kind==='outing'&&!touring)crowd.arrive();return}
 ui.close()
 priorLight=mode
 if(busFilms.includes(railFilm))rememberView(railFilm.slug+'-flight')
 if(data.frameRescue){
  beforeRescue=requestedView==='#'+slug(data.title)||[rideSlug,glideSlug,cloudRide].includes(requestedView.slice(1))?(kind===speedFilm.kind?'pas-de-chevre':''):requestedView.slice(1)
  rememberView(data.title);setLighting(kind===cloudFilm.kind?2:0)
 }else if(!chosenLight)setLighting(kind==='blanche'||kind==='tour'||kind==='montenversTrain'?1:0)
 marks.reset()
 flight=data
 eventSite.set(flight.competition||null);eventHud.set(flight.competition||null)
 if(flight.takeOver)flight.view='follow'
 flightEpoch=data.epoch??performance.now()*.001
 filmKind=kind
 // The massif and ski tour flyovers start at 2×. Ski outings also use
 // tourRoute, so exclude them from the faster default.
 if(kind==='flight'||(kind!=='outing'&&!flight.story&&Object.hasOwn(tourRoute,kind))){
  beforeTourRate=rate
  setRate(2)
 }
 stages=data.stages??railFilm?.stages??{area:areaStages,tram:liftFlight,tour:periadesFlight,mulets:muletsFlight,flight:mainFlight,...tourChapters}[kind]
 stage=-1
 $('#sceneName').replaceChildren()
 stages.forEach(([,name],k)=>$('#sceneName').add(option(chapterLabel(name),k)))
 duration=flight.duration??(flight.length-1)/10
 seek.max=duration;flightTimes=[]
 fly=0;prior=state.slice();touring=true;progress=0
 ui.player(kind,stages,duration,flight.frameRescue?undefined:flight.view)
 player.classList.toggle('story',!!flight.story)
 document.body.classList.add('cinema')
 progress=pausedAt??startAt??railFilm?.start??0
 syncRoutes();resize();place();skiControls()
 if(pausedAt===undefined)toggle()
 else playbackButton()
}
const nextTransition=$('#nextTransition')
let nextStage=-1
function seekStage(index){
 progress=stages[index][0];place()
}
function skipTransition(){
 if(touring&&filmKind==='outing'&&nextStage>=0)seekStage(nextStage)
}
nextTransition.onclick=skipTransition
$('#sceneName').onchange=e=>seekStage(+e.target.value)
$('#rate').onclick=()=>{
 const slowMotion=flight.mountain||flight.park||filmKind==='rescue'||filmKind==='avalanche'
 setRate(rate===1&&slowMotion ? .5 : rate<=1 ? 1.5 : rate===1.5 ? 2 : 1)
}
function setRate(value){
 rate=value
 put($('#rate'),pair(rate+'×',String(rate).replace('.',',')+'×'))
}
play.onclick=toggle
seek.oninput=()=>{progress=+seek.value;place(false);draw(true)}
$('#exit').onclick=stopTour
