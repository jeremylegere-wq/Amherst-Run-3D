import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DriveCamera,PhotoCamera,driveCameraTarget,terrainAttitude} from '../src/camera-rig.ts'
import {acousticPosition,engineTone,selectTrafficVoices,TRAFFIC_VOICES} from '../src/ambient-audio.ts'
import {RoadNetwork,sampleTurn,sampleTrack,driveStep,simulatedGrip,LocalActivity} from '../src/mobility.ts'
import {planShoreline,buildShoreline} from '../src/shoreline.ts'
import {RoadIndex,SpatialIndex,inPolygon} from '../src/world.ts'
const flat=()=>0,clear=()=>false,p={x:0,z:0,yaw:0,speed:6,steer:0}
test('three terrain-aware vehicle cameras, smooth short-angle following and mapped wall probe',()=>{
 const chase=driveCameraTarget(p,'chase',flat,clear),wide=driveCameraTarget(p,'wide',flat,clear),hood=driveCameraTarget(p,'hood',flat,clear)
 assert.ok(wide.z>chase.z&&wide.y>chase.y&&hood.z<0&&hood.y<chase.y)
 assert.ok(driveCameraTarget(p,'chase',flat,(_,z)=>z>=4).z<4)
 const rig=new DriveCamera();assert.equal(rig.cycle(),'wide');assert.equal(rig.cycle(),'hood');assert.equal(rig.cycle(),'chase')
 const a=rig.update(p,flat,clear,.05,false),b=rig.update({...p,x:8},flat,clear,.05,false)
 assert.ok(b.x>a.x&&b.x<8);assert.equal(rig.update({...p,x:8},flat,clear,.05,true).x,8)
 const grade=terrainAttitude(p,(x,z)=>.15*x-.1*z);assert.ok(grade.pitch>0&&grade.roll>0&&Math.abs(grade.grade-.1)<1e-7)
})
test('photo framing never mutates its input, limits travel and focal field safely',()=>{
 const anchor={x:10,y:4,z:5,yaw:0,pitch:0,fov:64},c=new PhotoCamera(anchor),moves={forward:1,side:1,vertical:1,turn:0,faster:true}
 for(let i=0;i<300;i++)c.move(moves,.05,flat,[-100,-100,100,100])
 assert.ok(Math.hypot(c.frame.x-anchor.x,c.frame.z-anchor.z)<=65.00001&&c.frame.y<=49)
 c.lens(1);assert.equal(c.frame.fov,28);c.lens(120);assert.equal(c.frame.fov,95)
 c.look(50,9999);assert.equal(c.frame.pitch,-1.52)
 for(let i=0;i<300;i++)c.move({...moves,vertical:-1},.05,flat,[0,0,30,30])
 assert.ok(c.frame.x<=28&&c.frame.z>=2&&c.frame.y>=.8)
 assert.deepEqual(anchor,{x:10,y:4,z:5,yaw:0,pitch:0,fov:64})
})
test('wet and uphill handling have bounded, gradual effects; wet braking is less effective',()=>{
 assert.ok(simulatedGrip(true,1)<simulatedGrip(true,0));assert.ok(simulatedGrip(false,0)<simulatedGrip(true,0))
 const input={throttle:1,steer:0,brake:false},start={...p,speed:0},ok=()=>true
 const dry=driveStep(start,input,.2,ok,true,0,0),wet=driveStep(start,input,.2,ok,true,1,0),hill=driveStep(start,input,.2,ok,true,0,.1)
 assert.ok(dry.speed>wet.speed&&dry.speed>hill.speed&&hill.speed>0)
 const brake={throttle:0,steer:0,brake:true};assert.ok(driveStep(p,brake,.2,ok,true,1).speed>driveStep(p,brake,.2,ok,true,0).speed)
 assert.ok(Object.values(driveStep(p,input,.2,ok,true,NaN,NaN)).every(Number.isFinite))
})
test('listener-relative stereo, distance rolloff, finite engine synthesis and bounded voice selection',()=>{
 const listener={x:0,z:0,yaw:0}
 assert.ok(acousticPosition(listener,{x:10,z:0}).pan>.9)
 assert.ok(acousticPosition({...listener,yaw:Math.PI},{x:10,z:0}).pan<-.9)
 assert.ok(acousticPosition(listener,{x:1,z:0}).gain>acousticPosition(listener,{x:70,z:0}).gain)
 assert.equal(acousticPosition(listener,{x:120,z:0}).gain,0)
 assert.ok(engineTone(5,1).hz>engineTone(0,0).hz&&Object.values(engineTone(NaN,NaN)).every(Number.isFinite))
 const engines=Array.from({length:12},(_,id)=>({id,x:(id+1)*10,z:0,speed:1}));engines.push({id:99,x:1,z:0,speed:1,player:true})
 const picked=selectTrafficVoices(listener,engines,new Set());assert.equal(picked.length,TRAFFIC_VOICES);assert.deepEqual(picked.map(v=>v.id),[0,1,2,3])
 assert.ok(selectTrafficVoices(listener,[...engines,{id:80,x:43,z:0,speed:2}],new Set([80])).some(v=>v.id===80))
})
const rd=(name,points,extra={})=>({name,points,width:8,type:'main',...extra})
test('continuous road junction curves stay on a valid mapped connection, reject blocked and bridge connections',()=>{
 const n=new RoadNetwork([rd('Approach',[[-40,0],[0,0]]),rd('Crossing',[[0,-40],[0,40]])]),a=n.tracks[0],p=n.junction(a,33,1,()=>true,0)
 assert.ok(p);assert.deepEqual(sampleTurn(p,0),sampleTrack(a,33,1,'car'));assert.deepEqual(sampleTurn(p,p.length),sampleTrack(p.track,p.s,p.dir,'car'))
 let last=sampleTurn(p,0);for(let d=.1;d<p.length;d+=.1){const next=sampleTurn(p,d);assert.ok(Math.hypot(next.x-last.x,next.z-last.z)<=.105);last=next}
 assert.equal(n.junction(a,33,1,()=>false,0),null)
 assert.equal(n.junction(a,10,1,()=>true,0),null)
 const bridge=new RoadNetwork([rd('Approach',[[-40,0],[0,0]],{bridge:1}),rd('Crossing',[[0,-40],[0,40]])]);assert.equal(bridge.junction(bridge.tracks[0],33,1,()=>true),null)
 const sim=new LocalActivity(n);const actor={id:0,kind:'car',track:a,s:33,dir:1,speed:3,desired:6,pose:sampleTrack(a,33,1,'car'),color:0,phase:0,wait:0};sim.agents.push(actor)
 // Permit only this actor's corridor, keeping other spawned cars out.
 const focus={x:-100,z:-100,yaw:0};let previous=actor.pose,turned=false
 for(let i=0;i<140&&actor.track===a;i++){sim.update(.05,focus,true,true,(p,k)=>k==='car');const d=Math.hypot(actor.pose.x-previous.x,actor.pose.z-previous.z);assert.ok(d<.4);previous=actor.pose;if(actor.turn)turned=true}
 assert.ok(turned);assert.equal(actor.track,p.track)
})
test('shoreland detail is deterministic, bounded, outside actual original water polygons and excluded at far LOD',()=>{
 const water={points:[[20,20],[80,20],[80,80],[20,80]]},w={bounds:[0,0,400,400],water:[water],terrain:{x:0,z:0,nx:2,nz:2,step:400,heights:[0,0,0,0]}}
 const tile={cellBounds:[0,0,400,400],trees:[],rails:[]},b=new SpatialIndex([]),r=new RoadIndex([])
 const reeds=planShoreline(w,tile,'near',b,r);assert.ok(reeds.length>10&&reeds.length<=90)
 assert.ok(reeds.every(p=>!inPolygon(p.x,p.z,water.points)&&p.x>=0&&p.x<400&&p.z>=0&&p.z<400))
 assert.deepEqual(reeds,planShoreline(w,tile,'near',b,r));assert.equal(planShoreline(w,tile,'far',b,r).length,0)
 assert.ok(planShoreline(w,tile,'mid',b,r).length<=40)
 const layer=buildShoreline(w,tile,'near',b,r);assert.equal(layer.children[0].count,reeds.length);assert.ok(layer.children[0].instanceMatrix.array.every(Number.isFinite))
})
test('actual Amherst source supports cross-street connectors and bounded land-side vegetation',async()=>{
 const {readFileSync}=await import('node:fs')
 const dir=new URL('../public/world/tiles/',import.meta.url),m=JSON.parse(readFileSync(new URL('manifest.json',dir))),w=m.overview,n=new RoadNetwork(w.roads),r=new RoadIndex(w.roads),b=new SpatialIndex(w.buildings)
 const {vehicleFootprint}=await import('../src/mobility.ts')
 const clear=p=>r.clearance(p.x,p.z,8)<-.35&&vehicleFootprint(p).every(([x,z])=>!b.blocked(x,z,.57))
 let cross=0
 for(const t of n.tracks)if(t.length>25)for(const dir of [1,-1]){const p=n.junction(t,dir===1?t.length-6:6,dir,clear,0);if(p&&p.track.road.name!==t.road.name){assert.ok(p.samples.every(clear));cross++}}
 assert.ok(cross>30)
 const raw=readFileSync(new URL('terrain-height.bin',dir));w.terrain.heights=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2)
 const t=JSON.parse(readFileSync(new URL('t1-17.json',dir))),reeds=planShoreline(w,t,'near',b,r)
 assert.ok(reeds.length>0&&reeds.length<=90);assert.ok(reeds.every(p=>r.clearance(p.x,p.z,8)>=2.1&&!b.blocked(p.x,p.z,.6)))
})
