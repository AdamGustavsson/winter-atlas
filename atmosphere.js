import {sunAim,sunUp} from './daylight.js'

// A clear winter column. Work in the same display space as the baked
// survey lighting. The horizon is shared with the last rows of the DEM.
const scattering=`
vec3 horizon(vec3 dir,vec3 sun){
 float forward=max(0.,dot(dir,sun));
 return mix(vec3(.763,.837,.929),vec3(.959,.659,.489),mode.z)
       +vec3(.15,.115,.072)*pow(forward,7.);
}
`
export const skyShader=`
varying vec3 dir;
uniform sampler2D grain;
uniform vec3 mode,snowDay;
uniform float windClock;
${scattering}
void main(){
 vec3 d=normalize(dir),sun=${sunAim};
 float s=clamp(dot(d,sun),0.,1.);
 float y=max(0.,d.y+.019);
 float altitude=smoothstep(1200.,5000.,cameraPosition.y);
 // Rayleigh angular dependence and a separate forward aerosol lobe.
 float rayleigh=.75*(1.+s*s);
 vec3 zenith=mix(vec3(.118,.318,.568),vec3(.056,.178,.358),altitude);
 zenith=mix(zenith,vec3(.082,.131,.266),mode.z);
 vec3 c=mix(horizon(d,sun),zenith*(.81+.19*rayleigh),1.-exp(-y*(4.8+1.6*altitude)));
 c+=vec3(.071,.088,.12)*exp(-abs(y-.19)*4.)*(1.-mode.z);
 // Two layers of high, stretched ice cloud. The intersection shifts with
 // elevation and camera travel. Shear opens gaps along the feathered edges.
 float path=(9850.-min(cameraPosition.y,8250.))/sqrt(y*y+.005);
 vec2 p=(cameraPosition.xz+d.xz*path-vec2(17.,4.)*windClock)*.00001;
 p=mat2(.91,-.41,.41,.91)*p;
 vec2 flow=texture2D(grain,p*.27).bg-.5;
 float sheet=texture2D(grain,p*vec2(.19,.42)+flow*.0015).b;
 float fibres=texture2D(grain,p*vec2(.19,1.36)+flow*.0031).b;
 float edge=texture2D(grain,p*vec2(.68,3.8)+flow*.004).b;
 float cloud=smoothstep(.48,.86,.62*sheet+.27*fibres+.11*edge);
 vec3 frost=mix(vec3(.965,.978,1.),vec3(1.,.627,.437),mode.z);
 c=mix(c,frost,(.24+.14*s)*cloud*smoothstep(.022,.18,y));
 // 0.53 degree solar disc with pixel-width limb. No post-process bloom.
 float theta=length(d-sun),aa=clamp(fwidth(theta),.00015,.0025);
 float disc=1.-smoothstep(.00464-aa,.00464+aa,theta);
 vec3 beam=mix(vec3(1.,.885,.721),vec3(1.,.50,.24),mode.z);
 c+=${sunUp}*beam*(.17*pow(s,16.)+.33*pow(s,245.)+.54*exp(-theta*46.));
 c=mix(c,vec3(1.,.998,.93),disc*${sunUp});
 vec3 cloudTop=mix(vec3(.74,.805,.875),vec3(.46,.51,.63),mode.z);
 c=mix(c,cloudTop+(.095*(sheet-.5)-.12*y+.045*s),snowDay.z*.94);
 gl_FragColor=vec4(c,1.);
}`

// Integrate an exponentially thinning boundary layer analytically between
// the eye and the surface. Match haze on terrain, riders, trees and huts.
export function aerialPerspective(sample){
 return scattering+`
 vec3 atmosphere(vec3 c,vec3 ray,float dist,vec3 v,vec3 sun){
  float a=max(0.,cameraPosition.y-1110.)*.00134;
  float b=max(0.,cameraPosition.y+ray.y-1110.)*.00134;
  float column=abs(a-b)<.025?exp(-.5*(a+b)):(exp(-a)-exp(-b))/(b-a);
  vec2 uv=(cameraPosition.xz+ray.xz*.52)/16700.;
  float broken=smoothstep(.22,.79,${sample}(uv).b);
  float tau=dist*(.000009+column*(.000026+.000040*broken));
  float farAir=dist/42000.;
  float scatter=1.-exp(-tau-farAir*farAir*farAir);
  vec3 mist=mix(mix(vec3(.502,.656,.847),vec3(.53,.458,.621),mode.z),
    horizon(-v,sun),smoothstep(5300.,35600.,dist));
  float mu=max(0.,dot(-v,sun));
  mist+=vec3(.165,.109,.055)*pow(mu,12.);
  return mix(c,mist,scatter)+${sunUp}*pow(mu,19.)*vec3(.094,.067,.042)*smoothstep(0.,7600.,dist);
 }`
}
