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
function textureSet(kind:Kind,size=SIZE){
 const SIZE=size
 const rand=seeded(1974+kind.length*41), cells=Array.from({length:32*32},()=>rand())
 const canvases=Array.from({length:3},()=>{const c=document.createElement('canvas');c.width=c.height=SIZE;return c})
 const images=canvases.map(c=>c.getContext('2d')!.createImageData(SIZE,SIZE))
 const noise=(x:number,y:number,f:number)=>{const a=x/SIZE*f,b=y/SIZE*f,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,sm=(t:number)=>t*t*(3-2*t),at=(i:number,j:number)=>cells[((i%f+f)%f)+((j%f+f)%f)*32];return T.MathUtils.lerp(T.MathUtils.lerp(at(i,j),at(i+1,j),sm(u)),T.MathUtils.lerp(at(i,j+1),at(i+1,j+1),sm(u)),sm(v))}
 const masonry=kind==='sandstone'||kind==='brick', cols=kind==='brick'?10:6,rows=kind==='brick'?30:9
 const stone=Array.from({length:cols*rows},()=>rand())
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const fine=rand()-.5, coarse=noise(x,y,8)-.5, large=noise(x,y,4)-.5, dx=x*256/SIZE,dy=y*256/SIZE
  let shade=204+fine*18+coarse*23+large*16,height=137+fine*24+coarse*18,rough=237, tint=[1,1,1]
  if(masonry){
   const row=Math.floor(y/SIZE*rows), xx=x/SIZE*cols+(row%2)*.5, col=Math.floor(xx)%cols, ry=(y/SIZE*rows)%1,rx=xx%1, mortar=Math.min(rx,1-rx)<.025||Math.min(ry,1-ry)<(kind==='brick'?.075:.034)
   const variation=stone[row*cols+col]-.5
   if(mortar){shade=(kind==='brick'?144:164)+fine*14; height=65+fine*12; tint=[1.06,1.03,.99]}
   else {const bevel=Math.min(1,Math.min(rx,1-rx)*15,Math.min(ry,1-ry)*11);shade=214+variation*(kind==='brick'?49:29)+coarse*(kind==='brick'?23:46)+fine*27+bevel*12;height=122+bevel*61+coarse*43+fine*30;tint=[1.03+variation*.035,1,.96-variation*.03]}
  }else if(kind==='grass'){const fleck=noise(x,y,32)-.5,earth=Math.max(0,noise(x,y,16)-.61)*2.6,blade=Math.sin(dx*2.6+dy*.8+coarse*10);shade=192+large*32+coarse*34+fine*44+fleck*37+blade*5;height=122+fine*42+fleck*40+blade*13;rough=240+fleck*12;tint=[1.015+earth*.09,1.03-earth*.19,.91-earth*.07]}
  else if(kind==='asphalt'){const aggregate=noise(x,y,32)-.5,stone=fine>.27?1:fine<-.31?-1:0;shade=167+fine*45+coarse*28+large*19+aggregate*37+stone*23;height=125+fine*42+aggregate*38+stone*16;rough=223+aggregate*15+fine*13}
  else if(kind==='mulch'){const chips=noise(x,y,32),grain=Math.sin(dx*2.2+dy*.47+coarse*7);shade=165+fine*39+coarse*43+chips*44+grain*11;height=117+fine*29+chips*51+grain*15;rough=249;tint=[1.10,.91,.75]}
  else if(kind==='gravel'){const grain=noise(x,y,32),stone=grain>.58||fine>.32;shade=stone?209+fine*44:162+coarse*31+large*22;height=stone?168+fine*38:105+fine*20;rough=247;tint=[1.03,1,.94]}
  else if(kind==='sidewalk'){const seam=Math.min(y,SIZE-1-y)<2,bevel=Math.min(y,SIZE-1-y)<5;shade=seam?164+fine*13:218+fine*16+coarse*17+(bevel?-11:0);height=seam?68:bevel?118:139+fine*20;rough=232;tint=[1.015,1,.97]}
  else if(kind==='concrete'){shade=215+fine*19+coarse*19;const seam=x<1||y<1;shade-=seam?25:0;height=seam?42:135+fine*25;rough=232}
  else if(kind==='foliage'){const patch=noise(x,y,16),fleck=noise(x,y,32),leaf=noise(x*1.0,y*.72+fine*8,32);shade=190+patch*39+fleck*25+coarse*22+fine*19+(leaf>.68?17:leaf<.28?-18:0);height=108+patch*37+fleck*30+leaf*20;rough=244;tint=[1.02,1.035,.96]}
  else if(kind==='bark'){const fineRidge=noise(x,y,32),grain=noise(x,y,8),ridge=Math.sin(x/SIZE*Math.PI*28+(grain-.5)*2.1+Math.sin(y/SIZE*Math.PI*4)*.42);shade=190+ridge*28+(fineRidge-.5)*43+coarse*21+fine*31;height=126+ridge*39+fineRidge*28;rough=247;tint=[1.04,1,.94]}
  else if(kind==='stucco'){shade=219+fine*26+coarse*18+large*9;height=135+fine*32+coarse*12;rough=246}
  else if(kind==='metalSiding'){const rib=dx%32,fold=Math.min(rib,32-rib),rim=fold<3;shade=217+fine*8+coarse*8-(rim?40:0)+(fold===3?17:0);height=rim?65:fold===3?192:135;rough=180}
  else if(kind==='siding'){const joint=dy%20,grain=noise(x*.18,y,32)-.5,edge=Math.max(0,1-joint/2.2),lip=Math.max(0,1-Math.abs(joint-3.4)/1.5);shade=234+fine*8+coarse*9+grain*10-edge*50+lip*10;height=72+joint*4+fine*8+grain*9;rough=222}
  else if(kind==='cedarShingle'){
   // Fine scalloped painted wood shingles, staggered like an ornamental gable.
   const row=Math.floor(dy/25.6),rx=((dx+(row%2)*16)%32)/32,ry=(dy%25.6)/25.6,curve=.84+.12*Math.sqrt(Math.max(0,1-Math.pow(rx*2-1,2))),gap=Math.max(0,1-Math.min(rx,1-rx)*26),lap=Math.max(0,1-Math.abs(ry-curve)*17)
   const grain=noise(x*.27,y,32)-.5,shingle=noise(Math.floor(x/32)*32,Math.floor(y/25.6)*25.6,8)-.5
   shade=232+fine*12+grain*14+shingle*26-gap*28-lap*65;height=145+fine*10+grain*11+ry*24-gap*27-lap*60;rough=231
  }
  else if(kind==='roofMetal'){const rib=dx%64,fold=Math.min(rib,64-rib);shade=214+fine*14+large*20-(fold<3?43:0)+(fold===3?18:0);height=fold<2?72:fold===3?192:138+fine*8;rough=185+large*17;tint=[.99,1,1.025]}
  else if(kind==='roofMembrane'){const seam=Math.min(dx%128,dy%64)<2;shade=202+fine*38+coarse*32+large*24-(seam?23:0);height=seam?105:136+fine*28;rough=247;tint=[1.02,1,.97]}
  else if(kind==='roof'){const row=Math.floor(dy/16),rx=(dx+(row%2)*16)%32,ry=dy%16,lap=Math.max(0,1-ry/1.6),gap=Math.max(0,1-Math.min(rx,32-rx)/1.2),granule=noise(x,y,32)-.5;shade=216+fine*38+coarse*22+granule*37-38*lap-24*gap;height=133+ry*2+fine*24+granule*18-55*lap-38*gap;rough=243}
  const k=(y*SIZE+x)*4;for(let j=0;j<3;j++){images[0].data[k+j]=clamp(shade*tint[j]);images[1].data[k+j]=clamp(height);images[2].data[k+j]=clamp(rough+fine*9)}for(const im of images)im.data[k+3]=255
 }
 return canvases.map((c,i)=>{c.getContext('2d')!.putImageData(images[i],0,0);const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=i===0?T.SRGBColorSpace:T.NoColorSpace;tex.anisotropy=8;return tex})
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
 const maps=new Map<Kind,T.Texture[]>()
 const material=(kind:Kind,color:number,vertexColors=false,bumpScale=.04)=>{if(!maps.has(kind))maps.set(kind,textureSet(kind,kind==='cedarShingle'?512:mobile?256:512));const [map,bumpMap,roughnessMap]=maps.get(kind)!;return new T.MeshStandardMaterial({map,bumpMap:mobile?null:bumpMap,roughnessMap:mobile?null:roughnessMap,bumpScale,color,vertexColors,roughness:1,side:T.DoubleSide})}
 // A second rotated, lower-frequency sample breaks the obvious five-metre repeat.
 const varied=(m:T.MeshStandardMaterial,amount:number,scale:number)=>{
  if(mobile&&amount<.60)return m
  m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  #ifdef USE_MAP
   vec2 regionalUV=mat2(.8,.6,-.6,.8)*vMapUv*${scale.toFixed(4)}+vec2(.173,.627);
   float regionalGrain=dot(texture2D(map,regionalUV).rgb,vec3(.299,.587,.114));
   ${mobile?'':'float microGrain=dot(texture2D(map,vMapUv*5.7+vec2(.16,.42)).rgb,vec3(.299,.587,.114));'}
   diffuseColor.rgb*=1.0+${(mobile?amount*.69:amount).toFixed(3)}*(regionalGrain-.43)${mobile?'':'+.18*(microGrain-.48)'};
  #endif`)}
  m.customProgramCacheKey=()=> 'amherst-multiscale-'+amount+'-'+scale+'-'+mobile;return m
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
 glass.userData.daylight=daylight
 const glazed=(m:T.MeshStandardMaterial,strength:number)=>{
  m.onBeforeCompile=s=>{s.uniforms.skyTint=skyTint;s.uniforms.waterFidelity=waterFidelity;s.uniforms.glassDay=daylight
   s.fragmentShader='uniform vec3 skyTint; uniform float waterFidelity; uniform float glassDay;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`if(waterFidelity>.5){
    vec3 v=normalize(vViewPosition),ray=inverseTransformDirection(reflect(-v,normal),viewMatrix);
    float sky= smoothstep(-.18,.65,ray.y),fresnel=.25+.75*pow(1.-max(dot(normal,v),0.),4.);
    vec3 reflected=mix(skyTint*.37,skyTint*1.15,sky);
    float band=smoothstep(.44,.47,ray.y)*(1.-smoothstep(.47,.51,ray.y));
    reflected+=band*.12*skyTint;
    outgoingLight=mix(outgoingLight,reflected,${strength.toFixed(3)}*fresnel*(.15+.85*glassDay));
   }\n#include <opaque_fragment>`)}
  m.customProgramCacheKey=()=> 'amherst-glazing-v1-'+strength
 }
 glazed(glass,.63);glazed(houseWindow,.35);glazed(displayGlass,.32);glazed(storefront.shopWindow,.22)
 return {naturalCanopy:mobileCanopy,naturalNeedle:mobileSpruce,yardMulch:material('mulch',0x806d53,true,.038),cedarShingle:material('cedarShingle',0xffffff,true,.032),foundationShade,mobileCanopy,mobileSpruce,mobileBroadTree:mobile?treeImpostorMaterial(false):leafCards,mobileNeedleTree:mobile?treeImpostorMaterial(true):needleLeaves,...storefront,canopyLeaves,needleLeaves,houseWindow,foliage,leafCards,treeContact,bark,lamp,litGlass,displayGlass,grass:varied(material('grass',0x7a915b,true,.055),.78,.123),asphalt:varied(material('asphalt',0x666567,true,.043),.62,.19),sidewalk:material('sidewalk',0xc4bfb0,false,.024),curb:material('concrete',0xb8b3a7,false,.018),streetWear:new T.MeshStandardMaterial({color:0xffffff,roughness:.96,vertexColors:true,side:T.DoubleSide}),concrete:material('concrete',0xbeb5a4,false,.018),park:varied(material('grass',0x859563,false,.036),.5,.123),gravel:material('gravel',0xa79c89,false,.055),water,sandstone:varied(material('sandstone',0xffffff,true,.065),.22,.17),brick:varied(material('brick',0xffffff,true,.029),.21,.18),siding:varied(material('siding',0xffffff,true,.018),.18,.14),stucco:varied(material('stucco',0xffffff,true,.018),.25,.12),metalSiding:varied(material('metalSiding',0xffffff,true,.045),.13,.21),roof:varied(material('roof',0xffffff,true,.035),.20,.19),roofMetal:material('roofMetal',0xffffff,true,.037),roofMembrane:varied(material('roofMembrane',0xffffff,true,.022),.42,.26),yellow:plain(0xd2b75f),white:plain(0xdeddd1),rail:plain(0x49413a,.75,.4),glass,frame:plain(0xd2c5ae),door:plain(0x51413b,.68),metal:plain(0x414845,.48,.48)}
}

