// The three existing Brévent surveys use RGB for the normal and shelter.
// Store Pourrie in their spare alpha channels to preserve the array layout.
export function packPourrie(maps,field){
 const stride=1024*1024*4
 if(field.length!==stride)throw Error('Incorrect Pourrie survey dimensions')
 for(let i=0,k=10*stride+3;i<stride;i+=4,k+=4){
  maps[k]=field[i]
  maps[k+stride]=field[i+1]
  maps[k+2*stride]=field[i+2]
 }
}

// As in tools/brevent.py, one sample per metre. The 18 m rim eases into
// the two-metre ski survey. A ski run always keeps its prepared surface.
export const pourrieSurvey=`
 vec2 ridgeUV=p-vec2(-1416.,-7520.);
 if(all(greaterThan(ridgeUV,vec2(0.)))&&all(lessThan(ridgeUV,vec2(1024.)))&&dist<3100.&&grooming<.14){
  vec2 edge=min(ridgeUV,1024.-ridgeUV);
  vec2 st=(ridgeUV+.5)/1024.;
  vec3 ridge=vec3(texture(materials,vec3(st,10.)).a,texture(materials,vec3(st,11.)).a,texture(materials,vec3(st,12.)).a);
  float steepness=length(ridge.rg-.502)*2.;
  alpineDetail=onHill*smoothstep(2.,20.,min(edge.x,edge.y))*(1.-smoothstep(1800.,3100.,dist))
              *smoothstep(.48,.72,steepness)*(1.-smoothstep(.035,.14,grooming));
  b.rg=mix(b.rg,ridge.rg,.94*alpineDetail);
  shelter=(ridge.b-.502)*alpineDetail;
  b.b=clamp(b.b-.15*max(shelter,0.),0.,1.);
 }
`

// Aiguilles Rouges. Read the packed Rock Face 03 normal, cavity and relief
// in two vertical planes. Both scales are fixed in metres as the camera moves.
export const skiCliffs=`
 #ifndef TOWER
 if(sector.x== -4600.&&onHill>0.&&p.y< -6290.&&world.y>2030.&&dist<1650.
   &&even.y<.71&&grooming<.14&&fr.r==0.&&wallMix==0.&&skirt>=0.){
  float cover=onHill*(1.-smoothstep(.035,.14,grooming))*smoothstep(2030.,2180.,world.y)
             *(1.-smoothstep(-6720.,-6290.,p.y))*(1.-smoothstep(850.,1650.,dist));
  wallMix=cover*(1.-smoothstep(.50,.71,even.y));
  vec3 pos=world-vec3(-1000.,2300.,-7000.);
  pos.y+=dot(pos.xz,vec2(.08,-.09))+2.6*(big.b-.5);
  pos.xz+=4.2*(big.rg-.5);
  vec2 weights=even.xz*even.xz;
  weights=weights*weights/max(.001,dot(weights,weights));
  vec4 side,front,chip;
  wallSamples(pos/29.,weights,side,front,chip);
  vec4 block=weights.x*side+weights.y*front;
  vec3 facets=vec3(weights.y*(front.r-.5),block.g-.5,weights.x*(side.r-.5));
  facets+=.48*vec3(weights.y*(chip.r-.5),chip.g-.5,weights.x*(chip.r-.5));
  faceNormal=normalize(even+2.45*(facets-even*dot(facets,even)));
  // Shafts of winter light reach projecting plates. The same breaks
  // cast soft contact shadows even on the shaded side of the couloir.
  float ledge=faceNormal.y-even.y;
  float tone=clamp(.55+1.16*(block.a-.57)+1.50*(block.b-.91)+.44*(chip.a-.57)+.54*(chip.b-.91)+.31*rnd,.04,.96);
  faceStone=mix(vec3(.13,.14,.17),vec3(.61,.61,.60),tone)
           *clamp(.94+.56*ledge,.52,1.3)*(.8+.2*slab.x);
  // Snow collects on upward facets and in the surveyed hollows. Keep
  // the exposed underside of a rib clear, even after fresh snow.
  float bed=even.y+.20*shelter+.28*ledge+.10*(block.a-.57)+.065*(chip.a-.57)
            +.07*(crag.b-.5)+.086*snowDay.x;
  float feather=.043+.056*smoothstep(.085,1.2,rockPixel);
  snow=mix(snow,smoothstep(.53-feather,.53+feather,bed),wallMix);
  // Skip the six triplanar strata reads under fully exposed plates.
  couloirWall=max(couloirWall,wallMix*(1.-snow));
 }
 #endif
`
