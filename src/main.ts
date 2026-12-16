import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {loadWorld,ground,distSegment,type Point} from './world.ts'
import {makeMaterials} from './materials.ts'
import {buildWorld} from './geometry.ts'
import './style.css'

const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E
const canvas=el<HTMLCanvasElement>('scene'),intro=el('intro'),mini=el('mini'),crosshair=el('crosshair'),loading=el('loading')
type Mode='walk'|'aerial'
type Weather='golden'|'day'|'fog'|'night'
const presets={golden:{sky:0x96b8c6,horizon:0xe9bc87,fog:0xc2b18d,near:110,far:850,sun:0xffddb0,intensity:2.9,ambient:1.45,dir:[-150,75,95]},day:{sky:0x65a0cd,horizon:0xb7d2dc,fog:0xa6bac0,near:160,far:1080,sun:0xfff5df,intensity:3.3,ambient:1.65,dir:[-70,180,-85]},fog:{sky:0x9ba7ac,horizon:0xc4c8c3,fog:0xb0b9b6,near:24,far:230,sun:0xd9e4e4,intensity:.7,ambient:2.5,dir:[-80,150,-80]},night:{sky:0x172f52,horizon:0x61738f,fog:0x52647b,near:70,far:700,sun:0x8daddb,intensity:.55,ambient:.85,dir:[-110,80,95]}}
async function boot(){
 const world=await loadWorld(),scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.25,1800)
 el('loadtext').textContent='Building terrain, streets and architecture…'
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06
 renderer.outputColorSpace=T.SRGBColorSpace
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;scene.environmentIntensity=.35;room.dispose();pmrem.dispose()
 const g=(x:number,z:number)=>ground(world.terrain,x,z)
 const sky=new T.Mesh(new T.SphereGeometry(1200,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color()},horizon:{value:new T.Color()},sunDir:{value:new T.Vector3()}},vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vDir;uniform vec3 top;uniform vec3 horizon;uniform vec3 sunDir; void main(){vec3 d=normalize(vDir);float y=clamp(d.y,0.,1.);float g=pow(y,.48);vec3 c=mix(horizon,top,g);float s=max(dot(d,normalize(sunDir)),0.);c+=vec3(.65,.38,.13)*pow(s,32.)+vec3(1.4,1.05,.65)*smoothstep(.99955,.9999,s);gl_FragColor=vec4(c,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' .replace(';#include',';\n#include')}))
 scene.add(sky)
 const sun=new T.DirectionalLight(0xffddb0,2.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-100,right:100,top:100,bottom:-100,near:1,far:400});sun.shadow.bias=-.00014;sun.shadow.normalBias=.22;sun.shadow.autoUpdate=false;scene.add(sun,sun.target)
 const ambient=new T.HemisphereLight(0xc4d8e5,0x6d6655,1.4);scene.add(ambient)
 const built=buildWorld(world,scene,makeMaterials())
 let mode:Mode='walk',weather:Weather='golden',started=false,yaw=2.16,pitch=-.02,x=0,z=0,flyY=260,followY=g(x,z)+1.7
 const keys=new Set<string>(),pos=new T.Vector3();let lastShadowX=Infinity,lastShadowZ=Infinity
 const reset=()=>{x=world.spawn[0];z=world.spawn[1];yaw=2.16;pitch=-.02;followY=g(x,z)+1.7;flyY=260}
 const applyWeather=(w:Weather)=>{weather=w;const p=presets[w];sky.material.uniforms.top.value.setHex(p.sky);sky.material.uniforms.horizon.value.setHex(p.horizon);sky.material.uniforms.sunDir.value.set(...p.dir as [number,number,number]).normalize();scene.fog=new T.Fog(p.fog,p.near,p.far);sun.color.setHex(p.sun);sun.intensity=p.intensity;ambient.intensity=p.ambient;lastShadowX=Infinity}
 const setMode=(v:Mode)=>{mode=v;camera.near=v==='aerial'?4:.25;camera.updateProjectionMatrix();el('mode').textContent=v==='walk'?'Aerial view':'Street view';if(v==='aerial'){document.exitPointerLock?.();pitch=-.95;flyY=260}else{pitch=-.02;if(built.index.blocked(x,z)){const ox=x,oz=z;let found=false;for(let a=1;a<=30&&!found;a++){for(let n=0;n<16;n++){const px=ox+Math.cos(n*Math.PI/8)*a,pz=oz+Math.sin(n*Math.PI/8)*a;if(!built.index.blocked(px,pz)&&px>world.bounds[0]+2&&px<world.bounds[2]-2&&pz>world.bounds[1]+2&&pz<world.bounds[3]-2){x=px;z=pz;found=true;break}}}if(!found)reset()}followY=g(x,z)+1.7};crosshair.hidden=v!=='walk'||!started;el('hint').textContent=v==='walk'?'WASD · Mouse to look · Shift run · V aerial view · Esc release':'WASD pan · Drag to rotate · Scroll to zoom · V street view'}
 const start=()=>{started=true;intro.hidden=true;mini.hidden=false;crosshair.hidden=mode!=='walk';if(matchMedia('(pointer:coarse)').matches)el('touch').hidden=false;else if(mode==='walk')void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})}
 el('start').onclick=start;el('mode').onclick=()=>{if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='walk'?'aerial':'walk')};el('reset').onclick=()=>{reset();setMode('walk')};el<HTMLSelectElement>('weather').onchange=e=>{const select=e.target as HTMLSelectElement;applyWeather(select.value as Weather);select.blur()}
 canvas.addEventListener('click',()=>{if(!started)start();else if(mode==='walk'&&!matchMedia('(pointer:coarse)').matches)void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})})
 const credits=el<HTMLDialogElement>('credits');el('details').onclick=()=>{document.exitPointerLock?.();keys.clear();credits.showModal()};el('close').onclick=()=>credits.close()
 el('counts').innerHTML=[['Road segments',world.roads.length],['Buildings',world.buildings.length],['LiDAR matched',world.buildings.filter(b=>b.lidar).length],['Survey trees rendered',built.trees],['District',(((world.bounds[2]-world.bounds[0])*(world.bounds[3]-world.bounds[1]))/1e6).toFixed(2)+' km²']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')
 document.addEventListener('keydown',e=>{if(credits.open||e.target instanceof HTMLSelectElement)return;keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyV'&&!e.repeat){if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='walk'?'aerial':'walk')}if(e.code==='KeyR'&&!e.repeat)reset()})
 document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)keys.clear()})
 function look(dx:number,dy:number){yaw-=dx*.0022;pitch=T.MathUtils.clamp(pitch-dy*.0022,-1.42,1.35)}
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&mode==='walk')look(e.movementX,e.movementY)})
 let drag:Point|null=null;canvas.addEventListener('pointerdown',e=>{if(mode==='aerial'||e.pointerType==='touch'||document.pointerLockElement!==canvas){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}})
 canvas.addEventListener('pointermove',e=>{if(drag){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}})
 canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('wheel',e=>{if(mode==='aerial'){flyY=T.MathUtils.clamp(flyY+e.deltaY*.32,45,750);e.preventDefault()}},{passive:false})
 document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{const key=b.dataset.key!;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key)};b.onpointerup=b.onpointercancel=()=>keys.delete(key)})
 const map=el<HTMLCanvasElement>('map'),ctx=map.getContext('2d')!,base=document.createElement('canvas');base.width=base.height=240;const bc=base.getContext('2d')!,B=world.bounds,scale=240/(B[2]-B[0]),mx=(v:number)=>(v-B[0])*scale,mz=(v:number)=>(v-B[1])*scale
 bc.fillStyle='#85987b';bc.fillRect(0,0,240,240);for(const b of world.buildings){bc.beginPath();b.points.forEach((p,i)=>i?bc.lineTo(mx(p[0]),mz(p[1])):bc.moveTo(mx(p[0]),mz(p[1])));bc.closePath();bc.fillStyle=b.landmark?'#a67858':'#d8cbb1';bc.fill()}for(const r of world.roads){bc.beginPath();r.points.forEach((p,i)=>i?bc.lineTo(mx(p[0]),mz(p[1])):bc.moveTo(mx(p[0]),mz(p[1])));bc.strokeStyle='#425049';bc.lineWidth=Math.max(.8,r.width*scale);bc.stroke()}
 let previous=performance.now(),lastUI=0,frameCount=0
 const boundary=(a:number,b:number)=>a>B[0]+2&&a<B[2]-2&&b>B[1]+2&&b<B[3]-2
 const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
 window.addEventListener('resize',resize);resize();applyWeather('golden')
 function frame(now:number){const dt=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now
 if(started&&!credits.open){const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),side=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),speed=(mode==='aerial'?Math.max(20,flyY*.37):(keys.has('ShiftLeft')||keys.has('ShiftRight')?6.5:3.0))*dt
 if(keys.has('ArrowLeft'))yaw+=dt*1.35;if(keys.has('ArrowRight'))yaw-=dt*1.35
 const n=Math.hypot(forward,side)||1,dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed/n,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed/n
 if(boundary(x+dx,z)&&(mode==='aerial'||!built.index.blocked(x+dx,z)))x+=dx
 if(boundary(x,z+dz)&&(mode==='aerial'||!built.index.blocked(x,z+dz)))z+=dz}
 followY=T.MathUtils.lerp(followY,g(x,z)+1.72,1-Math.exp(-dt*12));pos.set(x,mode==='walk'?followY:g(x,z)+flyY,z);camera.position.copy(pos);camera.rotation.set(pitch,yaw,0,'YXZ');sky.position.copy(camera.position)
 if(Math.hypot(x-lastShadowX,z-lastShadowZ)>12||!Number.isFinite(lastShadowX)){const p=presets[weather];sun.target.position.set(x,g(x,z),z);sun.position.copy(sun.target.position).add(new T.Vector3(...p.dir as [number,number,number]));sun.target.updateMatrixWorld();lastShadowX=x;lastShadowZ=z;sun.shadow.needsUpdate=true}
 renderer.render(scene,camera);frameCount++
 if(now-lastUI>150){lastUI=now;ctx.drawImage(base,0,0);ctx.save();ctx.translate(mx(x),mz(z));ctx.rotate(-yaw);ctx.fillStyle='#f4c76c';ctx.strokeStyle='#24372d';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(0,2);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 el('coords').textContent=Math.round(Math.abs(x))+' m '+(x<0?'W':'E')+' · '+Math.round(Math.abs(z))+' m '+(z<0?'N':'S');let name='Downtown Amherst',distance=Infinity;for(const road of world.roads){if(!road.name)continue;for(let i=1;i<road.points.length;i++){const a=distSegment(x,z,road.points[i-1],road.points[i]);if(a<distance){distance=a;name=road.name}}}if(Math.hypot(x,z)<34)name='Victoria Square';el('place').textContent=name;el('altitude').textContent=' · '+g(x,z).toFixed(1)+' m elevation';canvas.dataset.frames=String(frameCount);canvas.dataset.position=x.toFixed(2)+','+z.toFixed(2)}
 requestAnimationFrame(frame)}
 requestAnimationFrame(frame);loading.hidden=true;intro.hidden=false;mini.hidden=false
}
boot().catch(e=>{console.error(e);el('loadtext').textContent='Unable to load 3D scene. Use a WebGL 2 capable desktop browser. '+String(e);})
