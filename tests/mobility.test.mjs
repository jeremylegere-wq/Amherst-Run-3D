import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {RoadNetwork,LocalActivity,sampleTrack,sampleTurn,actorOverlap,actorBlocks,driveStep,findVehicleSpawn,vehicleFootprint,MAX_CARS,MAX_PEDESTRIANS,ACTIVITY_RANGE} from '../src/mobility.ts'
import {LivingActors} from '../src/actors.ts'
import {RoadIndex,SpatialIndex} from '../src/world.ts'
const rd=(name,points,extra={})=>({name,type:'side',width:6,points,...extra})
const network=new RoadNetwork([rd('Test',[[-300,0],[0,0]]),rd('Test',[[0,0],[300,0]]),rd('Test',[[-300,15],[300,15]]),rd('Vertical',[[0,-300],[0,300]]),rd('No track',[[10,-10],[10,20]],{type:'lane'}),rd('Gravel',[[8,-8],[8,20]],{surface:'gravel'})])
test('road projections use actual polylines, lane side follows right-hand travel and only eligible roads are selected',()=>{
 assert.equal(network.tracks.length,4)
 const r=network.nearby(-20,1,6)[0];assert.equal(r.track.road.name,'Test');assert.equal(r.distance,1);assert.equal(r.s,280)
 const to=sampleTrack(r.track,r.s,1,'car'),back=sampleTrack(r.track,r.s,-1,'car'),person=sampleTrack(r.track,r.s,1,'person')
 assert.ok(to.z>0&&back.z<0&&person.z>to.z);assert.ok(Math.abs(to.x+20)<1e-8)
 const next=network.continuation(r.track,1,'car');assert.equal(next.track.id,1);assert.equal(next.dir,1);assert.equal(next.s,0)
 assert.equal(network.continuation(network.tracks[2],1,'car'),null)
})
test('vehicle proximity distinguishes opposite lanes and turning footprint is finite',()=>{
 const a={x:0,z:0,yaw:0},b={x:2.9,z:0,yaw:Math.PI},c={x:0,z:-3,yaw:0}
 assert.equal(actorOverlap(a,'car',b,'car'),false);assert.equal(actorOverlap(a,'car',c,'car'),true)
 assert.ok(actorBlocks(a,'car',0,1.8));assert.ok(!actorBlocks(a,'car',2.9,0))
 assert.equal(vehicleFootprint(a).length,6);assert.ok(vehicleFootprint({...a,yaw:1.57}).flat().every(Number.isFinite))
})
test('local activity is deterministic, bounded, road anchored; disabled and distant actors clear',()=>{
 const focus={x:0,z:0,yaw:0},clear=()=>true,a=new LocalActivity(network,32),b=new LocalActivity(network,32)
 for(let i=0;i<180;i++){a.update(.05,focus,true,true,clear);b.update(.05,focus,true,true,clear)}
 assert.deepEqual(a.agents,b.agents);assert.ok(a.countCars>0&&a.countCars<=MAX_CARS);assert.ok(a.countPeople>0&&a.countPeople<=MAX_PEDESTRIANS)
 for(const v of a.agents){assert.deepEqual(v.pose,v.turn?sampleTurn(v.turn,v.turnDistance):sampleTrack(v.track,v.s,v.dir,v.kind));assert.ok(v.s>=0&&v.s<=v.track.length)}
 const previous=a.agents.map(a=>({...a.pose}));a.update(.05,focus,true,false,clear);assert.deepEqual(a.agents.slice(0,previous.length).map(a=>a.pose),previous)
 a.update(.05,{x:10000,z:10000,yaw:0},true,true,clear);assert.equal(a.agents.length,0);a.update(.05,focus,false,true,clear);assert.equal(a.agents.length,0)
})
test('car spawn near paved roads, acceleration, reverse, steering, braking and swept collision',()=>{
 const c=findVehicleSpawn(network,{x:-12,z:6,yaw:-Math.PI/2},()=>true)
 assert.ok(c);assert.ok(Math.hypot(c.x+12,c.z-6)<9);assert.equal(findVehicleSpawn(network,{x:5000,z:5000,yaw:0},()=>true),null)
 let p={x:0,z:0,yaw:0,speed:0,steer:0}
 for(let i=0;i<150;i++)p=driveStep(p,{throttle:1,steer:0,brake:false},.05,()=>true,true)
 assert.ok(p.speed<=16&&p.speed>15&&p.z<-20)
 for(let i=0;i<35;i++)p=driveStep(p,{throttle:1,steer:1,brake:true},.05,()=>true,true)
 assert.ok(Math.abs(p.speed)<.001)
 const y=p.yaw;for(let i=0;i<80;i++)p=driveStep(p,{throttle:-1,steer:-1,brake:false},.05,()=>true,true)
 assert.ok(p.speed>=-4&&p.speed<0&&Math.abs(p.yaw-y)>.1)
 let q={x:0,z:0,yaw:0,speed:16,steer:0};q=driveStep(q,{throttle:1,steer:0,brake:false},.2,p=>p.z>-.5,true);assert.ok(q.z>-.5&&q.speed===0)
})
test('actual source roads produce near-town vehicles and people, and renderer batches stay bounded',()=>{
 const m=JSON.parse(readFileSync(new URL('../public/world/tiles/manifest.json',import.meta.url))),w=m.overview,n=new RoadNetwork(w.roads),roads=new RoadIndex(w.roads),index=new SpatialIndex(w.buildings),sim=new LocalActivity(n)
 const clear=(p,kind)=>kind==='car'?roads.clearance(p.x,p.z,8)<-.35&&vehicleFootprint(p).every(([x,z])=>!index.blocked(x,z,.57)):roads.clearance(p.x,p.z,8)>.23&&!index.blocked(p.x,p.z,.28)
 const f={x:w.spawn[0],z:w.spawn[1],yaw:2.16};sim.update(.05,f,true,true,clear);assert.ok(sim.countCars>=4&&sim.countPeople>=4)
 assert.ok(n.tracks.length>250);assert.ok(sim.agents.every(a=>Math.hypot(a.pose.x-f.x,a.pose.z-f.z)<=ACTIVITY_RANGE))
 const c=findVehicleSpawn(n,f,p=>vehicleFootprint(p).every(([x,z])=>!index.blocked(x,z,.57)));assert.ok(c)
 const renderer=new LivingActors(()=>20);renderer.update(sim.agents,c,.9,true)
 let total=0;for(const o of renderer.group.children){assert.ok(o.isInstancedMesh);assert.ok(o.count<=o.instanceMatrix.count);assert.ok(o.instanceMatrix.array.every(Number.isFinite));total+=o.count}
 assert.ok(total>30);renderer.update([],null,0,false);assert.ok(renderer.group.children.every(m=>m.count===0));renderer.dispose()
 console.log('Victoria Square activity:',sim.countCars,'vehicles /',sim.countPeople,'pedestrians')
})
