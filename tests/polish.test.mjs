import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ParkActivity,MAX_PARK_PEOPLE,pathPose} from '../src/park-activity.ts'
import {LivingActors} from '../src/actors.ts'
import {MAX_CARS,MAX_PEDESTRIANS,actorOverlap} from '../src/mobility.ts'
import {qualityPixelRatio,chooseSamples,QUALITY,renderQuality} from '../src/quality.ts'
import {ChunkManager} from '../src/streaming.ts'
import {architectureFor,facadeOpenings} from '../src/architecture.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
import {SpatialIndex,RoadIndex,distSegment,inPolygon} from '../src/world.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root))
const m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const tiles=m.tiles.map(d=>JSON.parse(read(d.id+'.json')))
const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads)
test('quality presets scale drawing pixels and shadows independently of visual style',()=>{
 assert.equal(renderQuality('bogus'),'high');assert.equal(renderQuality('balanced'),'balanced')
 for(const d of [1,1.25,2,4])assert.ok(qualityPixelRatio(d,'economy')<qualityPixelRatio(d,'balanced')&&qualityPixelRatio(d,'balanced')<qualityPixelRatio(d,'high'))
 assert.equal(qualityPixelRatio(1,'high'),1);assert.equal(qualityPixelRatio(2,'economy'),.7)
 assert.equal(chooseSamples([8,4,2],'high'),4);assert.equal(chooseSamples([8,4,2],'balanced'),2);assert.equal(chooseSamples([4],'balanced'),0);assert.equal(chooseSamples([4,2],'economy'),0)
 assert.equal(QUALITY.economy.shadows,1024);assert.ok(QUALITY.economy.shadows<QUALITY.high.shadows)
})
test('park activity uses the identical exported path network, with no links through grass',()=>{
 const actual=tiles.flatMap(t=>t.parkPaths),key=a=>JSON.stringify(a)
 assert.equal(w.parkPaths.length,74);assert.deepEqual(w.parkPaths.map(key).sort(),actual.map(key).sort())
 const sim=new ParkActivity(w.parkPaths,22),twin=new ParkActivity(w.parkPaths,22)
 const visit=w.parkVisits.find(v=>v.name==='Curry Park'),focus={x:visit.point[0],z:visit.point[1],yaw:0},clear=p=>!index.blocked(p.x,p.z,.3)&&roads.clearance(p.x,p.z)>.3
 for(let i=0;i<360;i++){sim.update(.05,focus,true,true,clear);twin.update(.05,focus,true,true,clear)}
 assert.deepEqual(sim.walkers,twin.walkers);assert.ok(sim.walkers.length>=2&&sim.walkers.length<=MAX_PARK_PEOPLE);assert.ok(sim.distanceTravelled>2)
 for(const a of sim.walkers){const e=sim.edges[a.edge];assert.equal(e.park,a.park);assert.ok(a.s>=0&&a.s<=e.length);assert.deepEqual(a.pose,pathPose(e,a.s,a.dir));assert.ok(!actorOverlap(a.pose,'person',focus,'person'));assert.ok(inPolygon(a.pose.x,a.pose.z,w.parks.find(p=>p.name===a.park).points))}
 const positions=sim.walkers.map(a=>a.pose);sim.update(.05,focus,true,false,clear);assert.deepEqual(sim.walkers.slice(0,positions.length).map(a=>a.pose),positions)
 assert.ok(sim.blocked(sim.walkers[0].pose.x,sim.walkers[0].pose.z))
 sim.update(.05,{x:10000,z:10000,yaw:0},true,true,clear);assert.equal(sim.walkers.length,0)
 sim.update(.05,focus,true,false,clear);assert.ok(sim.walkers.length>0);sim.update(.05,focus,false,true,clear);assert.equal(sim.walkers.length,0)
})
test('park visitors stop or turn before an obstacle and actor renderer accommodates the full combined population',()=>{
 const paths=[{park:'Example',a:[-30,0],b:[0,0],width:1.8,surface:'paved'},{park:'Example',a:[0,0],b:[30,0],width:1.8,surface:'paved'}],sim=new ParkActivity(paths),focus={x:0,z:12,yaw:0},clear=p=>Math.abs(p.x)>3
 for(let i=0;i<600;i++)sim.update(.05,focus,true,true,clear)
 assert.ok(sim.walkers.length>0);assert.ok(sim.walkers.every(a=>clear(a.pose)&&distSegment(a.pose.x,a.pose.z,[-30,0],[30,0])<1e-6))
 const living=new LivingActors(()=>0),agents=Array.from({length:MAX_PEDESTRIANS+MAX_PARK_PEOPLE},(_,i)=>({...sim.walkers[0],id:i,pose:{x:i,z:0,yaw:0}}))
 living.update(agents,null,0,true)
 for(const mesh of living.group.children){assert.ok(mesh.count<=mesh.instanceMatrix.count);assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))}
 living.update([],null,0,false);assert.ok(living.group.children.every(m=>m.count===0));living.dispose()
})
test('decoded tile cache is bounded, reuses CPU data without retaining evicted GPU objects and releases on dispose',async()=>{
 const ds=[0,3000,6000].map((x,i)=>({id:'t'+i+'-0',bounds:[x,0,x+20,20],buildings:0,trees:0})),fetches=[],dispose=[]
 const cm=new ChunkManager(ds,{fetch:async d=>{fetches.push(d.id);return {id:d.id,version:1,trees:[],buildings:[]}},build:(p,lod)=>({id:p.id,lod}),attach:()=>{},dispose:g=>dispose.push(g.id)},2,2,1,1000)
 const settle=async x=>{cm.update(x,0,0,'walk');await new Promise(r=>setImmediate(r));cm.update(x,0,0,'walk')}
 await settle(0);await settle(3000);assert.deepEqual(dispose,['t0-0']);assert.equal(cm.stats().cached,1)
 await settle(0);assert.equal(cm.stats().cacheHits,1);assert.equal(fetches.filter(x=>x==='t0-0').length,1)
 await settle(6000);assert.equal(cm.stats().cached,1);await settle(3000);assert.equal(fetches.filter(x=>x==='t1-0').length,2)
 cm.dispose();assert.equal(cm.stats().cached,0);assert.equal(cm.stats().loaded,0)
})
test('source finish takes precedence and generic facades gain deterministic variation without changing measurements',()=>{
 const houses=tiles.flatMap(t=>t.buildings).filter(b=>b.buildingType==='house'),all=tiles.flatMap(t=>t.buildings)
 assert.ok(houses.length>600);const finishes=new Set(),patterns=new Set()
 for(const b of all){const a=architectureFor(b);finishes.add(a.finish);patterns.add(a.pattern)
  if(b.sourceMaterial==='brick')assert.equal(a.finish,'brick');if(b.sourceMaterial==='sandstone')assert.equal(a.finish,'sandstone');if(b.sourceMaterial==='clapboard')assert.equal(a.finish,'siding')
 }
 assert.ok(finishes.size>=5);assert.equal(patterns.size,4)
 for(const b of houses.slice(0,60)){const a=architectureFor(b);assert.deepEqual(a,architectureFor(structuredClone(b)));for(const len of [3,6,10,24])for(const o of facadeOpenings(a,len,b.height,true,0)){assert.ok(o.u-o.w/2>=0&&o.u+o.w/2<=len);assert.ok(o.y-o.h/2>=0&&o.y+o.h/2<=b.height)}}
})
test('actual regional medium-detail crowns and windows use low triangle geometry; near retains volumetric trees',()=>{
 const mat=new T.MeshStandardMaterial(),materials=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage'].map(k=>[k,mat]))
 const tile=tiles.find(t=>t.buildings.length>30&&t.trees.length>50&&t.parkPaths.length>0)
 const [near,mid,far]=['near','mid','far'].map(l=>buildTile(w,tile,materials,index,l))
 const count=g=>{let n=0;g.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)});return n}
 assert.equal(near.getObjectByName('tree-crowns').geometry.attributes.position.count/3,80);assert.equal(mid.getObjectByName('tree-crowns').geometry.attributes.position.count/3,20)
 const panels=mid.children.filter(o=>o.name.startsWith('mid-facade-'));assert.ok(panels.length>=2);assert.ok(panels.every(o=>!o.isInstancedMesh&&o.geometry.attributes.position.count%6===0))
 assert.ok(count(near)>count(mid)&&count(mid)>count(far));console.log('Regional sector triangle budget near / mid / far:',[near,mid,far].map(count))
 for(const g of [near,mid,far])disposeTile(g,materials)
})
