import * as T from 'three'

export const SURFACE_KINDS=['siding','brick','sandstone','roof','cedarShingle','roofMetal','roofMembrane','asphalt','sidewalk','concrete','gravel'] as const
export type SurfaceKind=typeof SURFACE_KINDS[number]
const kinds=new Set<string>(SURFACE_KINDS)
export function isSurfaceKind(kind:string):kind is SurfaceKind{return kinds.has(kind)}
const fract=(x:number)=>x-Math.floor(x)
const wrap=(x:number,n:number)=>((x%n)+n)%n
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const smooth=(a:number,b:number,t:number)=>{const v=clamp((t-a)/(b-a));return v*v*(3-2*v)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const hash=(x:number,y:number,seed:number)=>{let h=Math.imul(x+193,374761393)^Math.imul(y+317,668265263)^Math.imul(seed,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
/** Periodic lattice noise, including negative and out-of-tile coordinates. */
function noise(u:number,v:number,nx:number,ny:number,seed:number){
 const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=smooth(0,1,fract(x)),b=smooth(0,1,fract(y)),
 at=(x:number,y:number)=>hash(wrap(x,nx),wrap(y,ny),seed)
 return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b)
}
type Sample={r:number;g:number;b:number;height:number;roughness:number}
const rgb=(shade:number,tint:[number,number,number],height:number,roughness:number):Sample=>({r:clamp(shade*tint[0]/255),g:clamp(shade*tint[1]/255),b:clamp(shade*tint[2]/255),height:clamp(height),roughness:clamp(roughness)})
/** Original surface fields use physical repeat sizes already supplied by the world UVs:
 * 2 m building/roof panels, 3 m road materials, sidewalk 1.5 x 1.75 m.
 * All continuous and discrete fields wrap across UV seams. No photos are embedded. */
export function sampleSurface(kind:SurfaceKind,u:number,v:number):Sample{
 u=fract(u);v=fract(v)
 const seed=30301+SURFACE_KINDS.indexOf(kind)*97
 const coarse=noise(u,v,5,5,seed)-.5,medium=noise(u,v,19,19,seed+1)-.5,
  fine=noise(u,v,113,113,seed+2)-.5,pixel=hash(Math.floor(u*512),Math.floor(v*512),seed+3)-.5
 if(kind==='siding'){
  const rows=12,row=Math.floor(v*rows),y=fract(v*rows),board=hash(0,row,seed+5)-.5
  const joint=fract(u+hash(1,row,seed+6)),butt=1-smooth(.001,.009,Math.min(joint,1-joint))
  const grain=noise(u,v,9,167,seed+7)-.5,streak=noise(u,v,70,4,seed+8)-.5,
   lip=1-smooth(.018,.105,y),highlight=smooth(.035,.085,y)*(1-smooth(.085,.16,y)),
   weather=smooth(.12,.42,streak)*(.3+.7*smooth(.22,.78,noise(u,v,6,4,seed+9)))
  const shade=235+board*15+grain*11+coarse*12+fine*8+pixel*6-lip*68+highlight*13-butt*31-weather*20
  return rgb(shade,[1.012,1,.982],.18+y*.63-lip*.12-butt*.16+grain*.058,.67+weather*.20+grain*.085)
 }
 if(kind==='brick'||kind==='sandstone'){
  const brick=kind==='brick',cols=brick?10:6,rows=brick?30:8,row=Math.floor(v*rows),localX=u*cols+(row%2)*.5,col=wrap(Math.floor(localX),cols),x=fract(localX),y=fract(v*rows),
   edge=Math.min(x,1-x)*2,lap=Math.min(y,1-y)*2
  const chip=(noise(u,v,71,89,seed+11)-.5)*(brick?.022:.065),gapX=brick?.050:.052,gapY=brick?.135:.064
  const face=smooth(gapX+chip,gapX+(brick?.043:.092)+chip,edge)*smooth(gapY+chip,gapY+(brick?.08:.095)+chip,lap)
  const unit=hash(col,row,seed+12)-.5,patch=noise(u,v,37,44,seed+13)-.5,
   pit=smooth(.23,.49,-fine)*smooth(.12,.45,pixel)
  const mortar=176+medium*24+fine*23+pixel*17,body=(brick?222:224)+unit*(brick?45:32)+coarse*15+patch*28+fine*(brick?24:35)+pixel*9-pit*31
  const shade=mix(mortar,body,face)
  // Mortar receives reserved high alpha values, allowing tint-neutral joints using the same fetch.
  return rgb(shade,[mix(1.035,1.025+unit*.065,face),1,mix(.958,.965-unit*.07,face)],mix(.20+fine*.045,.62+patch*.17-pit*.13,face),mix(.995,clamp(.78+unit*.10+patch*.16+pit*.055,.64,.92),face))
 }
 if(kind==='roof'||kind==='cedarShingle'){
  const cedar=kind==='cedarShingle',cols=cedar?8:6,rows=cedar?10:14,row=Math.floor(v*rows),xx=u*cols+(row%2)*.5,col=wrap(Math.floor(xx),cols),x=fract(xx),y=fract(v*rows),
   unit=hash(col,row,seed+14)-.5,edge=Math.min(x,1-x),gap=1-smooth(.010,.037,edge)
  const lower=cedar?.82+.15*Math.sqrt(Math.max(0,1-(2*x-1)**2)):.94,
   overlap=1-smooth(.020,.088,Math.abs(y-lower)),highlight=(1-smooth(.025,.072,Math.abs(y-(lower-.08))))*.5,
   grain=cedar?noise(u,v,135,10,seed+15)-.5:fine,granule=hash(Math.floor(u*241),Math.floor(v*239),seed+16)-.5,
   wear=smooth(.1,.44,coarse+medium*.35)
  const shade=(cedar?234:219)+unit*(cedar?35:41)+grain*(cedar?19:26)+granule*(cedar?8:25)+pixel*14-overlap*51-gap*(cedar?38:29)+highlight*15-wear*17
  return rgb(shade,[1+unit*.028,1,.98-unit*.04],.26+y*.31-overlap*.18-gap*.14+grain*.14+granule*(cedar?.02:.10),cedar?.73+wear*.15+grain*.1:.89+granule*.10)
 }
 if(kind==='roofMetal'){
  const x=fract(u*5),ridge=1-smooth(.018,.058,Math.min(x,1-x)),edge=smooth(.015,.05,x)*(1-smooth(.05,.08,x)),
   weather=noise(u,v,33,5,seed+17)-.5
  return rgb(222+coarse*21+weather*19+fine*9-ridge*47+edge*26,[.98,1,1.025],.45+ridge*.39+weather*.037,.53+Math.abs(weather)*.25)
 }
 if(kind==='roofMembrane'){
  const seam=1-smooth(.004,.018,Math.min(fract(u*2),fract(v*4),1-fract(u*2),1-fract(v*4))),patch=noise(u,v,7,12,seed+18)-.5
  return rgb(207+patch*42+fine*27+pixel*20-seam*35,[1.01,1,.97],.51+fine*.10+seam*.07,.88+patch*.10)
 }
 if(kind==='asphalt'||kind==='gravel'){
  const gravel=kind==='gravel',aggregate=noise(u,v,gravel?73:157,gravel?73:157,seed+19)-.5,
   stone=smooth(.08,.39,aggregate+pixel*.18),pore=smooth(.13,.43,-aggregate+fine*.15),
   oxidized=smooth(.04,.44,coarse+medium*.45),varied=noise(u,v,30,30,seed+20)-.5
  const shade=(gravel?181:185)+coarse*(gravel?36:26)+medium*20+stone*(gravel?53:31)-pore*37+pixel*(gravel?28:25)+oxidized*12+varied*13
  return rgb(shade,[gravel?1.04:1.01,1,gravel?.94:.985],.46+stone*.32-pore*.23+fine*.08,.79+stone*.13+pore*.07+oxidized*.06)
 }
 // Exposed concrete or poured sidewalk, with recessed slab joints and pinhole pitting.
 const joint=kind==='sidewalk'?1-smooth(.007,.024,Math.min(v,1-v)):0,
   pitting=smooth(.16,.42,-fine)*smooth(.06,.42,pixel),stain=smooth(.09,.44,coarse+medium*.30),
   streak=noise(u,v,13,57,seed+21)-.5
 return rgb(223+coarse*20+medium*15+fine*17+pixel*12-pitting*36-joint*56-stain*17+streak*7,[1.014,1,.965],.57+fine*.08-pitting*.17-joint*.40,.81+stain*.10+pitting*.07)
}
/** Baking supplies an sRGB albedo with roughness in the unconverted alpha channel.
 * Optional single-channel linear height is only generated for desktop bump mapping. */
export function bakeSurface(kind:SurfaceKind,size:number,relief:boolean){
 if(!Number.isInteger(size)||size<2||size>1024)throw new RangeError('invalid surface resolution')
 const rgba=new Uint8Array(size*size*4),height=relief?new Uint8Array(size*size):undefined
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const s=sampleSurface(kind,(x+.5)/size,1-(y+.5)/size),i=y*size+x
  rgba[4*i]=Math.round(s.r*255);rgba[4*i+1]=Math.round(s.g*255);rgba[4*i+2]=Math.round(s.b*255);rgba[4*i+3]=Math.round(s.roughness*255)
  if(height)height[i]=Math.round(s.height*255)
 }
 return {rgba,height}
}
export function createSurfaceTextures(kind:SurfaceKind,mobile:boolean){
 const size=mobile?256:512,{rgba,height}=bakeSurface(kind,size,!mobile)
 const finish=(tex:T.DataTexture)=>{tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=mobile?2:8;tex.needsUpdate=true;return tex}
 const map=finish(new T.DataTexture(rgba,size,size,T.RGBAFormat));map.colorSpace=T.SRGBColorSpace
 const bump=height?finish(new T.DataTexture(height,size,size,T.RedFormat)):undefined
 return {map,bump}
}
type SurfaceShader={fragmentShader:string}
/** Consume the same texture sample for albedo and roughness without using its alpha as opacity. */
export function packedSurfaceShader(shader:SurfaceShader,masonry:boolean){
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 #ifdef USE_MAP
  diffuseColor.a=1.0;
 #endif`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 #ifdef USE_MAP
  roughnessFactor*=sampledDiffuseColor.a;
 #endif`)
 if(masonry)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 #if defined(USE_MAP) && defined(USE_COLOR)
  float mortarMask=smoothstep(.935,.990,sampledDiffuseColor.a);
  float wallValue=dot(vColor.rgb,vec3(.299,.587,.114));
  vec3 mortarTone=sampledDiffuseColor.rgb*vec3(.72,.70,.65)*(.72+.28*clamp(wallValue,0.,1.));
  diffuseColor.rgb=mix(diffuseColor.rgb,mortarTone,mortarMask*.82);
 #endif`)
}
