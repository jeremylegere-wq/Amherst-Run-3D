import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {activityProfile,DEFAULT_ACTIVITY,PERSON_ROLES,VEHICLE_FORMS,weightedChoice} from '../src/activity-profile.ts'
import {ParkingLife,planParking,parkingStudy,parkingFootprint,MAX_PARKED_CARS} from '../src/parking-life.ts'
import {RoadNetwork,LocalActivity,actorOverlap,MAX_CARS,MAX_PEDESTRIANS} from '../src/mobility.ts'
import {ParkActivity,MAX_PARK_PEOPLE} from '../src/park-activity.ts'
import {LivingActors} from '../src/actors.ts'
import {DISTRICTS, districtAt} from '../src/districts.ts'
import {RoadIndex,SpatialIndex,ground,inPolygon} from '../src/world.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const idx=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads)
const stop=k=>w.districtStops.find(s=>s.kind===k).point
const profile=(k,h,wet=0)=>activityProfile(w.districtField,...stop(k),h,wet)
const all=planParking(w,idx,roads)
test('blended district and wetness schedules have plausible bounded targets and continuously wrap at midnight',()=>{
 for(const s of w.districtStops)for(let hour=0;hour<24;hour+=.1){
  const p=activityProfile(w.districtField,...s.point,hour,.25)
  assert.ok(p.cars>=0&&p.cars<=MAX_CARS&&p.people>=0&&p.people<=MAX_PEDESTRIANS&&p.parkPeople>=0&&p.parkPeople<=MAX_PARK_PEOPLE&&p.parked>=0&&p.parked<=1)
  assert.ok(p.vehicleWeights.length===4&&p.personWeights.length===4&&[...p.vehicleWeights,...p.personWeights,p.speed,p.walkSpeed].every(x=>Number.isFinite(x)&&x>=0))
 }
 assert.ok(profile('commercial',12).people>profile('commercial',23).people)
 assert.ok(profile('residential',12).people>profile('residential',23).people)
 assert.ok(profile('commercial',12).cars>profile('woodland',12).cars)
 assert.ok(profile('heritage',12).parkPeople>profile('heritage',12,.95).parkPeople)
 assert.ok(profile('commercial',12).people>profile('commercial',12,.95).people)
 assert.ok(profile('industrial',12).vehicleWeights[2]>profile('heritage',12).vehicleWeights[2])
 assert.ok(profile('industrial',12).personWeights[2]>profile('commercial',12).personWeights[2])
 assert.ok(profile('commercial',12).personWeights[1]>profile('industrial',12).personWeights[1])
 assert.deepEqual(profile('heritage',0),profile('heritage',24))
 assert.ok(Math.abs(profile('heritage',23.999).parked-profile('heritage',0).parked)<.001)
 // Interpolated field transitions avoid discontinuities at district boundaries (before integer target rounding).
 const field={x:0,z:0,step:100,nx:2,nz:2,cells:'0222'},a=activityProfile(field,49,0,12),b=activityProfile(field,51,0,12)
 assert.ok(Math.abs(a.parked-b.parked)<.01);assert.ok(a.vehicleWeights.every((v,i)=>Math.abs(v-b.vehicleWeights[i])<.01))
 for(const [i,r] of PERSON_ROLES.entries())assert.equal(weightedChoice(PERSON_ROLES,PERSON_ROLES.map((_,j)=>i===j?1:0),.99),r)
 console.log('Noon/night district activity:',w.districtStops.map(s=>[s.kind,profile(s.kind,12).cars,profile(s.kind,12).people,profile(s.kind,23).cars,profile(s.kind,23).people]))
})
test('schedule changes gradually retire distant actors, retain nearby actors and use deterministic role-specific speed and pause behaviour',()=>{
 const network=new RoadNetwork(Array.from({length:7},(_,i)=>({name:'Street '+i,type:'side',width:7,points:[[-300,i*16-48],[300,i*16-48]]}))),focus={x:0,z:0,yaw:0},clear=()=>true
 const sim=new LocalActivity(network,83),twin=new LocalActivity(network,83),busy={...DEFAULT_ACTIVITY,personWeights:[0,0,0,1],vehicleWeights:[0,0,1,0]}
 for(let i=0;i<120;i++){sim.update(.05,focus,true,true,clear,.35,busy);twin.update(.05,focus,true,true,clear,.35,busy)}
 assert.deepEqual(sim.agents,twin.agents);assert.ok(sim.countPeople>5&&sim.countCars>5)
 assert.ok(sim.agents.filter(a=>a.kind==='car').every(a=>a.vehicle==='pickup'));assert.ok(sim.agents.filter(a=>a.kind==='person').every(a=>a.role==='stroller'&&a.desired<=1.04))
 const before=sim.agents.length,near=sim.agents.filter(a=>Math.hypot(a.pose.x,a.pose.z)<=42).map(a=>a.id),quiet={...busy,cars:0,people:0}
 for(let i=0;i<350;i++)sim.update(.05,focus,true,false,clear,.35,quiet)
 assert.ok(sim.agents.length<before);assert.ok(near.every(id=>sim.agents.some(a=>a.id===id)));assert.ok(sim.agents.every(a=>Math.hypot(a.pose.x,a.pose.z)<=42))
 const solo=new LocalActivity(network,149),one={...busy,cars:0,people:1}
 solo.update(.05,focus,true,true,clear,.35,one);assert.equal(solo.agents.length,1)
 const actor=solo.agents[0];actor.untilPause=0
 const previous={...actor.pose};solo.update(.05,focus,true,true,clear,.35,one);assert.ok(actor.pause>0);assert.deepEqual(actor.pose,previous);assert.equal(actor.speed,0)
 solo.update(.05,focus,false,true,clear,.35,one);assert.equal(solo.agents.length,0)
})
test('parking plan is deterministic, independent of occupancy, bounded and entirely supported by mapped polygons',()=>{
 assert.deepEqual(all,planParking(w,idx,roads));assert.ok(all.length>1000)
 assert.equal(new Set(all.map(a=>a.id)).size,all.length)
 const counts=new Map();for(const a of all){counts.set(a.lot,(counts.get(a.lot)??0)+1);assert.ok(VEHICLE_FORMS.includes(a.vehicle))
  for(const [x,z] of parkingFootprint(a.pose)){assert.ok(inPolygon(x,z,w.parking[a.lot].points));assert.ok(!idx.blocked(x,z,.2));assert.ok(roads.clearance(x,z,18)>.55);assert.ok(Math.abs(ground(t,x,z)-ground(t,a.pose.x,a.pose.z))<.55)}
 }
 assert.ok(counts.size>50&&Math.max(...counts.values())<=40)
 const fraction=all.filter(a=>a.threshold<.5).length/all.length;assert.ok(fraction>.40&&fraction<.60)
 const study=parkingStudy(w,all,idx,roads);assert.ok(study&&study.road);assert.ok(!idx.blocked(...study.point,.9));assert.ok(roads.clearance(...study.point,20)>=.9)
 assert.ok(!w.parking.some(p=>inPolygon(...study.point,p.points)))
 console.log('Parking candidate positions:',all.length,'lots',counts.size,'study',study.road)
})
test('parked vehicles have stable placement, player and obstacle safety, bounded capacity and local-only lifecycle',()=>{
 const study=parkingStudy(w,all,idx,roads),focus={x:study.point[0],z:study.point[1],yaw:0},noon=activityProfile(w.districtField,focus.x,focus.z,12),p=new ParkingLife(all),q=new ParkingLife(all)
 const near=a=>Math.hypot(a.x-focus.x,a.z-focus.z),clear=()=>true,spawn=a=>near(a)>14
 p.update(.05,focus,true,noon,clear,spawn);q.update(.05,focus,true,noon,clear,spawn)
 assert.deepEqual(p.cars,q.cars);assert.ok(p.cars.length>3&&p.cars.length<=MAX_PARKED_CARS)
 for(const a of p.cars){assert.ok(near(a.pose)>14&&near(a.pose)<170);assert.ok(p.blocked(a.pose.x,a.pose.z));assert.ok(p.cars.every(b=>b===a||!actorOverlap(a.pose,'car',b.pose,'car',.25)))}
 const held=p.cars[0];for(let i=0;i<20;i++)p.update(.05,focus,true,noon,a=>a!==held.pose,spawn)
 assert.ok(!p.cars.some(a=>a.id===held.id))
 p.update(.05,{x:9000,z:9000,yaw:0},true,noon,clear,spawn);assert.equal(p.cars.length,0);p.update(.05,focus,true,noon,clear,spawn);assert.ok(p.cars.length>0);p.update(.05,focus,false,noon,clear,spawn);assert.equal(p.cars.length,0)
})
test('park visitors taper in rain/night without leaving the path and renderer fits worst-case combined batches',()=>{
 const park=w.parkVisits.find(v=>v.name==='Curry Park'),focus={x:park.point[0],z:park.point[1],yaw:0},clear=()=>true
 const p=new ParkActivity(w.parkPaths,29),q=new ParkActivity(w.parkPaths,29),night={...DEFAULT_ACTIVITY,parkPeople:0}
 p.update(.05,focus,true,false,clear,.35,DEFAULT_ACTIVITY);q.update(.05,focus,true,false,clear,.35,night);assert.ok(p.walkers.length>0);assert.equal(q.walkers.length,0)
 const people=Array.from({length:MAX_PEDESTRIANS+MAX_PARK_PEOPLE},(_,i)=>({...p.walkers[0],id:i,pose:{x:i,z:10,yaw:0},role:'worker'}))
 const moving=Array.from({length:MAX_CARS},(_,i)=>({kind:'car',id:i,pose:{x:i*3,z:0,yaw:0},color:i%8,vehicle:'pickup'}))
 const parked=Array.from({length:MAX_PARKED_CARS},(_,i)=>({kind:'parked',id:i+2000,pose:{x:i*3,z:-8,yaw:0},color:i%8,vehicle:'pickup'}))
 const renderer=new LivingActors(()=>10);renderer.update([...moving,...parked,...people],{x:0,z:20,yaw:0,speed:0,steer:0},.9,true)
 for(const b of renderer.group.children){assert.ok(b.count<=b.instanceMatrix.count);assert.ok(b.instanceMatrix.array.every(Number.isFinite))}
 assert.equal(renderer.group.getObjectByName('parked-headlights').count,MAX_PARKED_CARS*2);assert.equal(renderer.group.getObjectByName('vehicle-headlights').count,(MAX_CARS+1)*2);assert.equal(renderer.group.getObjectByName('people-accessories').count,people.length*3)
 renderer.update([],null,0,false);assert.ok(renderer.group.children.every(m=>m.count===0));renderer.dispose()
})
