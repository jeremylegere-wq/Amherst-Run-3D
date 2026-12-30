import * as T from 'three'
import {seeded} from './world.ts'
import {type AtmosphereSample,fogRange} from './atmosphere.ts'
import type {makeMaterials} from './materials.ts'

export function createSky(){
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color()},horizon:{value:new T.Color()},sunDir:{value:new T.Vector3()},cloudAmount:{value:.36},sunGlow:{value:1.},stars:{value:0.},time:{value:0.},wind:{value:.2},night:{value:0.},storm:{value:0.},richness:{value:0.}},vertexShader:`
 varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec3 vDir;uniform vec3 top;uniform vec3 horizon;uniform vec3 sunDir;uniform float cloudAmount,sunGlow,stars,time,wind,night,storm,richness;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}
 float fbm(vec2 p){float v=0.;float a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.05+vec2(1.71,3.14);a*=.48;}return v;}
 void main(){
  vec3 d=normalize(vDir);float y=clamp(d.y,0.,1.);vec3 c=mix(horizon,top,pow(y,.48));vec3 sd=normalize(sunDir);float s=max(dot(d,sd),0.);
  // Original procedural star field on a spherical grid; fixed in sky coordinates.
  vec2 st=vec2(atan(d.z,d.x)*150.,d.y*145.);vec2 cell=floor(st),f=fract(st);float h=hash(cell);
  float star=(1.-smoothstep(.025,.13,length(f-vec2(hash(cell+17.),hash(cell+31.)))))*step(.965,h)*smoothstep(.02,.24,d.y);
  c+=star*stars*vec3(.65,.78,1.)*(.4+.6*h);
  float moon=max(dot(d,-sd),0.);
  c+=night*(vec3(.07,.105,.17)*pow(moon,90.)+vec3(.55,.64,.81)*smoothstep(.99962,.99985,moon));
  vec2 uv=d.xz/(max(d.y,0.)+.20)*3.2;
  vec2 cloudUV=uv+vec2(12.,4.)+vec2(.035,.014)*time*wind;
  float cloud=fbm(cloudUV);
  // Higher thin cloud streaks and a directional edge highlight on the lower cloud deck.
  float veil=noise(vec2(d.x/(max(d.y,0.)+.32)*9.,d.z/(max(d.y,0.)+.32)*3.5)+vec2(time*.012*wind,18.));
  float highCloud=smoothstep(.63,.83,veil)*smoothstep(.10,.55,d.y)*(1.-storm*.8);
  c=mix(c,mix(horizon,vec3(.82,.85,.87),.56),highCloud*.18*(1.-night*.94));
  float edge=mix(.57,.25,cloudAmount);float mask=smoothstep(edge,edge+.19,cloud)*smoothstep(.01,.24,d.y);
  vec2 sunHorizontal=normalize(sd.xz+vec2(.0001,.0001));
  float edgeLight=clamp(.52+3.2*(noise(cloudUV*2.05+vec2(1.71,3.14))-noise(cloudUV*2.05+vec2(1.71,3.14)+sunHorizontal*.34)),0.,1.);
  float body=smoothstep(edge+.025,edge+.22,cloud);
  vec3 cloudColor=mix(mix(vec3(.31,.40,.51),vec3(.66,.74,.83),edgeLight),vec3(1.14,1.12,1.07),smoothstep(.25,.83,body)*(.96-night*.90));
  cloudColor=mix(horizon*.81,cloudColor,smoothstep(.035,.33,d.y));
  cloudColor=mix(cloudColor,vec3(.09,.12,.17),night*.82);
  cloudColor=mix(cloudColor,mix(horizon*.50,vec3(.32,.37,.43),smoothstep(edge+.04,edge+.20,cloud)*(.94-night*.88)),storm*.86);
  c+=sunGlow*(vec3(.46,.24,.09)*pow(s,24.)+vec3(1.5,1.12,.75)*smoothstep(.99976,.99994,s));
  float illuminated=smoothstep(edge+.025,edge+.14,cloud)*(1.-smoothstep(edge+.14,edge+.24,cloud))*pow(s,3.)*sunGlow;
  cloudColor+=vec3(.32,.19,.08)*illuminated*(1.-storm*.75);
  if(richness>.5){
   // A thicker cumulus layer with directionally shaded, fractal edges and an independent high deck.
   vec2 q=d.xz/(max(d.y,0.)+.12)*2.8+vec2(24.2,11.4)+vec2(.025,.011)*time*wind;
   float density=fbm(q+vec2(fbm(q*.61),fbm(q*.61+11.))*1.65);
   float threshold=mix(.59,.27,cloudAmount);
   float cover=smoothstep(threshold,threshold+.115,density)*smoothstep(.005,.11,d.y);
   vec2 ldir=normalize(sd.xz+vec2(.0001,.0001));float lit=fbm(q+ldir*.24);
   float thickness=smoothstep(threshold+.02,threshold+.25,density);
   float sunlit=clamp(.52+(density-lit)*3.3,0.,1.);
   vec3 shade=mix(vec3(.28,.36,.46),vec3(.47,.52,.57),sunlit);
   vec3 sunlight=mix(vec3(.69,.81,.95),vec3(1.40,1.34,1.20),sunlit);
   vec3 clouds=mix(sunlight,shade,thickness*.78);
   clouds=mix(clouds,vec3(.25,.29,.35)*(1.-thickness*.55),storm*.75);
   clouds=mix(clouds,vec3(.025,.038,.065)*(1.-thickness*.4),night*.94);
   clouds=mix(horizon,clouds,smoothstep(.02,.27,d.y));
   c=mix(c,clouds,cover*.96);
   float cirrus=fbm(d.xz/(max(d.y,0.)+.22)*vec2(12.,6.)+vec2(7.4,26.3))*smoothstep(.04,.28,d.y);
   c=mix(c,mix(horizon,vec3(.84,.89,.94),.73),smoothstep(.69,.87,cirrus)*.24*(1.-night)*(1.-storm));
  }else c=mix(c,cloudColor,mask*.94);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
 `})
 return new T.Mesh(new T.SphereGeometry(2900,32,24),material)
}

/** Rain inhabits a small camera-centred volume, GPU-animated, no per-drop CPU objects. */
export function createRain(count=900){
 const r=seeded(8294),pos=new Float32Array(count*6),ends=new Float32Array(count*2)
 for(let i=0;i<count;i++){const x=(r()-.5)*46,y=r()*30,z=(r()-.5)*46;pos.set([x,y,z,x,y,z],i*6);ends[i*2+1]=1}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('end',new T.BufferAttribute(ends,1))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0.},wind:{value:.9},strength:{value:0.}},vertexShader:`
 attribute float end;uniform float time,wind,strength;varying float vAlpha;
 void main(){vec3 p=position;p.x=mod(p.x+23.+time*wind*2.2,46.)-23.;p.z=mod(p.z+23.+time*wind*.9,46.)-23.;p.y=mod(p.y-time*13.,30.)-6.;p+=end*vec3(wind*.14,-.65,wind*.055);
 vAlpha=strength*.36*(1.-smoothstep(12.,23.,length(p.xz)))*smoothstep(.7,2.,length(p));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}
 `,fragmentShader:`
 varying float vAlpha;void main(){gl_FragColor=vec4(.66,.76,.84,vAlpha);}
 `})
 const rain=new T.LineSegments(g,mat);rain.frustumCulled=false;rain.visible=false;return rain
}

/** Only a small reusable pool casts local illumination; no per-lamp shadow maps. */
export function lampPool(base:T.Group,scene:T.Scene){
 const positions:T.Vector3[]=[];let refreshNeeded=true
 const lights=Array.from({length:4},()=>{const l=new T.PointLight(0xffc078,0,21,2);l.visible=false;scene.add(l);return l})
 let lastX=Infinity,lastZ=Infinity,lastNear:T.Vector3[]=[]
 function collect(){if(refreshNeeded){positions.length=0;const m=new T.Matrix4();base.traverse(heads=>{if(heads.name==='streetlight-heads'&&heads instanceof T.InstancedMesh)for(let i=0;i<heads.count;i++){heads.getMatrixAt(i,m);positions.push(new T.Vector3().setFromMatrixPosition(m))}});lastX=Infinity;refreshNeeded=false}}
 return {get count(){collect();return positions.length},refresh(){refreshNeeded=true},update(x:number,z:number,night:number,aerial:boolean){
  collect()
  if(Math.hypot(x-lastX,z-lastZ)>6||!Number.isFinite(lastX)){lastNear=positions.map(p=>({p,d:Math.hypot(p.x-x,p.z-z)})).filter(v=>v.d<40).sort((a,b)=>a.d-b.d).slice(0,4).map(v=>v.p);lastX=x;lastZ=z}
  let active=0
  for(let i=0;i<lights.length;i++){const l=lights[i],p=lastNear[i];l.visible=!!p&&!aerial&&night>.045;l.intensity=l.visible?night*85:0;if(p)l.position.copy(p).y-=.22;if(l.visible)active++}
  return active
 }}
}
type Materials=ReturnType<typeof makeMaterials>
export function applyAtmosphere(s:AtmosphereSample,sky:ReturnType<typeof createSky>,sun:T.DirectionalLight,moon:T.DirectionalLight,ambient:T.HemisphereLight,scene:T.Scene,materials:Materials,altitude:number,aerial:boolean){
 const u=sky.material.uniforms;u.top.value.copy(s.sky);u.horizon.value.copy(s.horizon);u.sunDir.value.copy(s.direction);u.cloudAmount.value=s.climate.cloud;u.sunGlow.value=s.sunGlow;u.stars.value=s.stars;u.night.value=s.night;u.wind.value=s.climate.wind;u.storm.value=s.climate.rain
 sun.color.copy(s.sunColor);sun.intensity=s.intensity;moon.intensity=s.moonIntensity;moon.position.copy(s.direction).multiplyScalar(-100);ambient.color.copy(s.hemiSky);ambient.groundColor.copy(s.hemiGround);ambient.intensity=s.ambient;scene.environmentIntensity=s.environment
 const f=fogRange(s.climate,altitude,aerial)
 if(scene.fog instanceof T.Fog){scene.fog.color.copy(s.fog);scene.fog.near=f.near;scene.fog.far=f.far}else scene.fog=new T.Fog(s.fog,f.near,f.far)
 materials.lamp.emissiveIntensity=s.night*2.4;materials.litGlass.emissiveIntensity=s.night*.95;if(materials.shopWindow){materials.shopWindow.emissiveIntensity=s.night*.78;materials.shopWindow.roughness=.50-s.climate.wet*.12}if(materials.houseWindow)materials.houseWindow.emissiveIntensity=s.night*.92
 const wet=s.climate.wet;materials.asphalt.color.setHex(0x666567).lerp(new T.Color(0x363a40),wet);materials.asphalt.roughness=1-wet*.71;materials.concrete.roughness=1-wet*.5;if(materials.sidewalk){materials.sidewalk.color.setHex(0xc4bfb0).lerp(new T.Color(0x8a8b84),wet*.68);materials.sidewalk.roughness=1-wet*.54}if(materials.curb)materials.curb.roughness=1-wet*.42;if(materials.streetWear){materials.streetWear.color.setHex(0xffffff).lerp(new T.Color(0x8c9295),wet*.75);materials.streetWear.roughness=.96-wet*.54}materials.roof.roughness=1-wet*.44
 materials.foliage.userData.windStrength.value=s.climate.wind;if(materials.foliage.userData.leafLight)materials.foliage.userData.leafLight.value=(1-s.night)*(.035+.03*s.climate.sun);if(materials.bark)materials.bark.color.setHex(0xffffff).lerp(new T.Color(0xc0bcb3),wet*.43)
}
export function animateEnvironment(s:AtmosphereSample,time:number,sky:ReturnType<typeof createSky>,rain:ReturnType<typeof createRain>,materials:Materials,position:T.Vector3,aerial:boolean){
 sky.material.uniforms.time.value=time;materials.foliage.userData.windTime.value=time
 rain.visible=s.climate.rain>.015&&!aerial;rain.position.copy(position);rain.material.uniforms.time.value=time;rain.material.uniforms.wind.value=s.climate.wind;rain.material.uniforms.strength.value=s.climate.rain
 if(materials.water.normalMap){materials.water.normalMap.offset.set((time*.009)%1,(time*.006)%1)}
}

