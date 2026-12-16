import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {SpatialIndex,ground,distSegment,landmarkView,type Point} from './world.ts'
import {loadManifest,fetchTile} from './tiles.ts'
import {ChunkManager} from './streaming.ts'
import {makeMaterials} from './materials.ts'
import {buildBase,buildTile,disposeTile} from './geometry.ts'
import {heritageNames} from './heritage.ts'
import './style.css'

const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E
const canvas=el<HTMLCanvasElement>('scene'),intro=el('intro'),mini=el('mini'),crosshair=el('crosshair'),loading=el('loading')
type Mode='walk'|'aerial'
type Weather='golden'|'day'|'fog'|'night'
const presets={golden:{sky:0x6d9fbd,horizon:0xe0c4a2,fog:0xc1b7a2,near:140,far:900,sun:0xffdbad,intensity:3.1,ambient:1.05,dir:[-60,65,-145]},day:{sky:0x5795c9,horizon:0xc3d4df,fog:0xb1c5d0,near:180,far:1080,sun:0xfff5df,intensity:3.1,ambient:1.3,dir:[-70,180,-85]},fog:{sky:0x9ba7ac,horizon:0xc4c8c3,fog:0xb0b9b6,near:24,far:230,sun:0xd9e4e4,intensity:.7,ambient:2.5,dir:[-80,150,-80]},night:{sky:0x172f52,horizon:0x61738f,fog:0x52647b,near:70,far:700,sun:0x8daddb,intensity:.55,ambient:.85,dir:[-110,80,95]}}
async function boot(){
 const url=new URL(location.href),manifest=await loadManifest(url),world=manifest.overview,scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.25,1800)
 el('loadtext').textContent='Building the continuous terrain and street grid…'
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06
 renderer.outputColorSpace=T.SRGBColorSpace
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;scene.environmentIntensity=.25;room.dispose();pmrem.dispose()
 const g=(x:number,z:number)=>ground(world.terrain,x,z)
 const sky=new T.Mesh(new T.SphereGeometry(1200,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color()},horizon:{value:new T.Color()},sunDir:{value:new T.Vector3()},cloudAmount:{value:.65},sunGlow:{value:1.}},vertexShader:`varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec3 vDir;uniform vec3 top;uniform vec3 horizon;uniform vec3 sunDir;uniform float cloudAmount;uniform float sunGlow;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}
 float fbm(vec2 p){float v=0.;float a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.05+vec2(1.71,3.14);a*=.48;}return v;}
 void main(){vec3 d=normalize(vDir);float y=clamp(d.y,0.,1.);vec3 c=mix(horizon,top,pow(y,.44));float s=max(dot(d,normalize(sunDir)),0.);
 vec2 uv=d.xz/(max(d.y,0.)+.20)*3.2;
 float f=fbm(uv+vec2(12.,4.));float clouds=smoothstep(.45,.69,f)*smoothstep(.02,.24,d.y)*cloudAmount;
 vec3 cloudColor=mix(horizon*.85,vec3(.83,.85,.85),smoothstep(.48,.65,f));
 c=mix(c,cloudColor,clouds*.83);
 c+=sunGlow*(vec3(.40,.21,.07)*pow(s,28.)+vec3(1.4,1.05,.65)*smoothstep(.9995,.99988,s));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}))
 scene.add(sky)
 const sun=new T.DirectionalLight(0xffddb0,2.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-100,right:100,top:100,bottom:-100,near:1,far:400});sun.shadow.bias=-.00014;sun.shadow.normalBias=.09;sun.shadow.autoUpdate=false;scene.add(sun,sun.target)
 const ambient=new T.HemisphereLight(0xc4d8e5,0x6d6655,1.4);scene.add(ambient)
 const materials=makeMaterials(),index=new SpatialIndex(world.buildings)
 scene.add(buildBase(world,materials,index))
 const sectors=new T.Group();sectors.name='Streamed sectors';scene.add(sectors)
 const streamer=new ChunkManager(manifest.tiles,{
  fetch:(desc,signal)=>fetchTile(url,desc,signal),
  build:(tile,lod)=>buildTile(world,tile,materials,index,lod),
  attach:(group)=>sectors.add(group),
  dispose:(group)=>disposeTile(group,materials)
 })
 window.addEventListener('pagehide',e=>{if(!e.persisted)streamer.dispose()},{once:true})
 el('loadtext').textContent='Streaming the neighbourhood around Victoria Square…'
 let mode:Mode='walk',weather:Weather='golden',started=false,yaw=2.16,pitch=-.02,x=world.spawn[0],z=world.spawn[1],flyY=260,followY=g(x,z)+1.7
 const keys=new Set<string>(),pos=new T.Vector3();let lastShadowX=Infinity,lastShadowZ=Infinity
 const reset=()=>{x=world.spawn[0];z=world.spawn[1];yaw=2.16;pitch=-.02;followY=g(x,z)+1.7;flyY=260}
 const syncFog=()=>{const p=presets[weather];scene.fog=new T.Fog(p.fog,mode==='aerial'?p.near+flyY*.85:p.near,mode==='aerial'?p.far+flyY*1.25:Math.min(p.far,780))}
 const applyWeather=(w:Weather)=>{weather=w;const p=presets[w];sky.material.uniforms.top.value.setHex(p.sky);sky.material.uniforms.horizon.value.setHex(p.horizon);sky.material.uniforms.sunDir.value.set(...p.dir as [number,number,number]).normalize();sky.material.uniforms.cloudAmount.value=w==='fog'?.24:w==='night'?.28:.74;sky.material.uniforms.sunGlow.value=w==='fog'?.10:w==='night'?.025:1;syncFog();sun.color.setHex(p.sun);sun.intensity=p.intensity;ambient.intensity=p.ambient;lastShadowX=Infinity}
 const setMode=(v:Mode)=>{mode=v;applyWeather(weather);camera.near=v==='aerial'?4:.25;camera.updateProjectionMatrix();el('mode').textContent=v==='walk'?'Aerial view':'Street view';if(v==='aerial'){document.exitPointerLock?.();pitch=-1.02;flyY=260;syncFog()}else{pitch=-.02;if(index.blocked(x,z)){const ox=x,oz=z;let found=false;for(let a=1;a<=30&&!found;a++){for(let n=0;n<16;n++){const px=ox+Math.cos(n*Math.PI/8)*a,pz=oz+Math.sin(n*Math.PI/8)*a;if(!index.blocked(px,pz)&&px>world.bounds[0]+2&&px<world.bounds[2]-2&&pz>world.bounds[1]+2&&pz<world.bounds[3]-2){x=px;z=pz;found=true;break}}}if(!found)reset()}followY=g(x,z)+1.7};crosshair.hidden=v!=='walk'||!started;el('hint').textContent=v==='walk'?'WASD · Mouse to look · Shift run · V aerial view · Esc release':'WASD pan · Drag to rotate · Scroll to zoom · V street view'}
 const visit=el<HTMLSelectElement>('landmark')
 for(const name of heritageNames){const building=world.buildings.find(b=>b.name===name);if(!building)continue;const viewpoint=landmarkView(building,world,index);if(!viewpoint)continue;const option=document.createElement('option');option.value=name;option.textContent=name==='Station'?'Railway Station':name;visit.append(option)}
 visit.onchange=()=>{const name=visit.value;visit.value='';visit.blur();if(!name)return;const b=world.buildings.find(b=>b.name===name);const v=b?landmarkView(b,world,index):null;if(!v)return;document.exitPointerLock?.();keys.clear();started=true;intro.hidden=true;mini.hidden=false;setMode('walk');x=v.x;z=v.z;yaw=v.yaw;pitch=v.pitch;followY=g(x,z)+1.72;lastShadowX=Infinity}
 const start=()=>{started=true;intro.hidden=true;mini.hidden=false;crosshair.hidden=mode!=='walk';if(matchMedia('(pointer:coarse)').matches)el('touch').hidden=false;else if(mode==='walk')void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})}
 el('start').onclick=start;el('mode').onclick=()=>{if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='walk'?'aerial':'walk')};el('reset').onclick=()=>{reset();setMode('walk')};el<HTMLSelectElement>('weather').onchange=e=>{const select=e.target as HTMLSelectElement;applyWeather(select.value as Weather);select.blur()}
 canvas.addEventListener('click',()=>{if(!started)start();else if(mode==='walk'&&!matchMedia('(pointer:coarse)').matches)void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})})
 const credits=el<HTMLDialogElement>('credits');el('details').onclick=()=>{document.exitPointerLock?.();keys.clear();credits.showModal()};el('close').onclick=()=>credits.close()
 el('counts').innerHTML=[['Road segments',world.roads.length],['Buildings',world.buildings.length],['LiDAR matched',world.buildings.filter(b=>b.lidar).length],['Heritage-specific buildings',world.buildings.filter(b=>heritageNames.includes(b.name||'')).length],['Survey tree locations',manifest.stats.trees],['Streaming sectors',manifest.tiles.length],['District',(((world.bounds[2]-world.bounds[0])*(world.bounds[3]-world.bounds[1]))/1e6).toFixed(2)+' km²']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')
 document.addEventListener('keydown',e=>{if(credits.open||e.target instanceof HTMLSelectElement)return;keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyV'&&!e.repeat){if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='walk'?'aerial':'walk')}if(e.code==='KeyR'&&!e.repeat)reset()})
 document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)keys.clear()})
 function look(dx:number,dy:number){yaw-=dx*.0022;pitch=T.MathUtils.clamp(pitch-dy*.0022,-1.42,1.35)}
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&mode==='walk')look(e.movementX,e.movementY)})
 let drag:Point|null=null;canvas.addEventListener('pointerdown',e=>{if(mode==='aerial'||e.pointerType==='touch'||document.pointerLockElement!==canvas){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}})
 canvas.addEventListener('pointermove',e=>{if(drag){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}})
 canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('wheel',e=>{if(mode==='aerial'){const old=flyY;flyY=T.MathUtils.clamp(flyY+e.deltaY*.32,45,750);pitch=T.MathUtils.clamp(pitch-(flyY-old)*.00075,-1.42,1.35);syncFog();e.preventDefault()}},{passive:false})
 document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{const key=b.dataset.key!;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key)};b.onpointerup=b.onpointercancel=()=>keys.delete(key)})
 const map=el<HTMLCanvasElement>('map'),ctx=map.getContext('2d')!,base=document.createElement('canvas');base.width=base.height=240;const bc=base.getContext('2d')!,B=world.bounds,scale=240/(B[2]-B[0]),mx=(v:number)=>(v-B[0])*scale,mz=(v:number)=>(v-B[1])*scale
 bc.fillStyle='#85987b';bc.fillRect(0,0,240,240);for(const b of world.buildings){bc.beginPath();b.points.forEach((p,i)=>i?bc.lineTo(mx(p[0]),mz(p[1])):bc.moveTo(mx(p[0]),mz(p[1])));bc.closePath();bc.fillStyle=b.landmark?'#a67858':'#d8cbb1';bc.fill()}for(const r of world.roads){bc.beginPath();r.points.forEach((p,i)=>i?bc.lineTo(mx(p[0]),mz(p[1])):bc.moveTo(mx(p[0]),mz(p[1])));bc.strokeStyle='#425049';bc.lineWidth=Math.max(.8,r.width*scale);bc.stroke()}
 const bootTime=performance.now();let ready=false,previous=bootTime,lastUI=0,frameCount=0,dirty=true;const lastRendered=new T.Vector3(Infinity,Infinity,Infinity);let renderedYaw=Infinity,renderedPitch=Infinity
 const boundary=(a:number,b:number)=>a>B[0]+2&&a<B[2]-2&&b>B[1]+2&&b<B[3]-2
 const resize=()=>{dirty=true;renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
 window.addEventListener('resize',resize);resize();applyWeather('golden')
 function frame(now:number){const dt=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now
 if(started&&!credits.open){const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),side=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),speed=(mode==='aerial'?Math.max(20,flyY*.37):(keys.has('ShiftLeft')||keys.has('ShiftRight')?6.5:3.0))*dt
 if(keys.has('ArrowLeft'))yaw+=dt*1.35;if(keys.has('ArrowRight'))yaw-=dt*1.35
 const n=Math.hypot(forward,side)||1,dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed/n,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed/n
 if(boundary(x+dx,z)&&(mode==='aerial'||!index.blocked(x+dx,z)))x+=dx
 if(boundary(x,z+dz)&&(mode==='aerial'||!index.blocked(x,z+dz)))z+=dz}
 followY=T.MathUtils.lerp(followY,g(x,z)+1.72,1-Math.exp(-dt*12));pos.set(x,mode==='walk'?followY:g(x,z)+flyY,z);camera.position.copy(pos);camera.rotation.set(pitch,yaw,0,'YXZ');sky.position.copy(camera.position)
 if(streamer.update(x,z,mode==='aerial'?flyY:0,mode,now)){dirty=true;sun.shadow.needsUpdate=true}
 const stats=streamer.stats()
 if(!ready&&(stats.nearReady===stats.nearWanted&&stats.nearReady>0||now-bootTime>12000)){ready=true;loading.hidden=true;intro.hidden=false;mini.hidden=false}
 if(!ready)el('loadtext').textContent=`Streaming nearby streets · ${stats.nearReady}/${stats.nearWanted} detailed sectors${stats.errors?' · retrying':''}`
 if(Math.hypot(x-lastShadowX,z-lastShadowZ)>12||!Number.isFinite(lastShadowX)){const p=presets[weather];sun.target.position.set(x,g(x,z),z);sun.position.copy(sun.target.position).add(new T.Vector3(...p.dir as [number,number,number]));sun.target.updateMatrixWorld();lastShadowX=x;lastShadowZ=z;sun.shadow.needsUpdate=true;dirty=true}
 if(dirty||lastRendered.distanceToSquared(pos)>.000001||Math.abs(renderedYaw-yaw)>.00001||Math.abs(renderedPitch-pitch)>.00001){renderer.render(scene,camera);lastRendered.copy(pos);renderedYaw=yaw;renderedPitch=pitch;dirty=false;frameCount++}
 if(now-lastUI>150){lastUI=now;ctx.drawImage(base,0,0);ctx.save();ctx.translate(mx(x),mz(z));ctx.rotate(-yaw);ctx.fillStyle='#f4c76c';ctx.strokeStyle='#24372d';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(0,2);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 el('coords').textContent=Math.round(Math.abs(x))+' m '+(x<0?'W':'E')+' · '+Math.round(Math.abs(z))+' m '+(z<0?'N':'S');let name='Downtown Amherst',distance=Infinity;for(const road of world.roads){if(!road.name)continue;for(let i=1;i<road.points.length;i++){const a=distSegment(x,z,road.points[i-1],road.points[i]);if(a<distance){distance=a;name=road.name}}}if(Math.hypot(x,z)<34)name='Victoria Square';el('place').textContent=name;el('altitude').textContent=' · '+g(x,z).toFixed(1)+' m elevation';canvas.dataset.frames=String(frameCount);canvas.dataset.position=x.toFixed(2)+','+z.toFixed(2)
 const stream=el('stream');stream.textContent=stats.errors?`Retrying ${stats.errors} sector(s) · ${stats.loaded}/${stats.wanted}`:`${stats.loaded}/${stats.wanted} sectors · ${stats.near} detailed`;stream.title=`Near ${stats.near} · Mid ${stats.mid} · Far ${stats.far} · ${stats.pending} pending`
 canvas.dataset.sectors=String(stats.loaded);canvas.dataset.wanted=String(stats.wanted);canvas.dataset.near=String(stats.near);canvas.dataset.mid=String(stats.mid);canvas.dataset.far=String(stats.far);canvas.dataset.pending=String(stats.pending);canvas.dataset.errors=String(stats.errors);canvas.dataset.evictions=String(stats.evictions);canvas.dataset.triangles=String(renderer.info.render.triangles);canvas.dataset.calls=String(renderer.info.render.calls)}
 requestAnimationFrame(frame)}
 requestAnimationFrame(frame)
}
boot().catch(e=>{console.error(e);el('loadtext').textContent='Unable to load 3D scene. Use a WebGL 2 capable desktop browser. '+String(e);})
