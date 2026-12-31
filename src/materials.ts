import {createSurfaceTextures,isSurfaceKind,packedSurfaceShader,type SurfaceKind} from './surface-materials.ts'
import {naturalCanopyTexture} from './natural-trees.ts'
import {treeImpostorMaterial} from './mobile-performance.ts'
import {createStorefrontMaterials,createHouseWindowMaterial} from './storefront-art.ts'
import * as T from 'three'
import { seeded } from './world.ts'
import {foliageTexture} from './fidelity-foliage.ts'
type Kind='mulch'|'cedarShingle'|'bark'|'sidewalk'|'grass'|'asphalt'|'gravel'|'concrete'|'sandstone'|'brick'|'siding'|'roof'|'stucco'|'metalSiding'|'foliage'|'roofMetal'|'roofMembrane'
const SIZE=512
const clamp=(v:number)=>Math.max(0,Math.min(255,v))
/** Seamless material maps, generated from metres-scale courses, not photographic imagery. */
function textureSet(kind:Exclude<Kind,SurfaceKind>,size=SIZE,relief=true){
 const SIZE=size
 const rand=seeded(1974+kind.length*41),cells=Array.from({length:32*32},()=>rand())
 const canvases=Array.from({length:relief?3:1},()=>{const c=document.createElement('canvas');c.width=c.height=SIZE;return c})
 const images=canvases.map(c=>c.getContext('2d')!.createImageData(SIZE,SIZE))
 const noise=(x:number,y:number,f:number)=>{const a=x/SIZE*f,b=y/SIZE*f,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,sm=(t:number)=>t*t*(3-2*t),at=(i:number,j:number)=>cells[((i%f+f)%f)+((j%f+f)%f)*32];return T.MathUtils.lerp(T.MathUtils.lerp(at(i,j),at(i+1,j),sm(u)),T.MathUtils.lerp(at(i,j+1),at(i+1,j+1),sm(u)),sm(v))}
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const fine=rand()-.5,coarse=noise(x,y,8)-.5,large=noise(x,y,4)-.5,dx=x*256/SIZE,dy=y*256/SIZE
  let shade=204+fine*18+coarse*23+large*16,height=137+fine*24+coarse*18,rough=237,tint=[1,1,1]
  if(kind==='grass'){const fleck=noise(x,y,32)-.5,earth=Math.max(0,noise(x,y,16)-.61)*2.6,blade=Math.sin(dx*2.6+dy*.8+coarse*10);shade=192+large*32+coarse*34+fine*44+fleck*37+blade*5;height=122+fine*42+fleck*40+blade*13;rough=240+fleck*12;tint=[1.015+earth*.09,1.03-earth*.19,.91-earth*.07]}
  else if(kind==='mulch'){const chips=noise(x,y,32),grain=Math.sin(dx*2.2+dy*.47+coarse*7);shade=165+fine*39+coarse*43+chips*44+grain*11;height=117+fine*29+chips*51+grain*15;rough=249;tint=[1.10,.91,.75]}
  else if(kind==='foliage'){const patch=noise(x,y,16),fleck=noise(x,y,32),leaf=noise(x,y*.72+fine*8,32);shade=190+patch*39+fleck*25+coarse*22+fine*19+(leaf>.68?17:leaf<.28?-18:0);height=108+patch*37+fleck*30+leaf*20;rough=244;tint=[1.02,1.035,.96]}
  else if(kind==='bark'){const fineRidge=noise(x,y,32),grain=noise(x,y,8),ridge=Math.sin(x/SIZE*Math.PI*28+(grain-.5)*2.1+Math.sin(y/SIZE*Math.PI*4)*.42);shade=190+ridge*28+(fineRidge-.5)*43+coarse*21+fine*31;height=126+ridge*39+fineRidge*28;rough=247;tint=[1.04,1,.94]}
  else if(kind==='stucco'){shade=219+fine*26+coarse*18+large*9;height=135+fine*32+coarse*12;rough=246}
  else if(kind==='metalSiding'){const rib=dx%32,fold=Math.min(rib,32-rib),rim=fold<3;shade=217+fine*8+coarse*8-(rim?40:0)+(fold===3?17:0);height=rim?65:fold===3?192:135;rough=180}
  const k=(y*SIZE+x)*4;for(let j=0;j<3;j++){images[0].data[k+j]=clamp(shade*tint[j]);if(relief){images[1].data[k+j]=clamp(height);images[2].data[k+j]=clamp(rough+fine*9)}}for(const im of images)im.data[k+3]=255
 }
 return canvases.map((c,i)=>{c.getContext('2d')!.putImageData(images[i],0,0);const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=i===0?T.SRGBColorSpace:T.NoColorSpace;tex.anisotropy=relief?8:2;return tex})
}
/** Original alpha-cutout leaf clusters for the outlines of close trees. */
function leafSilhouetteTexture(){
 const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d')!,r=seeded(41707)
 const lobes=[[0,0,.42],[-.38,-.14,.32],[.38,-.23,.30],[-.35,.36,.27],[.25,.43,.30],[.04,-.51,.29]]
 for(const [u,v,rad] of lobes)for(let i=0;i<130;i++){
  const a=r()*6.283,d=Math.sqrt(r())*rad,px=n*(.5+(u+Math.cos(a)*d)*.48),py=n*(.5+(v+Math.sin(a)*d)*.48),size=2.9+3.5*r(),ratio=.48+r()*.26,tone=Math.round(177+78*r())
  g.fillStyle='rgb('+tone+','+Math.min(255,tone+4)+','+Math.max(0,tone-5)+')';g.beginPath();g.ellipse(px,py,size,size*ratio,a+r()*1.6,0,Math.PI*2);g.fill()
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;return tex
}
function contactTexture(){
 const n=48,data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),a=Math.max(0,1-r);data.set([255,255,255,Math.round(87*a*a)],(y*n+x)*4)
 }
 const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
/** Tileable tangent-space normal texture for gently rippled, non-planar water highlights. */
function waterNormals(){
 const n=64,data=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n*Math.PI*2,v=y/n*Math.PI*2,dx=.22*Math.cos(u*3+v*2)+.11*Math.cos(u*5-v*3),dy=.19*Math.cos(u*3+v*2)-.12*Math.cos(u*5-v*3)
  const normal=new T.Vector3(-dx,-dy,1).normalize(),i=(y*n+x)*4
  data.set([Math.round((normal.x*.5+.5)*255),Math.round((normal.y*.5+.5)*255),Math.round((normal.z*.5+.5)*255),255],i)
 }
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;return map
}
/** Abstract facade glazing: a subtle gradient and silhouettes, not an actual interior. */
function shopGlassTexture(){
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!,gradient=g.createLinearGradient(0,0,0,128)
 gradient.addColorStop(0,'#799091');gradient.addColorStop(.28,'#60777a');gradient.addColorStop(.58,'#45575a');gradient.addColorStop(1,'#263e40');g.fillStyle=gradient;g.fillRect(0,0,128,128)
 g.fillStyle='#344849';for(const [x,y,w,h] of [[7,79,24,43],[35,88,19,34],[60,74,26,49],[90,95,22,27]])g.fillRect(x,y,w,h)
 g.fillStyle='#aabcb329';g.fillRect(0,15,128,6);g.fillRect(0,43,128,3);g.beginPath();g.moveTo(4,0);g.lineTo(27,0);g.lineTo(90,128);g.lineTo(76,128);g.closePath();g.fill()
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
export function makeMaterials(mobile=false){
 const maps=new Map<Kind,{map:T.Texture;bump?:T.Texture;rough?:T.Texture}>()
 const material=(kind:Kind,color:number,vertexColors=false,bumpScale=.04)=>{
  const packed=isSurfaceKind(kind)
  if(!maps.has(kind)){if(packed)maps.set(kind,createSurfaceTextures(kind,mobile));else {const [map,bump,rough]=textureSet(kind,mobile?256:512,!mobile);maps.set(kind,{map,bump,rough})}}
  const {map,bump,rough}=maps.get(kind)!,m=new T.MeshStandardMaterial({map,bumpMap:bump??null,roughnessMap:rough??null,bumpScale,color,vertexColors,roughness:1,side:T.DoubleSide})
  if(packed){const masonry=kind==='brick'||kind==='sandstone';m.onBeforeCompile=s=>packedSurfaceShader(s,masonry);m.customProgramCacheKey=()=> 'amherst-packed-surface-v1-'+masonry}
  return m
 }
 // A second rotated, lower-frequency sample breaks the obvious five-metre repeat.
 const varied=(m:T.MeshStandardMaterial,amount:number,scale:number)=>{
  if(mobile&&amount<.60)return m
  const previous=m.onBeforeCompile.bind(m),previousKey=m.customProgramCacheKey();m.onBeforeCompile=(shader,renderer)=>{previous(shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  #ifdef USE_MAP
   vec2 regionalUV=mat2(.8,.6,-.6,.8)*vMapUv*${scale.toFixed(4)}+vec2(.173,.627);
   float regionalGrain=dot(texture2D(map,regionalUV).rgb,vec3(.299,.587,.114));
   ${mobile?'':'float microGrain=dot(texture2D(map,vMapUv*5.7+vec2(.16,.42)).rgb,vec3(.299,.587,.114));'}
   diffuseColor.rgb*=1.0+${(mobile?amount*.69:amount).toFixed(3)}*(regionalGrain-.43)${mobile?'':'+.18*(microGrain-.48)'};
  #endif`)}
  m.customProgramCacheKey=()=> previousKey+'-amherst-multiscale-'+amount+'-'+scale+'-'+mobile;return m
 }
 const plain=(color:number,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide})
 const foliage=material('foliage',0xffffff,false,.034),windTime={value:0},windStrength={value:.27},leafLight={value:.06}
 const alpha=new Uint8Array(2*64*4)
 for(let y=0;y<64;y++)for(let x=0;x<2;x++)alpha.set([42,48,34,Math.round(105*Math.pow(1-y/63,1.7))],(y*2+x)*4)
 const contactMap=new T.DataTexture(alpha,2,64,T.RGBAFormat);contactMap.magFilter=T.LinearFilter;contactMap.minFilter=T.LinearFilter;contactMap.needsUpdate=true
 const foundationShade=new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1})
 const leafCards=new T.MeshStandardMaterial({map:foliageTexture('broadleaf'),color:0xffffff,roughness:.94,side:T.DoubleSide,alphaTest:.42})
 const canopyLeaves=new T.MeshStandardMaterial({map:leafCards.map,color:0xffffff,roughness:.87,side:T.DoubleSide,alphaTest:.38,alphaToCoverage:true})
 const needleLeaves=new T.MeshStandardMaterial({map:foliageTexture('conifer'),color:0xffffff,roughness:.94,side:T.DoubleSide,alphaTest:.36,alphaToCoverage:true})
 const mobileCanopy=new T.MeshStandardMaterial({map:naturalCanopyTexture(false,mobile),color:0xffffff,vertexColors:true,roughness:.93,side:T.DoubleSide,alphaTest:.32,alphaToCoverage:!mobile})
 const mobileSpruce=new T.MeshStandardMaterial({map:naturalCanopyTexture(true,mobile),color:0xffffff,vertexColors:true,roughness:.96,side:T.DoubleSide,alphaTest:.30,alphaToCoverage:!mobile})
 const treeContact=new T.MeshBasicMaterial({map:contactTexture(),color:0x273321,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1})
 const foliageShader=(m:T.MeshStandardMaterial,key:string)=>{
  m.userData.windTime=windTime;m.userData.windStrength=windStrength;m.userData.leafLight=leafLight
  m.onBeforeCompile=shader=>{shader.uniforms.windTime=windTime;shader.uniforms.windStrength=windStrength;shader.uniforms.leafLight=leafLight;shader.vertexShader='uniform float windTime; uniform float windStrength;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
  vec2 anchor=instanceMatrix[3].xz;
  float phase=floor(anchor.x*.12)*.71+floor(anchor.y*.12)*.53;
  float sway=(sin(windTime*1.2+phase)+.32*sin(windTime*2.5+phase*1.7))*.047*windStrength;
  transformed.x+=sway*(.70+.3*position.y);transformed.z+=sway*.55;
  #endif
  `)
  shader.fragmentShader='uniform float leafLight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   // Subtle daylight-dependent diffuse transmission, not literal leaf translucency.
   totalEmissiveRadiance += diffuseColor.rgb * leafLight * vec3(.80,1.0,.47);
  `)}
  m.customProgramCacheKey=()=>key
 }
 foliageShader(foliage,'amherst-foliage-wind-v2');foliageShader(leafCards,'amherst-leaf-silhouette-v1');foliageShader(canopyLeaves,'amherst-canopy-shell-v1');foliageShader(needleLeaves,'amherst-needle-boughs-v1');foliageShader(mobileCanopy,'amherst-mobile-crown-v1');foliageShader(mobileSpruce,'amherst-mobile-spruce-v1')
 const bark=material('bark',0xffffff,false,.048)
 const lamp=plain(0x5d6056,.42,.15);lamp.emissive.setHex(0xffbb69);lamp.emissiveIntensity=0
 const litGlass=plain(0x435258,.22,.2);litGlass.emissive.setHex(0xffce8b);litGlass.emissiveIntensity=0
 const water=plain(0x436e77,.23,.25);water.normalMap=waterNormals();water.normalScale.set(.65,.65)
 const skyTint={value:new T.Color(0xa5c4d5)},waterFidelity={value:0}
 water.userData.skyTint=skyTint;water.userData.fidelity=waterFidelity
 water.onBeforeCompile=s=>{s.uniforms.skyTint=skyTint;s.uniforms.waterFidelity=waterFidelity;s.fragmentShader='uniform vec3 skyTint; uniform float waterFidelity;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`if(waterFidelity>.5){float fresnel=.035+.70*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);outgoingLight=mix(outgoingLight,skyTint*.82,fresnel);}\n#include <opaque_fragment>`)}
 water.customProgramCacheKey=()=> 'amherst-water-fresnel-v1'
 const displayGlass=plain(0xffffff,.22,.23);displayGlass.map=shopGlassTexture()
 const storefront=createStorefrontMaterials(),houseWindow=createHouseWindowMaterial(),glass=plain(0x435258,.17,.18),daylight={value:1}
 const glassSky={value:new T.Color(0x4384bb)},glassSun={value:new T.Vector3(.4,.7,.2).normalize()},glassCloud={value:.3},glassHaze={value:.05},glassModern={value:1}
 glass.userData.daylight=daylight;glass.userData.sky=glassSky;glass.userData.sun=glassSun;glass.userData.cloud=glassCloud;glass.userData.haze=glassHaze;glass.userData.modern=glassModern
 const glazed=(m:T.MeshStandardMaterial,strength:number,masked=false)=>{
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{skyTint,glassSky,glassSun,glassCloud,glassHaze,glassModern,glassDay:daylight})
   if(masked)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    #ifdef USE_MAP
    diffuseColor.a=1.0;
    #endif`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    #ifdef USE_MAP
    roughnessFactor=mix(roughnessFactor,.19,sampledDiffuseColor.a);
    #endif`)
   s.fragmentShader='uniform vec3 skyTint,glassSky,glassSun; uniform float glassCloud,glassHaze,glassModern,glassDay;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`if(glassModern>.5){
    vec3 v=normalize(vViewPosition),ray=inverseTransformDirection(reflect(-v,normal),viewMatrix);
    float pane=${masked?'sampledDiffuseColor.a':'1.0'};
    float treeline=.045+.042*sin(ray.x*17.+ray.z*9.)+.023*sin(ray.x*43.-ray.z*31.);
    float horizon=smoothstep(treeline-.055,treeline+.07,ray.y),elevation=smoothstep(.06,.85,ray.y);
    vec3 upper=mix(skyTint,glassSky,elevation);
    float cloudPattern=smoothstep(.36,.75,.52+.24*sin(ray.x*9.+ray.y*6.)*sin(ray.z*13.-ray.y*8.));
    upper=mix(upper,skyTint*1.14,cloudPattern*glassCloud*.55);
    vec3 reflected=mix(vec3(.07,.095,.075)+skyTint*.13,upper,horizon);
    reflected=mix(reflected,skyTint*.84,glassHaze*.48);
    float highlight=pow(max(0.,dot(ray,glassSun)),52.)*(1.-glassCloud)*glassDay;
    reflected+=highlight*vec3(.9,.72,.47);
    float fresnel=.20+.80*pow(1.-max(dot(normal,v),0.),3.);
    outgoingLight=mix(outgoingLight,reflected,${strength.toFixed(3)}*pane*fresnel*(.10+.90*glassDay));
   }\n#include <opaque_fragment>`)}
  m.customProgramCacheKey=()=> 'amherst-glazing-v2-'+strength+'-'+masked
 }
 glazed(glass,.90);glazed(houseWindow,.68,true);glazed(displayGlass,.53);glazed(storefront.shopWindow,.42)
 return {naturalCanopy:mobileCanopy,naturalNeedle:mobileSpruce,yardMulch:material('mulch',0x806d53,true,.038),cedarShingle:material('cedarShingle',0xffffff,true,.032),foundationShade,mobileCanopy,mobileSpruce,mobileBroadTree:mobile?treeImpostorMaterial(false):leafCards,mobileNeedleTree:mobile?treeImpostorMaterial(true):needleLeaves,...storefront,canopyLeaves,needleLeaves,houseWindow,foliage,leafCards,treeContact,bark,lamp,litGlass,displayGlass,grass:varied(material('grass',0x7a915b,true,.055),.78,.123),asphalt:varied(material('asphalt',0x666567,true,.043),.62,.19),sidewalk:material('sidewalk',0xc4bfb0,false,.024),curb:material('concrete',0xb8b3a7,false,.018),streetWear:new T.MeshStandardMaterial({color:0xffffff,roughness:.96,vertexColors:true,side:T.DoubleSide}),concrete:material('concrete',0xbeb5a4,false,.018),park:varied(material('grass',0x859563,false,.036),.5,.123),gravel:material('gravel',0xa79c89,false,.055),water,sandstone:varied(material('sandstone',0xffffff,true,.065),.22,.17),brick:varied(material('brick',0xffffff,true,.029),.21,.18),siding:varied(material('siding',0xffffff,true,.018),.18,.14),stucco:varied(material('stucco',0xffffff,true,.018),.25,.12),metalSiding:varied(material('metalSiding',0xffffff,true,.045),.13,.21),roof:varied(material('roof',0xffffff,true,.035),.20,.19),roofMetal:material('roofMetal',0xffffff,true,.037),roofMembrane:varied(material('roofMembrane',0xffffff,true,.022),.42,.26),yellow:plain(0xd2b75f),white:plain(0xdeddd1),rail:plain(0x49413a,.75,.4),glass,frame:plain(0xd2c5ae),door:plain(0x51413b,.68),metal:plain(0x414845,.48,.48)}
}

