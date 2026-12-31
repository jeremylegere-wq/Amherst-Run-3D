import {GamepadPoller,PAD,buttonHeld,buttonPressed,inputAxis,drivePad,PadMenuRepeat,navigatePadMenu,type PadFrame} from './gamepad.ts'
import {isMobileProfile,mobileLod,mobilePixelRatio,mobileActivity,MobileVisibility} from './mobile-performance.ts'
import {GroundDetail} from './ground-detail.ts'
import {bridgeStudy} from './infrastructure.ts'
import {activityProfile} from './activity-profile.ts'
import {ParkingLife,planParking,parkingFootprint,parkingStudy} from './parking-life.ts'
import {DISTRICTS,districtAt,districtDefinition} from './districts.ts'
import {ParkActivity} from './park-activity.ts'
import {QUALITY,qualityPixelRatio,renderQuality} from './quality.ts'
import {planRoadMarks} from './road-marks.ts'
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {SpatialIndex,RoadIndex,ground,landmarkView,center,type Point} from './world.ts'
import {loadManifest,fetchTile} from './tiles.ts'
import {ChunkManager} from './streaming.ts'
import {makeMaterials} from './materials.ts'
import {buildBase,buildTile,disposeTile} from './geometry.ts'
import {heritageNames,craftedNames} from './heritage.ts'
import {climates,weatherNames,formatHour,advanceHour,blendClimate,sampleAtmosphere,type Weather} from './atmosphere.ts'
import {createSky,createRain,lampPool,applyAtmosphere,animateEnvironment} from './environment.ts'
import {DriveCamera,PhotoCamera,terrainAttitude,type CameraFrame} from './camera-rig.ts'
import {AmbientAudio,type EngineSource} from './ambient-audio.ts'
import {regionalLandmarks} from './regional-landmarks.ts'
import {footprintArea} from './architecture.ts'
import {Presentation,visualStyle,type RenderMetrics} from './presentation.ts'
import {ObstacleIndex,walkStep,findClear,type Obstacle} from './collision.ts'
import {buildGuide} from './guide.ts'
import {RouteNetwork,Journey,scenicTours,routeInstruction,pointAlong} from './routes.ts'
import {RouteArrows} from './route-view.ts'
import {GuideUI} from './guide-ui.ts'
import {crossingsFor} from './railway.ts'
import {RoadNetwork,LocalActivity,driveStep,findVehicleSpawn,vehicleFootprint,actorBlocks,actorOverlap,ACTIVITY_RANGE,type Driving,type Pose,type AgentKind} from './mobility.ts'
import {LivingActors} from './actors.ts'
import {FrameBenchmark,type BenchmarkContext} from './benchmark.ts'
import {shadowFrame} from './shadow-frame.ts'
import './style.css'

function exportFile(blob:Blob,name:string){
 const native=(window as unknown as {AmherstDownloads?:{save:(name:string,data:string,mime:string)=>void}}).AmherstDownloads
 if(native){const reader=new FileReader();reader.onload=()=>native.save(name,String(reader.result).split(',')[1],blob.type);reader.readAsDataURL(blob);return}
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)
}
const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E
const canvas=el<HTMLCanvasElement>('scene'),intro=el('intro'),mini=el('mini'),crosshair=el('crosshair'),loading=el('loading')
type Mode='walk'|'aerial'|'drive'
async function boot(){
 const url=new URL(location.href),mobile=isMobileProfile(url,matchMedia('(pointer:coarse)').matches),manifest=await loadManifest(url),world=manifest.overview,scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.25,3300)
 el('loadtext').textContent='Building the continuous terrain and street grid…'
 const pref=(key:string)=>'amherst-'+(mobile?'mobile-':'')+key
 const mobileVisibility=mobile?new MobileVisibility():null
 document.body.classList.toggle('mobile-profile',mobile);canvas.dataset.mobileProfile=String(mobile)
 let quality=mobile?'balanced' as const:renderQuality(null);try{quality=renderQuality(localStorage.getItem(pref('render-quality'))??(mobile?'balanced':null))}catch{}
 const mobileShadows=()=>mobile&&(quality==='high'||quality==='ultra')
 const shadowPixels=()=>mobile?(quality==='ultra'?2048:quality==='high'?1024:0):QUALITY[quality].shadows
 const pixelRatio=()=>mobile?mobilePixelRatio(innerWidth,innerHeight,devicePixelRatio,quality):qualityPixelRatio(devicePixelRatio,quality)
 const renderer=new T.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'high-performance'});renderer.setPixelRatio(pixelRatio());renderer.shadowMap.enabled=!mobile||mobileShadows();renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06
 renderer.outputColorSpace=T.SRGBColorSpace
 const presentation=new Presentation(renderer);presentation.setQuality(quality);let style=visualStyle(mobile?'natural':null),metrics:RenderMetrics|undefined
 try{style=visualStyle(localStorage.getItem(pref('visual-style'))??(mobile?'natural':null))}catch{}
 if(!mobile){const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;scene.environmentIntensity=.25;room.dispose();pmrem.dispose()}
 const g=(x:number,z:number)=>ground(world.terrain,x,z)
 const sky=createSky(),rain=createRain(mobile?300:900);scene.add(sky,rain)
 const sun=new T.DirectionalLight(0xffddb0,2.9);sun.castShadow=!mobile||mobileShadows();sun.shadow.mapSize.set(shadowPixels()||1024,shadowPixels()||1024);Object.assign(sun.shadow.camera,{left:-100,right:100,top:100,bottom:-100,near:1,far:400});sun.shadow.bias=-.00014;sun.shadow.normalBias=.09;sun.shadow.autoUpdate=false;scene.add(sun,sun.target)
 const moon=new T.DirectionalLight(0xa9c5ff,.15),ambient=new T.HemisphereLight(0xc4d8e5,0x6d6655,1.4);scene.add(ambient,moon)
 const materials=makeMaterials(mobile),index=new SpatialIndex(world.buildings),waterIndex=new SpatialIndex(world.water),obstacles=new ObstacleIndex()
 const register=(group:T.Group)=>{const props:Obstacle[]=[];group.traverse(o=>{if(Array.isArray(o.userData.obstacles))props.push(...o.userData.obstacles)});obstacles.set(group,props)}
 const groundDetail=new GroundDetail(world,mobile);scene.add(groundDetail.mesh)
 const baseWorld=buildBase(world,materials,index);scene.add(baseWorld);register(baseWorld);const audio=new AmbientAudio(mobile?2:4),roadIndex=new RoadIndex(world.roads),regional=regionalLandmarks(world);scene.add(regional.group)
 const inside=(x:number,z:number)=>x>world.bounds[0]+2&&x<world.bounds[2]-2&&z>world.bounds[1]+2&&z<world.bounds[3]-2
 const staticBlocked=(x:number,z:number,r=.30)=>!inside(x,z)||index.blocked(x,z,r)||obstacles.blocked(x,z,r)||(waterIndex.blocked(x,z,r)&&!roadIndex.blocked(x,z))
 const network=new RoadNetwork(world.roads),activity=new LocalActivity(network),parkActivity=new ParkActivity(world.parkPaths??[]),parking=new ParkingLife(planParking(world,index,roadIndex)),living=new LivingActors(g);scene.add(living.group)
 let playerCar:Driving|null=null
 const rig=new DriveCamera(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let photo:PhotoCamera|null=null,walkDistance=0,capturePending=false,captureCount=0
 const blocked=(x:number,z:number)=>staticBlocked(x,z)||activity.blocked(x,z)||parkActivity.blocked(x,z)||parking.blocked(x,z)||!!(playerCar&&actorBlocks(playerCar,'car',x,z))
 const carStaticClear=(p:Pose)=>vehicleFootprint(p).every(([x,z])=>!staticBlocked(x,z,.57))
 const carClear=(p:Pose)=>carStaticClear(p)&&vehicleFootprint(p).every(([x,z])=>!activity.blocked(x,z,.57)&&!parkActivity.blocked(x,z,.57)&&!parking.blocked(x,z,.57))
 const actorClear=(p:Pose,kind:AgentKind)=>!parking.cars.some(a=>actorOverlap(p,kind,a.pose,'car',.27))&&!parkActivity.blocked(p.x,p.z,kind==='car'?1.3:.35)&&(!playerCar||!actorOverlap(p,kind,playerCar,'car',.2))&&(kind==='car'?roadIndex.clearance(p.x,p.z,8)<-.35&&carStaticClear(p):roadIndex.clearance(p.x,p.z,8)>.23&&!staticBlocked(p.x,p.z,.28))
 const sectors=new T.Group();sectors.name='Streamed sectors';scene.add(sectors);const streetlights=lampPool(sectors,scene)
 const streamer=new ChunkManager(manifest.tiles,{
  fetch:(desc,signal)=>fetchTile(url,desc,signal),
  build:(tile,lod)=>buildTile(world,tile,materials,index,lod,mobile),
  attach:(group)=>{sectors.add(group);register(group);mobileVisibility?.add(group)},
  dispose:(group)=>{obstacles.remove(group);mobileVisibility?.remove(group);disposeTile(group,materials)}
 },mobile?2:4,mobile?1:2,mobile?12:24,mobile?90000:180000,mobile?mobileLod:undefined)
 window.addEventListener('pagehide',e=>{if(!e.persisted){streamer.dispose();audio.dispose();presentation.dispose();living.dispose();groundDetail.dispose()}});document.addEventListener('visibilitychange',()=>{audio.visibility(document.hidden);if(document.hidden){keys.clear();gamepad.suspend()}})
 el('loadtext').textContent='Streaming the neighbourhood around Victoria Square…'
 let mode:Mode='walk',weather:Weather='clear',started=false,yaw=2.16,pitch=-.02,x=world.spawn[0],z=world.spawn[1],flyY=260,followY=g(x,z)+1.7
 const gamepad=new GamepadPoller(),padRepeat=new PadMenuRepeat();let padMenuRoot:HTMLElement|null=null,controllerKey='uninitialized',controllerConnected=false,showTouchWithPad=false,windowFocused=true
 const keys=new Set<string>(),pos=new T.Vector3(),routeNetwork=new RouteNetwork(world.roads),places=buildGuide(world,routeNetwork),guide=new GuideUI(places,()=>{document.exitPointerLock?.();keys.clear()});let lastShadowX=Infinity,lastShadowZ=Infinity,lastShadowExtent=0,lastShadowQuality="",lastShadowEnabled=false,lastShadowAltitude=-1
 const lastLightDirection=new T.Vector3(),latitude=world.source.origin[0]
 const journey=new Journey(routeNetwork),arrows=new RouteArrows(),tours=scenicTours(places);scene.add(arrows.mesh)
 const routeStatus=el('route-status'),routeTitle=el('route-title'),routeTurn=el('route-next-turn'),routeDetail=el('route-detail'),routeNext=el<HTMLButtonElement>('route-next'),routeReplan=el<HTMLButtonElement>('route-replan'),tourSelect=el<HTMLSelectElement>('guide-tour'),tourStart=el<HTMLButtonElement>('guide-tour-start')
 for(const t of tours){const o=document.createElement('option');o.value=t.id;o.textContent=t.name+' · '+t.stops.length+' stops';tourSelect.add(o)}
 tourSelect.onchange=()=>{tourStart.disabled=!tourSelect.value}
 const currentPoint=():Point=>[x,z],metres=(n:number)=>n<1000?Math.round(n)+' m':(n/1000).toFixed(1)+' km'
 const startJourney=(stops:typeof places,name='')=>{if(!stops.length)return;guide.clearWaypoint();guide.dialog.close();document.exitPointerLock?.();keys.clear();started=true;intro.hidden=true;mini.hidden=false;journey.begin(currentPoint(),stops,name);dirty=true}
 el('guide-route').onclick=()=>{if(guide.selectedPlace)startJourney([guide.selectedPlace])}
 tourStart.onclick=()=>{const t=tours.find(t=>t.id===tourSelect.value);if(t)startJourney(t.stops,t.name)}
 el('guide-waypoint').addEventListener('click',()=>{journey.clear();dirty=true})
 el('route-clear').onclick=()=>{journey.clear();dirty=true;routeStatus.hidden=true}
 routeNext.onclick=()=>{journey.next(currentPoint());dirty=true}
 routeReplan.onclick=()=>{journey.replan(currentPoint());dirty=true}
 const refreshJourney=(viewYaw:number)=>{
  journey.update(currentPoint(),started&&!photo&&mode!=='aerial'&&!guide.dialog.open)
  routeStatus.hidden=journey.status==='idle';routeNext.hidden=journey.status!=='arrived';routeReplan.hidden=!['off-route','unavailable'].includes(journey.status)
  const r=journey.route,p=journey.progress,t=journey.target
  if(journey.status!=='idle'&&t){routeTitle.textContent=(journey.name?journey.name+' · '+(journey.index+1)+'/'+journey.stops.length+' · ':'')+t.name
   if(journey.status==='complete'){routeTurn.textContent='Journey complete';routeDetail.textContent='Roadside stops completed; field guide visits are recorded separately.'}
   else if(journey.status==='arrived'){routeTurn.textContent='Roadside arrival';routeDetail.textContent='Place is '+metres(r?.endGap??0)+' from the road anchor. Explore the final approach yourself.';routeNext.textContent=journey.index+1===journey.stops.length?'Finish':'Next stop'}
   else if(journey.status==='unavailable'){routeTurn.textContent='No connected road route';routeDetail.textContent='Move nearer a mapped named road, replan, or use a field-guide waypoint.'}
   else if(journey.status==='off-route'){routeTurn.textContent='Off route · '+metres(p?.distance??0);routeDetail.textContent='Replan from here or return to the highlighted roads.'}
   else if(r){const progress=p??{along:0,distance:r.startGap,point:r.start,leg:0},info=routeInstruction(r,progress),remaining=metres(Math.max(0,r.length-progress.along)),ahead=pointAlong(r,progress.along+18),heading=Math.atan2(x-ahead[0],z-ahead[1]),angle=Math.atan2(Math.sin(heading-viewYaw),Math.cos(heading-viewYaw)),indicator=Math.abs(angle)>2.35?'↓':angle>.45?'←':angle<-.45?'→':'↑'
    routeTurn.textContent=indicator+' '+(progress.distance>17?'Approach highlighted road':info.turn+' · '+info.street)+' · '+remaining+' remaining'
    routeDetail.textContent=(mode==='aerial'?'Aerial overview · ':info.distance>0?metres(info.distance)+' to next instruction · ':'')+'Final approach '+metres(r.endGap)+' not routed'
   }
  }
  if(arrows.update(journey,currentPoint(),g,!photo&&mode!=='aerial'))dirty=true
  canvas.dataset.routeState=journey.status;canvas.dataset.routeStop=t?.id??'';canvas.dataset.routeLength=String(Math.round(r?.length??0));canvas.dataset.routeLeg=String(journey.index)
 }
 let hour=14.5,climate={...climates.clear},climateFrom=climate,blend=1,cycle=false,motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,motionTime=0,activityEnabled=!matchMedia('(prefers-reduced-motion: reduce)').matches,activityDirty=true
 let sample=sampleAtmosphere(hour,latitude,climate),atmosphereDirty=true,forceAtmosphere=true,lastAtmosphere=0,lastVisualRender=0,activeLamps=0
 const panel=el('environment-panel'),environmentButton=el<HTMLButtonElement>('environment'),clock=el<HTMLInputElement>('clock'),clockLabel=el('clock-label'),weatherSelect=el<HTMLSelectElement>('weather'),motionToggle=el<HTMLInputElement>('motion'),cycleToggle=el<HTMLInputElement>('cycle'),soundButton=el<HTMLButtonElement>('sound'),activityToggle=el<HTMLInputElement>('activity'),driveButton=el<HTMLButtonElement>('drive')
 const benchmark=new FrameBenchmark(),benchmarkButton=el<HTMLButtonElement>('benchmark-start'),benchmarkSave=el<HTMLButtonElement>('benchmark-save'),benchmarkStatus=el('benchmark-status')
 const benchmarkContext=():BenchmarkContext=>{const stats=streamer.stats(),r=(n:number)=>Math.round(n*10000)/10000;return {quality,style,mode,x:r(x),z:r(z),altitude:mode==='aerial'?r(flyY):1.72,yaw:r(yaw),pitch:r(pitch),hour:r(hour),weather,activity:activityEnabled,motion,cycle,viewport:[innerWidth,innerHeight],pixelRatio:renderer.getPixelRatio(),near:stats.near,mid:stats.mid,far:stats.far,loaded:stats.loaded,wanted:stats.wanted,pending:stats.pending,errors:stats.errors,route:journey.status+':'+(journey.target?.id??'')}}
 const refreshBenchmark=()=>{benchmarkButton.textContent=benchmark.running?'Cancel benchmark':'Run benchmark';benchmarkSave.disabled=!benchmark.result;benchmarkStatus.textContent=benchmark.message;canvas.dataset.benchmarkState=benchmark.running?'running':benchmark.result?'done':'idle';canvas.dataset.benchmarkSamples=String(benchmark.count)}
 benchmarkButton.onclick=()=>{if(benchmark.running)benchmark.cancel();else if(!ready||blend<1||photo||mode==='drive'){benchmarkStatus.textContent='Use a settled street or aerial view outside Photo mode.';return}else{keys.clear();document.exitPointerLock?.();benchmark.begin(benchmarkContext(),performance.now());dirty=true}refreshBenchmark()}
 benchmarkSave.onclick=()=>{if(benchmark.result)exportFile(new Blob([JSON.stringify(benchmark.result,null,2)],{type:'application/json'}),'amherst-render-benchmark.json')}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&benchmark.running){benchmark.cancel('Page hidden. Run again.');refreshBenchmark()}})
 refreshBenchmark()
 const refreshControls=()=>{environmentButton.textContent=`Atmosphere · ${formatHour(hour)}`;environmentButton.title=`Simulated ${formatHour(hour)} · ${weatherNames[weather]}`;clockLabel.textContent=formatHour(hour);clock.value=String(hour);weatherSelect.value=weather;motionToggle.checked=motion;cycleToggle.checked=cycle;activityToggle.checked=activityEnabled}
 const changeTime=(value:number)=>{hour=Math.max(0,Math.min(23.999,value));forceAtmosphere=true;atmosphereDirty=true;refreshControls()}
 const reset=()=>{playerCar=null;activity.clear();parkActivity.clear();parking.clear();activityDirty=true;x=world.spawn[0];z=world.spawn[1];yaw=2.16;pitch=-.02;followY=g(x,z)+1.7;flyY=260}
 const syncFog=()=>{forceAtmosphere=true;atmosphereDirty=true}
 const showEnvironment=(visible:boolean)=>{if(!visible&&benchmark.running){benchmark.cancel();refreshBenchmark()}panel.hidden=!visible;environmentButton.setAttribute('aria-expanded',String(visible));if(visible){document.exitPointerLock?.();keys.clear()}}
 environmentButton.onclick=()=>showEnvironment(panel.hidden)
 el('environment-close').onclick=()=>showEnvironment(false)
 clock.oninput=()=>{cycle=false;changeTime(Number(clock.value))}
 document.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach(b=>b.onclick=()=>{cycle=false;changeTime(Number(b.dataset.hour))})
 weatherSelect.onchange=()=>{weather=weatherSelect.value as Weather;climateFrom={...climate};blend=0;forceAtmosphere=true;refreshControls()}
 motionToggle.onchange=()=>{motion=motionToggle.checked;forceAtmosphere=true}
 activityToggle.onchange=()=>{activityEnabled=activityToggle.checked;if(!activityEnabled){activity.clear();parkActivity.clear();parking.clear()}activityDirty=true;forceAtmosphere=true}
 cycleToggle.onchange=()=>{cycle=cycleToggle.checked;forceAtmosphere=true}
 soundButton.onclick=async()=>{soundButton.disabled=true;const wasOn=soundButton.getAttribute('aria-pressed')==='true',enabled=await audio.toggle();soundButton.textContent=enabled?'Sound on':'Sound off';soundButton.title=!wasOn&&!enabled?'Audio unavailable; try again in a Web Audio capable browser.':'';soundButton.setAttribute('aria-pressed',String(enabled));soundButton.disabled=false}
 const qualitySelect=el<HTMLSelectElement>('render-quality');qualitySelect.value=quality
 qualitySelect.onchange=()=>{
  quality=renderQuality(qualitySelect.value);try{localStorage.setItem(pref('render-quality'),quality)}catch{}
  renderer.setPixelRatio(pixelRatio());presentation.setQuality(quality)
  renderer.shadowMap.enabled=!mobile||mobileShadows();sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shadowPixels()||1024,shadowPixels()||1024);sun.shadow.needsUpdate=true
  resize();forceAtmosphere=true;keys.clear();qualitySelect.blur()
 }
 const styleSelect=el<HTMLSelectElement>('render-style');styleSelect.value=style
 styleSelect.onchange=()=>{style=visualStyle(styleSelect.value);try{localStorage.setItem(pref('visual-style'),style)}catch{}forceAtmosphere=true;styleSelect.blur();keys.clear()}
 refreshControls()
 let driveMessageUntil=0
 const driveMessage=(text:string)=>{el('drive-message').textContent=text;el('drive-message').hidden=false;driveMessageUntil=performance.now()+4200}
 const cameraLabel=()=>{el('camera-cycle').textContent='Camera · '+rig.view[0].toUpperCase()+rig.view.slice(1)}
 const cycleCamera=()=>{rig.cycle();cameraLabel();forceAtmosphere=true}
 el('camera-cycle').onclick=()=>{cycleCamera();el('camera-cycle').blur()}
 const updateModeUI=()=>{
  if(mobile){el('touch').hidden=!started;el('touch-altitude').hidden=mode!=='aerial'}
  cameraLabel()
  const driving=mode==='drive'
  driveButton.textContent=driving?'Exit car':'Drive';driveButton.setAttribute('aria-pressed',String(driving))
  el('mode').textContent=mode==='aerial'?'Street view':'Aerial view';el('drive-hud').hidden=!driving
  el('speed-value').textContent='0';crosshair.hidden=mode!=='walk'||!started
  el('hint').textContent=controllerConnected?(driving?'Left stick steer · RT accelerate · LT brake/reverse · X exit · R3 camera':mode==='walk'?'Left stick move · Right stick look · A discover · X drive · Y aerial · Start menu':'Left stick pan · Right stick look · LB/RB altitude · Y street · Start menu'):mobile?(driving?'Touch arrows to drive · Brake · Camera':mode==='walk'?'Touch arrows to walk · Drag the scene to look':'Touch arrows to pan · Drag to look · + / − altitude'):driving?'W/S accelerate & reverse · A/D steer · Space brake · C camera · F exit · P photo':mode==='walk'?'WASD · Mouse to look · E discover · J guide · F drive · P photo':'WASD pan · Drag to rotate · Scroll to zoom · V street view'
 }
 const setMode=(v:'walk'|'aerial')=>{
  if(mode==='drive'&&playerCar){playerCar.speed=0;playerCar.steer=0;activityDirty=true}
  mode=v;rig.reset();camera.fov=64;syncFog();camera.near=v==='aerial'?4:.25;camera.updateProjectionMatrix()
  if(v==='aerial'){document.exitPointerLock?.();pitch=-1.02;flyY=260;syncFog()}
  else{pitch=-.02;const clear=findClear([x,z],blocked);if(clear){[x,z]=clear;followY=g(x,z)+1.72}else reset()}
  updateModeUI()
 }
 const toggleDrive=()=>{
  keys.clear();document.exitPointerLock?.()
  if(mode==='drive'&&playerCar){
   const c=playerCar,side=Math.cos(c.yaw),sz=-Math.sin(c.yaw)
   let exit:Point|null=null
   for(const sign of [1,-1]){exit=findClear([c.x+side*sign*2.4,c.z+sz*sign*2.4],blocked,5);if(exit)break}
   if(!exit){driveMessage('No clear ground beside the car. Move to an open area.');return}
   c.speed=0;c.steer=0;[x,z]=exit;yaw=c.yaw;setMode('walk');return
  }
  if(mode==='aerial'){driveMessage('Return to street view before driving.');return}
  const focus={x,z,yaw}
  const parked=playerCar&&Math.hypot(playerCar.x-x,playerCar.z-z)<7&&carClear(playerCar)?playerCar:null
  const car=parked??findVehicleSpawn(network,focus,carClear)
  if(!car){driveMessage('Move within 60 m of a clear mapped paved road.');return}
  playerCar={...car,speed:0,steer:0};x=car.x;z=car.z;yaw=car.yaw;pitch=-.23;started=true;intro.hidden=true;mini.hidden=false
  if(matchMedia('(pointer:coarse)').matches)el('touch').hidden=false
  mode='drive';rig.reset();camera.near=.3;camera.updateProjectionMatrix();syncFog();activityDirty=true;updateModeUI()
 }
 driveButton.onclick=()=>{toggleDrive();driveButton.blur()}

 const visit=el<HTMLSelectElement>('landmark')
 for(const name of heritageNames){const building=world.buildings.find(b=>b.name===name);if(!building)continue;const viewpoint=landmarkView(building,world,index);if(!viewpoint)continue;const option=document.createElement('option');option.value=name;option.textContent=name==='Station'?'Railway Station':name;visit.append(option)}
 const scenic=new Map<string,NonNullable<ReturnType<typeof landmarkView>>>()
 const lotStudy=parkingStudy(world,parking.candidates,index,roadIndex);if(lotStudy){const [x,z]=lotStudy.point,[a,b]=lotStudy.focus;scenic.set('activity:parking',{x,z,yaw:Math.atan2(x-a,z-b),pitch:-.055});const option=document.createElement('option');option.value='scene:activity:parking';option.textContent='Local life · Parking study · '+lotStudy.road;visit.append(option)}
 for(const study of world.townscapeStudies??[]){
  scenic.set('study:'+study.id,{x:study.point[0],z:study.point[1],yaw:Math.atan2(study.point[0]-study.focus[0],study.point[1]-study.focus[1]),pitch:study.pitch})
  const option=document.createElement('option');option.value='scene:study:'+study.id;option.textContent=study.label;visit.append(option)
 }
 const residence=world.residentialStudy;if(residence){const [x,z]=residence.point, [a,b]=residence.focus;scenic.set('residence',{x,z,yaw:Math.atan2(x-a,z-b),pitch:residence.pitch});const option=document.createElement('option');option.value='scene:residence';option.textContent=residence.label;visit.append(option)}
 for(const visitProfile of [...(world.signatureVisits??[]),...(world.blockVisits??[])]){const [x,z]=visitProfile.point,[a,b]=visitProfile.focus,key='signature:'+visitProfile.id;scenic.set(key,{x,z,yaw:Math.atan2(x-a,z-b),pitch:visitProfile.pitch});const opt=document.createElement('option');opt.value='scene:'+key;opt.textContent=visitProfile.label;visit.append(opt)}
 // Select survey-tagged, road-adjacent examples instead of arbitrary hard-coded tourist positions.
 for(const [tag,label] of [['house','Residential street'],['commercial','Commercial streetscape'],['industrial','Industrial streetscape']]){
  const candidates=world.buildings.filter(b=>(tag==='commercial'?['commercial','retail'].includes(b.buildingType??''):b.buildingType===tag)&&!b.landmark&&footprintArea(b.points)>(tag==='house'?55:tag==='commercial'?90:180)&&b.points.length>=4&&Math.hypot(...center(b.points))>(tag==='house'?420:tag==='commercial'?120:900)&&roadIndex.distance(...center(b.points),100,true)<55).sort((a,b)=>Math.hypot(...center(a.points))-Math.hypot(...center(b.points)))
  for(const b of candidates.slice(0,15)){const v=landmarkView(b,world,index);if(!v||roadIndex.distance(v.x,v.z,100,true)>24)continue;scenic.set(tag,{...v,yaw:v.yaw+(tag==='house'?.38:tag==='commercial'?-.15:-.42)});const option=document.createElement('option');option.value='scene:'+tag;option.textContent=label+' · '+(roadIndex.nearest(v.x,v.z,80)||'Amherst');visit.append(option);break}
 }
 // Source-map-only residential viewpoint. The street name is not a photo-derived building assignment.
 const academy=world.buildings.filter(b=>!b.landmark&&b.height>=3.1&&b.height<=9.2&&footprintArea(b.points)>=60&&footprintArea(b.points)<=240&&roadIndex.nearest(...center(b.points),60)==='Academy St').sort((a,b)=>roadIndex.distance(...center(a.points),60,true)-roadIndex.distance(...center(b.points),60,true))
 for(const b of academy){const v=landmarkView(b,world,index);if(!v||roadIndex.distance(v.x,v.z,60,true)>19)continue;scenic.set('academy',v);const option=document.createElement('option');option.value='scene:academy';option.textContent='Residential architecture · Academy St';visit.append(option);break}
 // Guided travel for named source buildings and a mapped rail intersection.
 for(const label of ["Dayle's Dept. Store",'Armoury','Four Fathers Memorial Library','County Museum','Amherst Stadium']){
  const b=world.buildings.find(b=>b.name===label),v=b?landmarkView(b,world,index):null;if(!v)continue
  scenic.set(label,v);const option=document.createElement('option');option.value='scene:'+label;option.textContent=label;visit.append(option)
 }
 for(const stop of world.districtStops??[]){
  scenic.set('district:'+stop.kind,{x:stop.point[0],z:stop.point[1],yaw:Math.atan2(stop.point[0]-stop.focus[0],stop.point[1]-stop.focus[1]),pitch:-.045})
  const option=document.createElement('option');option.value='scene:district:'+stop.kind;option.textContent='District trail · '+districtDefinition(stop.kind).label+' · '+stop.road;visit.append(option)
 }
 for(const park of world.parkVisits??[]){
  scenic.set('park:'+park.name,{x:park.point[0],z:park.point[1],yaw:Math.atan2(park.point[0]-park.focus[0],park.point[1]-park.focus[1]),pitch:-.075})
  const option=document.createElement('option');option.value='scene:park:'+park.name;option.textContent=park.name;visit.append(option)
 }
 for(const marker of (world.marks??[]).filter(m=>m.kind==='crossing'&&m.style==='marked').sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))){
  const q=planRoadMarks(world,{version:2,id:'preview',trees:[],buildings:[],marks:[marker]},index,roadIndex).crosswalks[0];if(!q)continue
  const [ux,uz]=q.tangent,[mx,mz]=q.point,side=q.width/2+1.75
  const view=[[-8,side],[8,-side],[-12,-side],[12,side]].map(([a,b])=>({x:mx+ux*a-uz*b,z:mz+uz*a+ux*b})).find(p=>!blocked(p.x,p.z)&&roadIndex.clearance(p.x,p.z)>.6)
  if(!view)continue
  scenic.set('crosswalk',{...view,yaw:Math.atan2(view.x-mx,view.z-mz),pitch:-.13})
  const option=document.createElement('option');option.value='scene:crosswalk';option.textContent='Mapped crossing · '+q.road;visit.append(option);break
 }
 const crossing=crossingsFor(world).find(c=>c.name==='Victoria St W')
 if(crossing){for(const d of [19,-19,27,-27]){const cx=crossing.x+crossing.road[0]*d,cz=crossing.z+crossing.road[1]*d;if(blocked(cx,cz))continue
  scenic.set('rail',{x:cx,z:cz,yaw:Math.atan2(cx-crossing.x,cz-crossing.z),pitch:-.12});const option=document.createElement('option');option.value='scene:rail';option.textContent='Railway · Victoria St W';visit.append(option);break}}
 const bridge=bridgeStudy(world.roads,blocked);if(bridge){const [x,z]=bridge.point,[a,b]=bridge.focus;scenic.set('infrastructure:bridge',{x,z,yaw:Math.atan2(x-a,z-b),pitch:-.105});const option=document.createElement('option');option.value='scene:infrastructure:bridge';option.textContent='Infrastructure · '+bridge.name+' bridge';visit.append(option)}
 for(const place of places){const study=place.regional;if(!study)continue;const [x,z]=study.point,[a,b]=study.focus;scenic.set(place.id,{x,z,yaw:Math.atan2(x-a,z-b),pitch:study.pitch});const option=document.createElement('option');option.value='scene:'+place.id;option.textContent='Regional · '+study.name+' · '+study.road;visit.append(option)}
 const jump=(a:number,b:number)=>{playerCar=null;parking.clear();activityDirty=true;document.exitPointerLock?.();keys.clear();started=true;intro.hidden=true;mini.hidden=false;setMode('aerial');x=T.MathUtils.clamp(a,world.bounds[0]+3,world.bounds[2]-3);z=T.MathUtils.clamp(b,world.bounds[1]+3,world.bounds[3]-3);yaw=0;pitch=-1.05;followY=g(x,z)+1.72;lastShadowX=Infinity}
 const turbines=world.landmarks.filter(l=>l.kind==='turbine').sort((a,b)=>a.x-b.x),border=world.landmarks.find(l=>l.kind==='lighthouse')
 const destinations=new Map<string,Point>()
 if(border)destinations.set('Nova Scotia welcome centre',[border.x,border.z])
 if(turbines.length){destinations.set('Western wind farm',[turbines[0].x,turbines[0].z]);const east=turbines[turbines.length-1];destinations.set('Eastern wind farm',[east.x,east.z])}
 for(const name of destinations.keys()){const option=document.createElement('option');option.value='region:'+name;option.textContent=name;visit.append(option)}
 visit.onchange=()=>{const name=visit.value;visit.value='';visit.blur();if(!name)return;if(name.startsWith('region:')){const p=destinations.get(name.slice(7));if(p){jump(p[0],p[1]+210);flyY=135;pitch=-.42;syncFog()}return}const b=world.buildings.find(b=>b.name===name);const v=name.startsWith('scene:')?scenic.get(name.slice(6)):b?landmarkView(b,world,index):null;if(!v)return;playerCar=null;parking.clear();activityDirty=true;document.exitPointerLock?.();keys.clear();started=true;intro.hidden=true;mini.hidden=false;setMode('walk');x=v.x;z=v.z;yaw=v.yaw;pitch=v.pitch;followY=g(x,z)+1.72;lastShadowX=Infinity}
 el('guide-view').onclick=()=>{const place=guide.selectedPlace;if(!place?.regional)return;guide.dialog.close();journey.clear();guide.clearWaypoint();visit.value='scene:'+place.id;visit.dispatchEvent(new Event('change'));dirty=true}

 const start=(fromPad=false)=>{started=true;updateModeUI();intro.hidden=true;mini.hidden=false;crosshair.hidden=mode!=='walk';if(matchMedia('(pointer:coarse)').matches)el('touch').hidden=false;else if(mode==='walk'&&!fromPad)void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})}
 el('start').onclick=()=>start();el('mode').onclick=()=>{if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='aerial'?'walk':'aerial')};el('reset').onclick=()=>{reset();setMode('walk')}
 canvas.addEventListener('click',()=>{if(photo){if(photo.hidden)hidePhotoTools();return}if(!panel.hidden){showEnvironment(false);return}if(!started)start();else if(mode==='walk'&&!matchMedia('(pointer:coarse)').matches)void Promise.resolve(canvas.requestPointerLock?.()).catch(()=>{})})
 const credits=el<HTMLDialogElement>('credits');el('details').onclick=()=>{document.exitPointerLock?.();keys.clear();credits.showModal()};el('close').onclick=()=>credits.close()
 el('counts').innerHTML=[['Road segments',world.roads.length],['Buildings',world.buildings.length],['LiDAR matched',world.buildings.filter(b=>b.lidar).length],['Authored landmark models',world.buildings.filter(b=>craftedNames.includes(b.name||'')).length],['Survey tree locations',manifest.stats.trees],['Mapped street markers',world.marks?.length??0],['Landscaped parks',world.parkVisits?.length??0],['District trail stops',world.districtStops?.length??0],['Wind turbines',world.landmarks.filter(l=>l.kind==='turbine').length],['Streaming sectors',manifest.tiles.length],['Regional coverage',(((world.bounds[2]-world.bounds[0])*(world.bounds[3]-world.bounds[1]))/1e6).toFixed(2)+' km²']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')
 const photoTools=el('photo-tools'),photoFov=el<HTMLInputElement>('photo-fov'),photoStatus=el('photo-status')
 const syncLens=()=>{if(photo){photoFov.value=String(Math.round(photo.frame.fov));el('photo-lens-value').textContent=Math.round(photo.frame.fov)+'°'}}
 const hidePhotoTools=()=>{if(!photo)return;photo.hidden=!photo.hidden;document.body.classList.toggle('photo-hidden',photo.hidden)}
 const closePhoto=()=>{if(!photo)return;photo=null;arrows.mesh.visible=true;keys.clear();document.body.classList.remove('photo-mode','photo-hidden');photoTools.hidden=true;rig.reset();forceAtmosphere=true;el('photo-open').focus()}
 const openPhoto=()=>{if(photo){closePhoto();return}if(!ready||!panel.hidden||credits.open||guide.dialog.open||padMenu.open)return
  const f:CameraFrame={x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:camera.rotation.y,pitch:camera.rotation.x,fov:camera.fov}
  photo=new PhotoCamera(f);arrows.mesh.visible=false;started=true;intro.hidden=true;mini.hidden=false;document.exitPointerLock?.();keys.clear();document.body.classList.add('photo-mode');photoTools.hidden=false;photoStatus.textContent='Simulation paused. Compose your view.';syncLens();forceAtmosphere=true;el('photo-close').focus()
 }
 const requestCapture=()=>{if(photo&&!capturePending){capturePending=true;photoStatus.textContent='Saving PNG…'}}
 el('photo-open').onclick=openPhoto;el('photo-close').onclick=closePhoto;el('photo-hide').onclick=hidePhotoTools
 el('photo-save').onclick=requestCapture;el('photo-reset').onclick=()=>{if(photo){photo=new PhotoCamera(photo.anchor);syncLens();keys.clear();forceAtmosphere=true}}
 el('photo-roof').onclick=()=>{if(photo){photo.roofView();syncLens();keys.clear();forceAtmosphere=true;photoStatus.textContent='Elevated architectural view · Reset view to return.'}}
 photoFov.oninput=()=>{photo?.lens(Number(photoFov.value));syncLens()}
 const padMenu=el<HTMLDialogElement>('gamepad-menu'),padTravel=el<HTMLSelectElement>('pad-travel'),controllerStatus=el<HTMLButtonElement>('controller-status')
 const closePadMenu=()=>{if(padMenu.open)padMenu.close();padRepeat.reset();padMenuRoot=null;keys.clear()}
 const openPadMenu=()=>{
  if(!ready||padMenu.open)return
  if(photo)closePhoto()
  if(guide.dialog.open)guide.dialog.close()
  if(credits.open)credits.close()
  if(!panel.hidden)showEnvironment(false)
  document.exitPointerLock?.();keys.clear();padRepeat.reset()
  padTravel.replaceChildren(...Array.from(visit.options,o=>o.cloneNode(true)));padTravel.value=''
  el('pad-drive').textContent=mode==='drive'?'Exit car':'Enter car';el('pad-mode').textContent=mode==='aerial'?'Street view':'Aerial view'
  el('pad-touch').textContent=showTouchWithPad?'Hide touch controls':'Show touch controls'
  padMenu.showModal();el('pad-resume').focus()
 }
 padMenu.addEventListener('close',()=>{padRepeat.reset();padMenuRoot=null;keys.clear()})
 controllerStatus.onclick=()=>padMenu.open?closePadMenu():openPadMenu()
 el('pad-resume').onclick=()=>{closePadMenu();if(!started)start(true)}
 el('pad-drive').onclick=()=>{closePadMenu();if(!started)start(true);toggleDrive()}
 el('pad-mode').onclick=()=>{closePadMenu();if(!started)start(true);setMode(mode==='aerial'?'walk':'aerial')}
 el('pad-visit').onclick=()=>{if(padTravel.value){const value=padTravel.value;closePadMenu();visit.value=value;visit.dispatchEvent(new Event('change'))}}
 el('pad-guide').onclick=()=>{closePadMenu();guide.open()}
 el('pad-photo').onclick=()=>{closePadMenu();openPhoto()}
 el('pad-atmosphere').onclick=()=>{closePadMenu();showEnvironment(true)}
 el('pad-reset').onclick=()=>{closePadMenu();reset();setMode('walk')}
 el('pad-touch').onclick=()=>{showTouchWithPad=!showTouchWithPad;document.body.classList.toggle('pad-show-touch',showTouchWithPad);el('pad-touch').textContent=showTouchWithPad?'Hide touch controls':'Show touch controls'}
 const syncGamepad=(pad:PadFrame)=>{
  const key=pad.connected?pad.source+':'+pad.name:''
  if(key===controllerKey)return
  controllerKey=key;controllerConnected=pad.connected
  document.body.classList.toggle('gamepad-connected',pad.connected)
  controllerStatus.textContent=pad.connected?'Controller connected':'Controller'
  controllerStatus.title=pad.connected?pad.name+' · Open controls':'Connect a Bluetooth or USB controller; open controls'
  el('pad-status').textContent=pad.connected?pad.name+' · '+(pad.source==='android'?'Android native input':'Browser Gamepad API'):'No controller detected. Connect one in Android settings or your computer, then press a button.'
  canvas.dataset.controllerConnected=String(pad.connected);canvas.dataset.controllerSource=pad.source??'';canvas.dataset.controllerName=pad.name
  intro.querySelector('small')!.textContent=pad.connected?'Press A / Cross to start · Left stick moves · Right stick looks':mobile?'Touch arrows to move · Drag the scene to look':'WASD to walk · Mouse to look · Shift to move faster'
  updateModeUI()
 }
 const menuNavigation=(root:HTMLElement,pad:PadFrame,now:number)=>{if(padMenuRoot!==root){padMenuRoot=root;padRepeat.reset()}navigatePadMenu(root,pad,padRepeat,now)}
 const handlePad=(pad:PadFrame,now:number)=>{
  syncGamepad(pad)
  if(!pad.connected||!ready){padRepeat.reset();padMenuRoot=null;return}
  const pressed=(b:number)=>buttonPressed(pad,b)
  if(padMenu.open){if(pressed(PAD.b)||pressed(PAD.start))closePadMenu();else menuNavigation(padMenu,pad,now);return}
  if(credits.open||guide.dialog.open||!panel.hidden){
   if(pressed(PAD.b)||pressed(PAD.start)||guide.dialog.open&&pressed(PAD.select)){if(credits.open)credits.close();else if(guide.dialog.open)guide.dialog.close();else showEnvironment(false)}
   else menuNavigation(credits.open?credits:guide.dialog.open?guide.dialog:panel,pad,now)
   return
  }
  padMenuRoot=null;padRepeat.reset()
  if(photo){if(pressed(PAD.b)||pressed(PAD.r3)){closePhoto();return}if(pressed(PAD.start)){closePhoto();openPadMenu();return}if(pressed(PAD.a))requestCapture();if(pressed(PAD.y))hidePhotoTools();return}
  if(!started){if(pressed(PAD.a)||pressed(PAD.start))start(true);return}
  if(benchmark.running)return
  if(pressed(PAD.start)){openPadMenu();return}
  if(pressed(PAD.select)){guide.open();return}
  if(pressed(PAD.x)){toggleDrive();return}
  if(pressed(PAD.y)){setMode(mode==='aerial'?'walk':'aerial');return}
  if(pressed(PAD.r3)){if(mode==='drive')cycleCamera();else openPhoto();return}
  if(pressed(PAD.a)&&mode==='walk')guide.inspect()
 }

 document.addEventListener('keydown',e=>{if(photo){
  if(e.code==='Escape'||(!e.repeat&&e.code==='KeyP')){e.preventDefault();closePhoto();return}
  if(!e.repeat&&e.code==='KeyH'){e.preventDefault();hidePhotoTools();return}
  if(!e.repeat&&e.code==='KeyC'){e.preventDefault();requestCapture();return}
  if(e.target instanceof HTMLInputElement&&e.code.startsWith('Arrow'))return
  if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){keys.add(e.code);e.preventDefault()}
  return
 }if(e.code==='Escape'&&!panel.hidden){showEnvironment(false);return}if(padMenu.open||credits.open||guide.dialog.open||!panel.hidden||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code)))return;if(!e.repeat&&e.code==='KeyP'){e.preventDefault();openPhoto();return}if(!e.repeat&&e.code==='KeyC'&&mode==='drive'){e.preventDefault();cycleCamera();return}if(!e.repeat&&e.code==='KeyF'){e.preventDefault();toggleDrive();return}if(!e.repeat&&e.code==='KeyJ'){e.preventDefault();guide.open();return}if(!e.repeat&&e.code==='KeyE'&&started&&mode==='walk'){e.preventDefault();guide.inspect();return}keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyV'&&!e.repeat){if(!started){started=true;intro.hidden=true;mini.hidden=false}setMode(mode==='aerial'?'walk':'aerial')}if(e.code==='KeyR'&&!e.repeat){reset();setMode('walk')}})
 document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();windowFocused=false;gamepad.suspend()});window.addEventListener('focus',()=>{windowFocused=true;gamepad.suspend()});document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)keys.clear()})
 function look(dx:number,dy:number){if(photo){photo.look(dx,dy);return}yaw-=dx*.0022;pitch=T.MathUtils.clamp(pitch-dy*.0022,-1.42,1.35)}
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&mode==='walk')look(e.movementX,e.movementY)})
 let drag:Point|null=null;canvas.addEventListener('pointerdown',e=>{if(mode==='aerial'||e.pointerType==='touch'||document.pointerLockElement!==canvas){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}})
 canvas.addEventListener('pointermove',e=>{if(drag&&(photo||mode!=='drive')){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}})
 canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('wheel',e=>{if(photo){photo.lens(photo.frame.fov+e.deltaY*.06);syncLens();e.preventDefault();return}if(mode==='aerial'){const old=flyY;flyY=T.MathUtils.clamp(flyY+e.deltaY*.32,45,1250);pitch=T.MathUtils.clamp(pitch-(flyY-old)*.00075,-1.42,1.35);syncFog();e.preventDefault()}},{passive:false})
 if(mobile){intro.querySelector('small')!.textContent='Touch arrows to move · Drag the scene to look';el('alt-up').onclick=()=>{flyY=Math.min(1250,flyY+60);syncFog()};el('alt-down').onclick=()=>{flyY=Math.max(45,flyY-60);syncFog()}}
 document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{const key=b.dataset.key!;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(key)})
 const map=el<HTMLCanvasElement>('map'),ctx=map.getContext('2d')!,base=document.createElement('canvas');base.width=base.height=240
 const bc=base.getContext('2d')!,B=world.bounds
 const districtToggle=el<HTMLButtonElement>('district-toggle'),districtLegend=el('district-legend'),df=world.districtField,districtMap=document.createElement('canvas')
 let districtsVisible=false
 districtToggle.hidden=!df
 if(df){districtMap.width=df.nx;districtMap.height=df.nz;const c=districtMap.getContext('2d')!;for(let j=0;j<df.nz;j++)for(let i=0;i<df.nx;i++){c.fillStyle=DISTRICTS[Number(df.cells[j*df.nx+i])].color;c.fillRect(i,j,1,1)}
  for(const d of DISTRICTS){const label=document.createElement('span'),sw=document.createElement('i');sw.style.background=d.color;label.append(sw,document.createTextNode(d.label));districtLegend.append(label)}
 }
 let region=false,lastGuideCount=-1,mapBounds:[number,number,number,number]=[0,0,0,0],mapScale=1,mapOffsetX=0,mapOffsetZ=0,lastMapX=Infinity,lastMapZ=Infinity
 const mx=(v:number)=>(v-mapBounds[0])*mapScale+mapOffsetX,mz=(v:number)=>(v-mapBounds[1])*mapScale+mapOffsetZ
 const features=[...world.water.map(p=>({...p,kind:'water'})),...world.parks.map(p=>({...p,kind:'park'})),...world.buildings.map(p=>({...p,kind:p.landmark?'landmark':'building'})),...world.roads.map(p=>({...p,kind:'road'}))].map(p=>{const xs=p.points.map(v=>v[0]),zs=p.points.map(v=>v[1]);return {...p,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]}})
 function drawMap(){
  mapBounds=region?B:[x-650,z-650,x+650,z+650];mapScale=240/Math.max(mapBounds[2]-mapBounds[0],mapBounds[3]-mapBounds[1]);mapOffsetX=(240-(mapBounds[2]-mapBounds[0])*mapScale)/2;mapOffsetZ=(240-(mapBounds[3]-mapBounds[1])*mapScale)/2
  bc.fillStyle='#25382e';bc.fillRect(0,0,240,240);bc.fillStyle='#85987b';bc.fillRect(mx(B[0]),mz(B[1]),(B[2]-B[0])*mapScale,(B[3]-B[1])*mapScale)
  if(df&&districtsVisible){bc.save();bc.beginPath();bc.rect(mx(B[0]),mz(B[1]),(B[2]-B[0])*mapScale,(B[3]-B[1])*mapScale);bc.clip();bc.imageSmoothingEnabled=true;bc.globalAlpha=.84;bc.drawImage(districtMap,mx(df.x-df.step/2),mz(df.z-df.step/2),df.step*df.nx*mapScale,df.step*df.nz*mapScale);bc.restore()}
  for(const p of features){const b=p.bounds,m=mapBounds;if(b[0]>m[2]||b[2]<m[0]||b[1]>m[3]||b[3]<m[1])continue
   bc.beginPath();p.points.forEach((a,i)=>i?bc.lineTo(mx(a[0]),mz(a[1])):bc.moveTo(mx(a[0]),mz(a[1])))
   if(p.kind==='road'){bc.strokeStyle='#425049';bc.lineWidth=Math.max(region?.4:.8,('width' in p?Number(p.width):6)*mapScale);bc.stroke()}else{bc.closePath();bc.fillStyle=p.kind==='water'?'#648995':p.kind==='park'?'#567a4d':p.kind==='landmark'?'#a67858':'#d8cbb1';bc.fill()}
  }
  bc.strokeStyle='#645343';bc.lineWidth=region?.55:1.25
  for(const rail of world.rails){bc.beginPath();rail.forEach((p,i)=>i?bc.lineTo(mx(p[0]),mz(p[1])):bc.moveTo(mx(p[0]),mz(p[1])));bc.stroke()}

  if(region)for(const l of world.landmarks){if(l.kind==='cenotaph')continue;bc.fillStyle=l.kind==='turbine'?'#e4d5bd':'#f3bc6f';bc.beginPath();bc.arc(mx(l.x),mz(l.z),l.kind==='turbine'?1.3:3,0,Math.PI*2);bc.fill()}
  for(const p of places.filter(p=>!region||p.regional||districtsVisible&&p.trail)){const px=mx(p.point[0]),pz=mz(p.point[1]);bc.fillStyle=p.trail?'#ffe9b0':'#f0d5a1';bc.beginPath();if(p.regional){bc.strokeStyle='#fbe0a2';bc.lineWidth=1.4;if(guide.hasVisited(p.id)){bc.arc(px,pz,3.6,0,Math.PI*2);bc.stroke()}else{bc.moveTo(px,pz-5);bc.lineTo(px+5,pz);bc.lineTo(px,pz+5);bc.lineTo(px-5,pz);bc.closePath();bc.fillStyle='#fbe0a2';bc.fill();bc.strokeStyle='#394b3c';bc.stroke()}}else{bc.arc(px,pz,p.trail?3.2:2.2,0,Math.PI*2);bc.fill();if(p.trail){bc.strokeStyle='#354535';bc.lineWidth=1;bc.stroke()}}}
  lastMapX=x;lastMapZ=z;lastGuideCount=guide.count;el('regional-map-legend').hidden=!region;el('map-scale').textContent=region?'17.7 km':'1.3 km'
 }
 const mapToggle=el<HTMLButtonElement>('map-toggle');mapToggle.onclick=()=>{region=!region;mapToggle.textContent=region?'Region':'Local';mapToggle.setAttribute('aria-pressed',String(region));drawMap()}
 districtToggle.onclick=()=>{districtsVisible=!districtsVisible;districtToggle.setAttribute('aria-pressed',String(districtsVisible));districtLegend.hidden=!districtsVisible;drawMap()}
 map.onclick=e=>{const r=map.getBoundingClientRect(),px=(e.clientX-r.left)*240/r.width,pz=(e.clientY-r.top)*240/r.height,a=(px-mapOffsetX)/mapScale+mapBounds[0],b=(pz-mapOffsetZ)/mapScale+mapBounds[1];if(a>=B[0]&&a<=B[2]&&b>=B[1]&&b<=B[3])jump(a,b)}
 drawMap()
 const bootTime=performance.now();let ready=false,previous=bootTime,lastUI=0,frameCount=0,dirty=true;const lastRendered=new T.Vector3(Infinity,Infinity,Infinity);let renderedYaw=Infinity,renderedPitch=Infinity
 const boundary=(a:number,b:number)=>a>B[0]+2&&a<B[2]-2&&b>B[1]+2&&b<B[3]-2
 const resize=()=>{dirty=true;renderer.setPixelRatio(pixelRatio());renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
 window.addEventListener('resize',resize);resize();syncFog()
 function frame(now:number){const elapsed=Math.min(.25,Math.max(0,(now-previous)/1000)),dt=Math.min(.05,elapsed);previous=now
 if(document.hidden){gamepad.suspend();requestAnimationFrame(frame);return}
 const pad=gamepad.poll();if(!windowFocused){gamepad.suspend();pad.moveX=pad.moveY=pad.lookX=pad.lookY=pad.lt=pad.rt=0;pad.pressed.fill(false);pad.down.fill(false)}
 handlePad(pad,now)
 const active=started&&!benchmark.running&&!photo&&!credits.open&&!guide.dialog.open&&!padMenu.open&&!document.hidden
 if(active&&motion)motionTime+=elapsed
 if(active&&cycle){hour=advanceHour(hour,elapsed);atmosphereDirty=true}
 if(blend<1&&!photo&&!benchmark.running){blend=Math.min(1,blend+elapsed/1.8);climate=blendClimate(climateFrom,climates[weather],blend*blend*(3-2*blend));atmosphereDirty=true}
 if(started&&!benchmark.running&&!photo&&!credits.open&&!guide.dialog.open&&!padMenu.open&&panel.hidden){
  const keyboardForward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),forward=inputAxis(keyboardForward,pad.moveY),side=inputAxis(Number(keys.has('KeyD'))-Number(keys.has('KeyA')),pad.moveX)
  if(mode==='drive'&&playerCar){
   const controls=drivePad(pad,playerCar.speed),steer=inputAxis(Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),controls.steer)
   const next=driveStep(playerCar,{throttle:inputAxis(keyboardForward,controls.throttle),steer,brake:keys.has('Space')||controls.brake},dt,carClear,roadIndex.blocked(x,z),climate.wet,terrainAttitude(playerCar,g).grade)
   if(Math.hypot(next.x-x,next.z-z)>.00001||Math.abs(next.yaw-yaw)>.00001||next.steer!==playerCar.steer)activityDirty=true
   playerCar=next;x=next.x;z=next.z;yaw=next.yaw;pitch=-.23
  }else{
   if(mode==='aerial'){const lift=Number(buttonHeld(pad,PAD.rb))-Number(buttonHeld(pad,PAD.lb));if(lift){const next=T.MathUtils.clamp(flyY+lift*95*dt,45,1250);if(next!==flyY){flyY=next;syncFog()}}}
   yaw-=pad.lookX*dt*2.15;pitch=T.MathUtils.clamp(pitch-pad.lookY*dt*1.65,-1.42,1.35)
   const speed=(mode==='aerial'?Math.max(20,flyY*.37):(keys.has('ShiftLeft')||keys.has('ShiftRight')||buttonHeld(pad,PAD.l3)?6.5:3.0))*dt
   if(keys.has('ArrowLeft'))yaw+=dt*1.35;if(keys.has('ArrowRight'))yaw-=dt*1.35
   const n=Math.max(1,Math.hypot(forward,side)),dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed/n,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed/n
   if(mode==='walk'){if(blocked(x,z)){const p=findClear([x,z],blocked);if(p)[x,z]=p;else reset()}const oldX=x,oldZ=z;[x,z]=walkStep([x,z],[dx,dz],blocked);walkDistance+=Math.hypot(x-oldX,z-oldZ)}
   else{if(boundary(x+dx,z))x+=dx;if(boundary(x,z+dz))z+=dz}
  }
 }else if(!photo&&mode==='drive'&&playerCar){playerCar.speed=0}
 followY=T.MathUtils.lerp(followY,g(x,z)+1.72,1-Math.exp(-dt*12))
 let viewYaw=yaw,viewPitch=pitch,viewFov=64
 if(photo){
  const forward=inputAxis(Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),pad.moveY)
  photo.look(pad.lookX*dt*850,pad.lookY*dt*700)
  if(pad.lt||pad.rt){photo.lens(photo.frame.fov+(pad.lt-pad.rt)*35*dt);syncLens()}
  photo.move({forward,side:inputAxis(Number(keys.has('KeyD'))-Number(keys.has('KeyA')),pad.moveX),vertical:inputAxis(Number(keys.has('KeyE'))-Number(keys.has('KeyQ')),Number(buttonHeld(pad,PAD.rb))-Number(buttonHeld(pad,PAD.lb))),turn:Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')),faster:keys.has('ShiftLeft')||keys.has('ShiftRight')||buttonHeld(pad,PAD.l3)},dt,g,world.bounds)
  const f=photo.frame;pos.set(f.x,f.y,f.z);viewYaw=f.yaw;viewPitch=f.pitch;viewFov=f.fov
 }else if(mode==='drive'&&playerCar){
  const f=rig.update(playerCar,g,(a,b)=>index.blocked(a,b,.45),dt,reduced);pos.set(f.x,f.y,f.z);viewYaw=f.yaw-(padMenu.open||!panel.hidden||guide.dialog.open?0:pad.lookX*1.5);viewPitch=T.MathUtils.clamp(f.pitch-(padMenu.open||!panel.hidden||guide.dialog.open?0:pad.lookY*.55),-1.42,1.35);viewFov=f.fov
 }else pos.set(x,mode==='walk'?followY:g(x,z)+flyY,z)
 if(camera.fov!==viewFov){camera.fov=viewFov;camera.updateProjectionMatrix();dirty=true}
 camera.position.copy(pos);camera.rotation.set(viewPitch,viewYaw,0,'YXZ');sky.position.copy(camera.position)
 if(streamer.update(mobile?Math.round(x/8)*8:x,mobile?Math.round(z/8)*8:z,mode==='aerial'?(mobile?Math.round(flyY/12)*12:flyY):0,mode==='aerial'?'aerial':'walk',now)){dirty=true;sun.shadow.needsUpdate=true;streetlights.refresh()}
 const activityVisible=activityEnabled&&(mode!=='aerial'||flyY<160),fullProfile=activityProfile(world.districtField,x,z,hour,climate.wet),profile=mobile?mobileActivity(fullProfile):fullProfile,focus={x,z,yaw},playerRadius=mode==='drive'?1.5:.35
 const stats=streamer.stats(),localReady=stats.nearReady===stats.nearWanted&&stats.nearReady>0
 if(!photo&&!benchmark.running){
  // Wait for nearby obstacle geometry before admitting parking, then check all actor interactions.
  if(activityVisible&&localReady||!activityVisible)activityDirty=parking.update(dt,focus,activityVisible,profile,p=>parkingFootprint(p).every(([x,z])=>!staticBlocked(x,z,.17)),p=>!activity.agents.some(a=>actorOverlap(p,'car',a.pose,a.kind,.3))&&!parkActivity.walkers.some(a=>actorOverlap(p,'car',a.pose,'person',.3))&&(!playerCar||!actorOverlap(p,'car',playerCar,'car',.3)))||activityDirty
  if(activityVisible&&localReady||!activityVisible)activityDirty=activity.update(dt,focus,activityVisible,active&&panel.hidden,actorClear,playerRadius,profile)||activityDirty
  activityDirty=parkActivity.update(dt,focus,activityVisible&&localReady,active&&panel.hidden&&(mode!=='aerial'||flyY<160),p=>!staticBlocked(p.x,p.z,.3)&&!parking.blocked(p.x,p.z,.35)&&!activity.blocked(p.x,p.z,.35)&&(!playerCar||!actorOverlap(p,'person',playerCar,'car',.2)),playerRadius,profile)||activityDirty
 }
 if(!ready&&(stats.nearReady===stats.nearWanted&&stats.nearReady>0||now-bootTime>12000)){ready=true;loading.hidden=true;intro.hidden=false;mini.hidden=false}
 if(!ready)el('loadtext').textContent=`Streaming nearby streets · ${stats.nearReady}/${stats.nearWanted} detailed sectors${stats.errors?' · retrying':''}`
 if(forceAtmosphere||(atmosphereDirty&&now-lastAtmosphere>=67)){sample=sampleAtmosphere(hour,latitude,climate);applyAtmosphere(sample,sky,sun,moon,ambient,scene,materials,flyY,mode==='aerial');const fidelity=style==='fidelity'&&!mobile,modernMobile=mobile&&style!=='retro';sky.material.uniforms.richness.value=fidelity?1:0;renderer.toneMapping=fidelity||modernMobile?T.AgXToneMapping:T.ACESFilmicToneMapping;renderer.toneMappingExposure=fidelity?1.12:modernMobile?1.14:1.06
 if(fidelity){const daylight=1-sample.night;sun.intensity*=1+.10*daylight;ambient.intensity*=1-.28*daylight;scene.environmentIntensity*=.89;materials.grass.color.setHex(0x778b54);sky.material.uniforms.top.value.lerp(new T.Color(0x367fb8),.40*daylight*(1-climate.haze));sky.material.uniforms.horizon.value.lerp(new T.Color(0xadcfe0),.16*daylight*(1-climate.haze))}
 else if(modernMobile){materials.grass.color.setHex(0x748b56);sun.intensity*=1.10;ambient.intensity*=.84;sky.material.uniforms.top.value.lerp(new T.Color(0x4389bd),.26*(1-sample.night)*(1-climate.haze))}
 else materials.grass.color.setHex(0x829360)
 if(mobile&&scene.fog instanceof T.Fog){scene.fog.far=Math.min(scene.fog.far,mode==='aerial'?Math.min(1500,780+flyY*.6):510);scene.fog.near=Math.min(scene.fog.near,scene.fog.far*.62)}
 if(materials.water.userData.skyTint)materials.water.userData.skyTint.value.copy(sample.horizon);if(materials.glass.userData.daylight)materials.glass.userData.daylight.value=1-sample.night;if(materials.water.userData.fidelity)materials.water.userData.fidelity.value=fidelity||modernMobile?1:0
 const reflection=materials.glass.userData;reflection.sky.value.copy(sky.material.uniforms.top.value);reflection.sun.value.copy(sample.direction);reflection.cloud.value=climate.cloud;reflection.haze.value=climate.haze;reflection.modern.value=style==='retro'?0:1
 lastAtmosphere=now;atmosphereDirty=false;forceAtmosphere=false;dirty=true}
 if(groundDetail.update(pos.x,pos.z,Math.max(0,pos.y-g(pos.x,pos.z)),quality,(!mobile&&style==='fidelity')||(mobile&&quality!=='economy'&&style!=='retro'),motionTime,climate.wind))dirty=true;canvas.dataset.grassTufts=String(groundDetail.mesh.visible?groundDetail.mesh.count:0)
 regional.update(motionTime);animateEnvironment(sample,motionTime,sky,rain,materials,pos,mode==='aerial')
 activeLamps=streetlights.update(x,z,sample.night,mode==='aerial')
 const shadowAltitude=mode==='aerial'?Math.max(0,pos.y-g(pos.x,pos.z)):0,shadowView=mode==='aerial',sunShadows=(!mobile||mobileShadows())&&sample.intensity>.18&&(!shadowView||shadowAltitude<(mobile?100:390))
 if(sun.castShadow!==sunShadows){sun.castShadow=sunShadows;sun.shadow.needsUpdate=sunShadows;dirty=true}
 if((Math.hypot(pos.x-lastShadowX,pos.z-lastShadowZ)>4.5||!Number.isFinite(lastShadowX)||lastLightDirection.distanceToSquared(sample.lightDirection)>.0004||lastShadowQuality!==quality||Math.abs(shadowAltitude-lastShadowAltitude)>15||lastShadowEnabled!==sunShadows)){
  const frame=shadowFrame(new T.Vector3(pos.x,g(pos.x,pos.z),pos.z),sample.lightDirection,quality,shadowAltitude,shadowView)
  if(lastShadowExtent!==frame.extent||lastShadowQuality!==quality){Object.assign(sun.shadow.camera,{left:-frame.extent,right:frame.extent,top:frame.extent,bottom:-frame.extent,near:1,far:frame.far});sun.shadow.camera.updateProjectionMatrix();sun.shadow.radius=frame.radius;sun.shadow.normalBias=frame.normalBias;lastShadowExtent=frame.extent}
  sun.target.position.copy(frame.center);sun.position.copy(frame.position);sun.target.updateMatrixWorld();lastLightDirection.copy(sample.lightDirection);lastShadowX=pos.x;lastShadowZ=pos.z;lastShadowQuality=quality;lastShadowEnabled=sunShadows;lastShadowAltitude=shadowAltitude;sun.shadow.needsUpdate=sunShadows;dirty=true
 }
 if(benchmark.running||capturePending||dirty||(activityDirty&&now-lastVisualRender>=66)||(active&&motion&&now-lastVisualRender>=83)||lastRendered.distanceToSquared(pos)>.000001||Math.abs(renderedYaw-viewYaw)>.00001||Math.abs(renderedPitch-viewPitch)>.00001){living.update([...activity.agents,...parkActivity.walkers,...parking.cars],playerCar&&Math.hypot(playerCar.x-x,playerCar.z-z)<ACTIVITY_RANGE+35&&(mode!=='aerial'||flyY<160)?playerCar:null,sample.night,activityVisible);activityDirty=false;if(mobileVisibility){if(sunShadows){sun.updateMatrixWorld(true);sun.target.updateMatrixWorld(true);sun.shadow.updateMatrices(sun)}const v=mobileVisibility.update(camera,sunShadows?sun.shadow.camera:undefined);canvas.dataset.frustumCulled=String(v.culled);canvas.dataset.occluded=String(v.occluded);canvas.dataset.shadowRetained=String(v.shadowRetained)}metrics=presentation.render(scene,camera,style);canvas.dataset.visualStyle=style;canvas.dataset.renderWidth=String(metrics.width);canvas.dataset.renderHeight=String(metrics.height);canvas.dataset.postprocess=String(metrics.postprocess);canvas.dataset.hdr=String(metrics.hdr);canvas.dataset.samples=String(metrics.samples);lastRendered.copy(pos);renderedYaw=viewYaw;renderedPitch=viewPitch;dirty=false;frameCount++;lastVisualRender=now
  if(benchmark.running){if(photo||blend<1||panel.hidden||credits.open||guide.dialog.open)benchmark.cancel('View changed. Run again.');else benchmark.record(now,benchmarkContext(),metrics);refreshBenchmark()}
  if(capturePending){capturePending=false;canvas.toBlob(blob=>{if(!blob){photoStatus.textContent='Unable to save image.';return}exportFile(blob,'amherst-run-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png');captureCount++;photoStatus.textContent='PNG exported without interface.'},'image/png')}
 }
 if(now-lastUI>150){lastUI=now;if(cycle)refreshControls();const engines:EngineSource[]=activity.agents.filter(a=>a.kind==='car').map(a=>({id:a.id,x:a.pose.x,z:a.pose.z,speed:a.speed}));if(mode==='drive'&&playerCar)engines.push({id:-1,x:playerCar.x,z:playerCar.z,speed:playerCar.speed,load:Math.max(Number(keys.has('KeyW')||keys.has('ArrowUp')),pad.rt,Math.max(0,pad.moveY)),player:true})
 audio.update(climate.wind,climate.rain,sample.night,mode==='aerial',{listener:{x:pos.x,z:pos.z,yaw:viewYaw},engines,walkDistance,paved:roadIndex.clearance(x,z,8)<1.8,active:active&&panel.hidden});if(lastGuideCount!==guide.count||!region&&Math.hypot(x-lastMapX,z-lastMapZ)>12)drawMap();ctx.drawImage(base,0,0);guide.update([x,z],mode==='walk',started);const target=guide.waypoint
 if(!benchmark.running)refreshJourney(viewYaw);const route=journey.route
 if(route&&journey.status!=='complete'){ctx.save();ctx.strokeStyle='#e6b861';ctx.lineWidth=region?2.3:3;ctx.lineJoin='round';ctx.beginPath();route.points.forEach((p,i)=>i?ctx.lineTo(mx(p[0]),mz(p[1])):ctx.moveTo(mx(p[0]),mz(p[1])));ctx.stroke();ctx.fillStyle='#f4d38a';ctx.beginPath();ctx.arc(mx(route.end[0]),mz(route.end[1]),4,0,Math.PI*2);ctx.fill();ctx.restore()}
 if(target){ctx.save();ctx.strokeStyle='#efd19a';ctx.lineWidth=1.2;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(mx(x),mz(z));ctx.lineTo(mx(target.point[0]),mz(target.point[1]));ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(mx(target.point[0]),mz(target.point[1]),5,0,Math.PI*2);ctx.stroke();ctx.restore()}
 ctx.save();ctx.translate(mx(x),mz(z));ctx.rotate(-yaw);ctx.fillStyle='#f4c76c';ctx.strokeStyle='#24372d';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(0,2);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 el('coords').textContent=Math.round(Math.abs(x))+' m '+(x<0?'W':'E')+' · '+Math.round(Math.abs(z))+' m '+(z<0?'N':'S');let name=roadIndex.nearest(x,z)||(Math.hypot(x,z)<1400?'Amherst':'Amherst surroundings');for(const [label,p] of destinations)if(Math.hypot(x-p[0],z-p[1])<260)name=label;if(Math.hypot(x,z)<34)name='Victoria Square';if(guide.near&&Math.hypot(x-guide.near.point[0],z-guide.near.point[1])<25)name=guide.near.name;el('place').textContent=name;if(df){const d=districtAt(df,x,z);el('district-label').textContent=districtDefinition(d).label+' · inferred';canvas.dataset.district=d}el('altitude').textContent=' · '+g(x,z).toFixed(1)+' m elevation';canvas.dataset.frames=String(frameCount);canvas.dataset.position=x.toFixed(2)+','+z.toFixed(2)
 const stream=el('stream');stream.textContent=stats.errors?`Retrying ${stats.errors} sector(s) · ${stats.loaded}/${stats.wanted}`:`${stats.loaded}/${stats.wanted} sectors · ${stats.near} detailed`;stream.title=`Near ${stats.near} · Mid ${stats.mid} · Far ${stats.far} · ${stats.pending} pending`
 el('activity-status').textContent=activityEnabled?activity.countCars+' moving · '+parking.cars.length+' parked · '+(activity.countPeople+parkActivity.walkers.length)+' people · '+profile.period:'World activity off';if(mode==='drive'&&playerCar)el('speed-value').textContent=String(Math.round(Math.abs(playerCar.speed)*3.6));if(driveMessageUntil&&now>driveMessageUntil){el('drive-message').hidden=true;driveMessageUntil=0}
 canvas.dataset.mode=mode;canvas.dataset.speed=String(playerCar&&mode==='drive'?playerCar.speed.toFixed(3):'0');canvas.dataset.actorDistance=activity.distanceTravelled.toFixed(2);canvas.dataset.cars=String(activity.countCars);canvas.dataset.people=String(activity.countPeople+parkActivity.walkers.length);canvas.dataset.parkPeople=String(parkActivity.walkers.length);canvas.dataset.parkDistance=parkActivity.distanceTravelled.toFixed(2);canvas.dataset.parkedCars=String(parking.cars.length);canvas.dataset.activityPeriod=profile.period;canvas.dataset.carTarget=String(profile.cars);canvas.dataset.personTarget=String(profile.people);canvas.dataset.parkTarget=String(profile.parkPeople);canvas.dataset.activity=String(activityEnabled);canvas.dataset.obstacles=String(obstacles.count);canvas.dataset.discoveries=String(guide.count);canvas.dataset.nearPlace=guide.near?.id??'';canvas.dataset.waypoint=guide.waypoint?.id??'';canvas.dataset.sectors=String(stats.loaded);canvas.dataset.wanted=String(stats.wanted);canvas.dataset.near=String(stats.near);canvas.dataset.mid=String(stats.mid);canvas.dataset.far=String(stats.far);canvas.dataset.pending=String(stats.pending);canvas.dataset.errors=String(stats.errors);canvas.dataset.evictions=String(stats.evictions);canvas.dataset.cached=String(stats.cached);canvas.dataset.cacheHits=String(stats.cacheHits);canvas.dataset.quality=quality;canvas.dataset.shadowSize=String(shadowPixels());canvas.dataset.shadowExtent=String(lastShadowExtent);canvas.dataset.sunShadows=String(sun.castShadow);canvas.dataset.triangles=String(metrics?.triangles??0);canvas.dataset.calls=String(metrics?.calls??0);el('render-metrics').textContent=metrics?metrics.width+' × '+metrics.height+' px · '+Math.round(metrics.triangles/1000).toLocaleString()+'k triangles · '+metrics.calls+' draw calls':'';el('cache-metrics').textContent=stats.cached+' recent sectors · '+stats.cacheHits+' reused'
 canvas.dataset.hour=hour.toFixed(3);canvas.dataset.weather=weather;canvas.dataset.weatherBlend=blend.toFixed(2);canvas.dataset.sunElevation=sample.direction.y.toFixed(3);canvas.dataset.night=sample.night.toFixed(3);canvas.dataset.rain=String(rain.visible);canvas.dataset.wetness=climate.wet.toFixed(2);canvas.dataset.motionTime=motionTime.toFixed(3);canvas.dataset.lamps=String(activeLamps);canvas.dataset.sound=String(audio.playing);canvas.dataset.audioVoices=String(audio.playing?audio.voiceCount:0);canvas.dataset.cameraView=mode==='drive'?rig.view:mode;canvas.dataset.photo=String(!!photo);canvas.dataset.photoPosition=photo?[pos.x,pos.y,pos.z].map(v=>v.toFixed(2)).join(','):'';canvas.dataset.fov=String(camera.fov);canvas.dataset.captures=String(captureCount);canvas.dataset.walkDistance=walkDistance.toFixed(2)}
 requestAnimationFrame(frame)}
 requestAnimationFrame(frame)
}
boot().catch(e=>{console.error(e);el('loadtext').textContent='Unable to load 3D scene. This game needs a WebGL 2 capable browser or Android System WebView. '+String(e);})

