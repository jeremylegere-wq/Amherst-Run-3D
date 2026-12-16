import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {SpatialIndex,ground,distSegment,landmarkView,type Point} from './world.ts'
import {loadManifest,fetchTile} from './tiles.ts'
import {ChunkManager} from './streaming.ts'
import {makeMaterials} from './materials.ts'
import {buildBase,buildTile,disposeTile} from './geometry.ts'
import {heritageNames} from './heritage.ts'
import {climates,weatherNames,formatHour,advanceHour,blendClimate,sampleAtmosphere,type Weather} from './atmosphere.ts'
import {createSky,createRain,lampPool,applyAtmosphere,animateEnvironment} from './environment.ts'
import {AmbientAudio} from './ambient-audio.ts'
import './style.css'

const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E
const canvas=el<HTMLCanvasElement>('scene'),intro=el('intro'),mini=el('mini'),crosshair=el('crosshair'),loading=el('loading')
type Mode='walk'|'aerial'
async function boot(){
 const url=new URL(location.href),manifest=await loadManifest(url),world=manifest.overview,scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.25,1800)
 el('loadtext').textContent='Building the continuous terrain and street grid…'
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06
 renderer.outputColorSpace=T.SRGBColorSpace
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;scene.environmentIntensity=.25;room.dispose();pmrem.dispose()
 const g=(x:number,z:number)=>ground(world.terrain,x,z)
 const sky=createSky(),rain=createRain();scene.add(sky,rain)
 const sun=new T.DirectionalLight(0xffddb0,2.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-100,right:100,top:100,bottom:-100,near:1,far:400});sun.shadow.bias=-.00014;sun.shadow.normalBias=.09;sun.shadow.autoUpdate=false;scene.add(sun,sun.target)
 const moon=new T.DirectionalLight(0xa9c5ff,.15),ambient=new T.HemisphereLight(0xc4d8e5,0x6d6655,1.4);scene.add(ambient,moon)
 const materials=makeMaterials(),index=new SpatialIndex(world.buildings)
 const baseWorld=buildBase(world,materials,index);scene.add(baseWorld);const streetlights=lampPool(baseWorld,scene),audio=new AmbientAudio()
 const sectors=new T.Group();sectors.name='Streamed sectors';scene.add(sectors)
 const streamer=new ChunkManager(manifest.tiles,{
  fetch:(desc,signal)=>fetchTile(url,desc,signal),
  build:(tile,lod)=>buildTile(world,tile,materials,index,lod),
  attach:(group)=>sectors.add(group),
  dispose:(group)=>disposeTile(group,materials)
 })
 window.addEventListener('pagehide',e=>{if(!e.persisted){streamer.dispose();audio.dispose()}});document.addEventListener('visibilitychange',()=>audio.visibility(document.hidden))
 el('loadtext').textContent='Streaming the neighbourhood around Victoria Square…'
 let mode:Mode='walk',weather:Weather='clear',started=false,yaw=2.16,pitch=-.02,x=world.spawn[0],z=world.spawn[1],flyY=260,followY=g(x,z)+1.7
 const keys=new Set<string>(),pos=new T.Vector3();let lastShadowX=Infinity,lastShadowZ=Infinity
 const lastLightDirection=new T.Vector3(),latitude=world.source.origin[0]
 let hour=18.15,climate={...climates.clear},climateFrom=climate,blend=1,cycle=false,motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,motionTime=0
 let sample=sampleAtmosphere(hour,latitude,climate),atmosphereDirty=true,forceAtmosphere=true,lastAtmosphere=0,lastVisualRender=0,activeLamps=0
 const panel=el('environment-panel'),environmentButton=el<HTMLButtonElement>('environment'),clock=el<HTMLInputElement>('clock'),clockLabel=el('clock-label'),weatherSelect=el<HTMLSelectElement>('weather'),motionToggle=el<HTMLInputElement>('motion'),cycleToggle=el<HTMLInputElement>('cycle'),soundButton=el<HTMLButtonElement>('sound')
 const refreshControls=()=>{environmentButton.textContent=`Atmosphere · ${formatHour(hour)}`;environmentButton.title=`Simulated ${formatHour(hour)} · ${weatherNames[weather]}`;clockLabel.textContent=formatHour(hour);clock.value=String(hour);weatherSelect.value=weather;motionToggle.checked=motion;cycleToggle.checked=cycle}
 const changeTime=(value:number)=>{hour=Math.max(0,Math.min(23.999,value));forceAtmosphere=true;atmosphereDirty=true;refreshControls()}
 const reset=()=>{x=world.spawn[0];z=world.spawn[1];yaw=2.16;pitch=-.02;followY=g(x,z)+1.7;flyY=260}
 const syncFog=()=>{forceAtmosphere=true;atmosphereDirty=true}
 const showEnvironment=(visible:boolean)=>{panel.hidden=!visible;environmentButton.setAttribute('aria-expanded',String(visible));if(visible){document.exitPointerLock?.();keys.clear()}}
 environmentButton.onclick=()=>showEnvironment(panel.hidden)
 el('environment-close').onclick=()=>showEnvironment(false)
 clock.oninput=()=>{cycle=false;changeTime(Number(clock.value))}
 document.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach(b=>b.onclick=()=>{cycle=false;changeTime(Number(b.dataset.hour))})
 weatherSelect.onchange=()=>{weather=weatherSelect.value as Weather;climateFrom={...climate};blend=0;forceAtmosphere=true;refreshControls()}
 motionToggle.onchange=()=>{motion=motionToggle.checked;forceAtmosphere=true}
 cycleToggle.onchange=()=>{cycle=cycleToggle.checked;forceAtmosphere=true}
 soundButton.onclick=async()=>{soundButton.disabled=true;const wasOn=soundButton.getAttribute('aria-pressed')==='true',enabled=await audio.toggle();soundButton.textContent=enabled?'Sound on':'Sound off';soundButton.title=!wasOn&&!enabled?'Audio unavailable; try again in a Web Audio capable browser.':'';soundButton.setAttribute('aria-pressed',String(enabled));soundButton.disabled=false}
 refreshControls()
 const setMode=(v:Mode)=>{mode=v;syncFog();camera.near=v==='aerial'?4:.25;camera.updateProjectionMatrix();el('mode').textContent=v==='walk'?'Aerial view':'Street view';if(v==='aerial'){document.exitPointerLock?.();pitch=-1.02;flyY=260;syncFog()}else{pitch=-.02;if(index.blocked(x,z)){const ox=x,oz=z;let found=false;for(let a=1;a<=30&&!found;a++){for(let n=0;n<16;n++){const px=ox+Math.cos(n*Math.PI/8)*a,pz=oz+Math.sin(n*Math.PI/8)*a;if(!index.blocked(px,pz)&&px>world.bounds[0]+2&&px<world.bounds[2]-2&&pz>world.bounds[1]+2&&pz<world.bounds[3]-2){x=px;z=pz;found=true;break}}}if(!found)reset()}followY=g(x,z)+1.7};crosshair.hidden=v!=='walk'||!started;el('hint').textContent=v==='walk'?'WASD · Mouse to look · Shift run · V aerial view · Esc release':'WASD pan · Drag to rotate · Scroll to zoom · V street view'}
 const visit=el<HTMLSelectElement>('landmark')
 for(const name of heritageNames){const building=world.buildings.find(b=>b.name===name);if(!building)continue;const viewpoint=landmarkView(building,world,index);if(!viewpoint)continue;const option=document.createElement('option');option.value=name;option.textContent=name==='Station'?'Railway Station':name;visit.append(option)}
 visit.onchange=()=>{const name=visit.value;visit.value='';visit.blur();if(!name)return;const b=world.buildings.find(b=>b.name===name);const v=b?landmarkView(b,world,index):null;if(!v)return;document.exitPointerLock?.();keys.clear();started=true;intro.hidden=true;mini.hidden=false;setMode('walk');x=v.x;z=v.z;yaw=v.yaw;pitch=v.pitch;followY=g(x,z)+1.72;lastShadowX=Infinity}
 const start=()=>{started=true;intro.hidden=true;mini.hidden=false;crosshair.hidden=mode!=='walk';if(matchMedia('(pointer:coarse)').matches)el('touch').hidden=false;else if(mode==='walk')void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})}
 el('start').onclick=start;el('mode').onclick=()=>{if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='walk'?'aerial':'walk')};el('reset').onclick=()=>{reset();setMode('walk')}
 canvas.addEventListener('click',()=>{if(!panel.hidden){showEnvironment(false);return}if(!started)start();else if(mode==='walk'&&!matchMedia('(pointer:coarse)').matches)void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})})
 const credits=el<HTMLDialogElement>('credits');el('details').onclick=()=>{document.exitPointerLock?.();keys.clear();credits.showModal()};el('close').onclick=()=>credits.close()
 el('counts').innerHTML=[['Road segments',world.roads.length],['Buildings',world.buildings.length],['LiDAR matched',world.buildings.filter(b=>b.lidar).length],['Heritage-specific buildings',world.buildings.filter(b=>heritageNames.includes(b.name||'')).length],['Survey tree locations',manifest.stats.trees],['Procedural streetlights',streetlights.count],['Streaming sectors',manifest.tiles.length],['District',(((world.bounds[2]-world.bounds[0])*(world.bounds[3]-world.bounds[1]))/1e6).toFixed(2)+' km²']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')
 document.addEventListener('keydown',e=>{if(e.code==='Escape'&&!panel.hidden){showEnvironment(false);return}if(credits.open||!panel.hidden||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code)))return;keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyV'&&!e.repeat){if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='walk'?'aerial':'walk')}if(e.code==='KeyR'&&!e.repeat)reset()})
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
 window.addEventListener('resize',resize);resize();syncFog()
 function frame(now:number){const elapsed=Math.min(.25,Math.max(0,(now-previous)/1000)),dt=Math.min(.05,elapsed);previous=now
 const active=started&&!credits.open&&!document.hidden
 if(active&&motion)motionTime+=elapsed
 if(active&&cycle){hour=advanceHour(hour,elapsed);atmosphereDirty=true}
 if(blend<1){blend=Math.min(1,blend+elapsed/1.8);climate=blendClimate(climateFrom,climates[weather],blend*blend*(3-2*blend));atmosphereDirty=true}
 if(started&&!credits.open&&panel.hidden){const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),side=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),speed=(mode==='aerial'?Math.max(20,flyY*.37):(keys.has('ShiftLeft')||keys.has('ShiftRight')?6.5:3.0))*dt
 if(keys.has('ArrowLeft'))yaw+=dt*1.35;if(keys.has('ArrowRight'))yaw-=dt*1.35
 const n=Math.hypot(forward,side)||1,dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed/n,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed/n
 if(boundary(x+dx,z)&&(mode==='aerial'||!index.blocked(x+dx,z)))x+=dx
 if(boundary(x,z+dz)&&(mode==='aerial'||!index.blocked(x,z+dz)))z+=dz}
 followY=T.MathUtils.lerp(followY,g(x,z)+1.72,1-Math.exp(-dt*12));pos.set(x,mode==='walk'?followY:g(x,z)+flyY,z);camera.position.copy(pos);camera.rotation.set(pitch,yaw,0,'YXZ');sky.position.copy(camera.position)
 if(streamer.update(x,z,mode==='aerial'?flyY:0,mode,now)){dirty=true;sun.shadow.needsUpdate=true}
 const stats=streamer.stats()
 if(!ready&&(stats.nearReady===stats.nearWanted&&stats.nearReady>0||now-bootTime>12000)){ready=true;loading.hidden=true;intro.hidden=false;mini.hidden=false}
 if(!ready)el('loadtext').textContent=`Streaming nearby streets · ${stats.nearReady}/${stats.nearWanted} detailed sectors${stats.errors?' · retrying':''}`
 if(forceAtmosphere||(atmosphereDirty&&now-lastAtmosphere>=67)){sample=sampleAtmosphere(hour,latitude,climate);applyAtmosphere(sample,sky,sun,moon,ambient,scene,materials,flyY,mode==='aerial');lastAtmosphere=now;atmosphereDirty=false;forceAtmosphere=false;dirty=true}
 animateEnvironment(sample,motionTime,sky,rain,materials,pos,mode==='aerial')
 activeLamps=streetlights.update(x,z,sample.night,mode==='aerial')
 const sunShadows=sample.intensity>.18
 if(sun.castShadow!==sunShadows){sun.castShadow=sunShadows;dirty=true}
 if(Math.hypot(x-lastShadowX,z-lastShadowZ)>12||!Number.isFinite(lastShadowX)||lastLightDirection.distanceToSquared(sample.lightDirection)>.0004){sun.target.position.set(x,g(x,z),z);sun.position.copy(sun.target.position).addScaledVector(sample.lightDirection,188);sun.target.updateMatrixWorld();lastLightDirection.copy(sample.lightDirection);lastShadowX=x;lastShadowZ=z;sun.shadow.needsUpdate=sunShadows;dirty=true}
 if(dirty||(active&&motion&&now-lastVisualRender>=83)||lastRendered.distanceToSquared(pos)>.000001||Math.abs(renderedYaw-yaw)>.00001||Math.abs(renderedPitch-pitch)>.00001){renderer.render(scene,camera);lastRendered.copy(pos);renderedYaw=yaw;renderedPitch=pitch;dirty=false;frameCount++;lastVisualRender=now}
 if(now-lastUI>150){lastUI=now;if(cycle)refreshControls();audio.update(climate.wind,climate.rain,sample.night,mode==='aerial');ctx.drawImage(base,0,0);ctx.save();ctx.translate(mx(x),mz(z));ctx.rotate(-yaw);ctx.fillStyle='#f4c76c';ctx.strokeStyle='#24372d';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(0,2);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 el('coords').textContent=Math.round(Math.abs(x))+' m '+(x<0?'W':'E')+' · '+Math.round(Math.abs(z))+' m '+(z<0?'N':'S');let name='Downtown Amherst',distance=Infinity;for(const road of world.roads){if(!road.name)continue;for(let i=1;i<road.points.length;i++){const a=distSegment(x,z,road.points[i-1],road.points[i]);if(a<distance){distance=a;name=road.name}}}if(Math.hypot(x,z)<34)name='Victoria Square';el('place').textContent=name;el('altitude').textContent=' · '+g(x,z).toFixed(1)+' m elevation';canvas.dataset.frames=String(frameCount);canvas.dataset.position=x.toFixed(2)+','+z.toFixed(2)
 const stream=el('stream');stream.textContent=stats.errors?`Retrying ${stats.errors} sector(s) · ${stats.loaded}/${stats.wanted}`:`${stats.loaded}/${stats.wanted} sectors · ${stats.near} detailed`;stream.title=`Near ${stats.near} · Mid ${stats.mid} · Far ${stats.far} · ${stats.pending} pending`
 canvas.dataset.sectors=String(stats.loaded);canvas.dataset.wanted=String(stats.wanted);canvas.dataset.near=String(stats.near);canvas.dataset.mid=String(stats.mid);canvas.dataset.far=String(stats.far);canvas.dataset.pending=String(stats.pending);canvas.dataset.errors=String(stats.errors);canvas.dataset.evictions=String(stats.evictions);canvas.dataset.triangles=String(renderer.info.render.triangles);canvas.dataset.calls=String(renderer.info.render.calls)
 canvas.dataset.hour=hour.toFixed(3);canvas.dataset.weather=weather;canvas.dataset.weatherBlend=blend.toFixed(2);canvas.dataset.sunElevation=sample.direction.y.toFixed(3);canvas.dataset.night=sample.night.toFixed(3);canvas.dataset.rain=String(rain.visible);canvas.dataset.wetness=climate.wet.toFixed(2);canvas.dataset.motionTime=motionTime.toFixed(3);canvas.dataset.lamps=String(activeLamps);canvas.dataset.sound=String(audio.playing)}
 requestAnimationFrame(frame)}
 requestAnimationFrame(frame)
}
boot().catch(e=>{console.error(e);el('loadtext').textContent='Unable to load 3D scene. Use a WebGL 2 capable desktop browser. '+String(e);})
