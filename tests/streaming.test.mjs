import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {partitionWorld,desiredLod,distanceToBounds} from '../src/tiles.ts'
import {ChunkManager} from '../src/streaming.ts'
import {buildTile,disposeTile,buildBase,buildWorld} from '../src/geometry.ts'
import {SpatialIndex,renderableTree} from '../src/world.ts'

const w=JSON.parse(readFileSync(new URL('../public/world/downtown.json',import.meta.url),'utf8'))
const {manifest,payloads}=partitionWorld(w)
const index=new SpatialIndex(w.buildings)
const turn=()=>new Promise(resolve=>setImmediate(resolve))
const mats=()=>{const m=new T.MeshStandardMaterial();return Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage'].map(k=>[k,m]))}
const triangleCount=group=>{let total=0;group.traverse(o=>{if(o.isMesh){const g=o.geometry;total+=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)}});return total}

test('deterministic tile partition preserves each whole footprint and every accepted LiDAR tree',()=>{
 assert.equal(manifest.size,192)
 assert.equal(manifest.tiles.length,48)
 assert.equal(manifest.stats.buildings,1008)
 assert.equal(manifest.stats.candidates,2367)
 assert.equal(manifest.stats.trees,1654)
 assert.deepEqual(manifest.overview.terrain,w.terrain)
 assert.deepEqual(manifest.overview.roads,w.roads)
 assert.deepEqual(manifest.overview.buildings.map(b=>b.points),w.buildings.map(b=>b.points))
 assert.equal(new Set(manifest.tiles.map(d=>d.id)).size,manifest.tiles.length)
 const seenBuildings=[],seenTrees=[]
 for(const d of manifest.tiles){const t=payloads.get(d.id);assert.equal(t.buildings.length,d.buildings);assert.equal(t.trees.length,d.trees)
  for(const b of t.buildings){seenBuildings.push(b);for(const p of b.points)assert.equal(distanceToBounds(d.bounds,...p),0)}
  for(const p of t.trees){seenTrees.push(p);assert.equal(distanceToBounds(d.bounds,p[0],p[1]),0)}
 }
 const sorted=arr=>arr.map(v=>JSON.stringify(v)).sort()
 assert.deepEqual(sorted(seenBuildings),sorted(w.buildings))
 assert.deepEqual(sorted(seenTrees),sorted(w.trees.filter(t=>renderableTree(t,index,w.roads))))
 assert.deepEqual(partitionWorld(w).manifest,manifest)
})

test('LOD thresholds use extent, altitude, and hysteresis',()=>{
 const d={id:'t0-0',bounds:[0,0,192,192],trees:0,buildings:0}
 assert.equal(desiredLod(d,10,10,0,'walk',null),'near')
 assert.equal(desiredLod(d,342,10,0,'walk',null),'near')
 assert.equal(desiredLod(d,370,10,0,'walk',null),'mid')
 assert.equal(desiredLod(d,370,10,0,'walk','near'),'near')
 assert.equal(desiredLod(d,410,10,0,'walk','near'),'mid')
 assert.equal(desiredLod(d,10,10,260,'aerial','near'),'mid')
 assert.equal(desiredLod(d,10,10,750,'aerial','mid'),'far')
 assert.equal(desiredLod(d,1050,10,0,'walk',null),null)
 assert.equal(desiredLod(d,1050,10,0,'walk','far'),'far')
 assert.equal(desiredLod(d,1200,10,0,'walk','far'),null)
})

test('scheduler limits concurrent requests, swaps LOD atomically, and releases out-of-range resources',async()=>{
 const d=[{id:'t0-0',bounds:[0,0,20,20],trees:0,buildings:0},{id:'t1-0',bounds:[650,0,670,20],trees:0,buildings:0}],req=[],events=[]
 let active=0,max=0
 const cm=new ChunkManager(d,{
  fetch:(desc,signal)=>{active++;max=Math.max(max,active);return new Promise((resolve,reject)=>{const done=()=>{active--;resolve({id:desc.id,version:1,trees:[],buildings:[]})};req.push({desc,signal,done});signal.addEventListener('abort',()=>{active--;reject(Error('aborted'))},{once:true})})},
  build:(p,lod)=>({id:p.id,lod}),
  attach:m=>events.push('attach:'+m.id+':'+m.lod),
  dispose:m=>events.push('dispose:'+m.id+':'+m.lod)
 },1,1)
 cm.update(0,0,0,'walk');assert.equal(req.length,1);assert.equal(req[0].desc.id,'t0-0')
 req[0].done();await turn();cm.update(0,0,0,'walk');assert.equal(req.length,2);assert.equal(cm.stats().near,1)
 req[1].done();await turn();cm.update(0,0,0,'walk');assert.equal(cm.stats().far,1)
 cm.update(0,0,500,'aerial');assert.deepEqual(events.slice(-2),['attach:t0-0:far','dispose:t0-0:near'])
 cm.update(1800,0,0,'walk');assert.equal(cm.stats().loaded,0);assert.equal(cm.stats().evictions,2);assert.equal(max,1)
 cm.dispose()
})
test('evicting an inflight tile aborts it and ignores the late response',async()=>{
 const d={id:'t0-0',bounds:[0,0,20,20],trees:0,buildings:0};let resolve,signal,builds=0
 const cm=new ChunkManager([d],{fetch:(_,s)=>{signal=s;return new Promise(r=>resolve=r)},build:()=>++builds,attach:()=>{},dispose:()=>{}})
 cm.update(0,0,0,'walk');cm.update(2000,0,0,'walk');assert.ok(signal.aborted)
 resolve({id:d.id,version:1,trees:[],buildings:[]});await turn();cm.update(2000,0,0,'walk');assert.equal(builds,0);assert.equal(cm.stats().loaded,0);cm.dispose()
})
test('failed tile requests retry without creating ghost meshes',async()=>{
 const d={id:'t0-0',bounds:[0,0,20,20],trees:0,buildings:0};let calls=0,builds=0
 const cm=new ChunkManager([d],{fetch:async()=>{if(++calls===1)throw Error('temporary network failure');return {id:d.id,version:1,trees:[],buildings:[]}},build:()=>++builds,attach:()=>{},dispose:()=>{}})
 cm.update(0,0,0,'walk');await turn();assert.equal(cm.stats().errors,1)
 cm.update(0,0,0,'walk');assert.equal(calls,1)
 cm.update(0,0,0,'walk',performance.now()+20000);await turn();cm.update(0,0,0,'walk',performance.now()+20000);assert.equal(cm.stats().errors,0);assert.equal(cm.stats().nearReady,1);assert.equal(builds,1);cm.dispose()
})

test('geometry LOD preserves map data, reduces triangle work, and disposes only owned resources',()=>{
 const m=mats(),tile=[...payloads.values()].sort((a,b)=>b.trees.length+b.buildings.length-a.trees.length-a.buildings.length)[0]
 const high=buildTile(manifest.overview,tile,m,index,'near'),medium=buildTile(manifest.overview,tile,m,index,'mid'),low=buildTile(manifest.overview,tile,m,index,'far')
 const counts=[high,medium,low].map(triangleCount)
 assert.ok(counts[0]>counts[1]&&counts[1]>counts[2],counts)
 assert.ok(counts[2]<counts[0]*.35,counts)
 let disposed=0,sharedDisposed=0
 high.traverse(o=>{if(o.isMesh)o.geometry.addEventListener('dispose',()=>disposed++)})
 m.grass.addEventListener('dispose',()=>sharedDisposed++)
 disposeTile(high,m);assert.ok(disposed>0);assert.equal(sharedDisposed,0);assert.equal(high.children.length,0)
 disposeTile(medium,m);disposeTile(low,m)
 console.log('Representative sector triangles near / mid / far:',counts)
})

test('all sector tiers at a typical street and high aerial viewpoint reduce aggregate geometry vs all-near',()=>{
 const m=mats(),full=buildWorld(w,new T.Scene(),m).layer,baseline=triangleCount(full),staticBase=buildBase(manifest.overview,m,index),staticTriangles=triangleCount(staticBase)
 const evaluate=(x,z,alt,mode)=>{
  let total=staticTriangles;const counts={near:0,mid:0,far:0}
  for(const d of manifest.tiles){const lod=desiredLod(d,x,z,alt,mode,null);if(!lod)continue;counts[lod]++;const group=buildTile(manifest.overview,payloads.get(d.id),m,index,lod);total+=triangleCount(group);disposeTile(group,m)}
  return {total,counts}
 }
 const street=evaluate(...w.spawn,0,'walk'),aerial=evaluate(...w.spawn,750,'aerial')
 assert.ok(street.total<baseline*.7,[baseline,street]);assert.ok(aerial.total<baseline*.45,[baseline,aerial])
 console.log('Generated triangle budget (not measured FPS):',{baseline,street,aerial})
 disposeTile(full,m);disposeTile(staticBase,m)
})
