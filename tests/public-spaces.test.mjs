import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground,SpatialIndex,RoadIndex,inPolygon} from '../src/world.ts'
import {safeParkPoint,parkSegmentClear,parkRoute,buildPublicSpaces,landscapedParks} from '../src/public-spaces.ts'
import {planRoadMarks,buildRoadMarks} from '../src/road-marks.ts'
import {planVerge,buildVerge} from '../src/verge-landscape.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root))
const manifest=JSON.parse(read('manifest.json')),w=manifest.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const all=manifest.tiles.map(d=>JSON.parse(read(d.id+'.json'))),index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads)
const parkTiles=all.filter(t=>t.parkPaths.length||t.parkNodes.length),markTiles=all.filter(t=>t.marks.length)
test('all 97 source markers survive once with original crossing styles',()=>{
 const markers=markTiles.flatMap(t=>t.marks),key=m=>JSON.stringify(m)
 assert.equal(markers.length,97);assert.deepEqual(markers.map(key).sort(),w.marks.map(key).sort())
 assert.equal(markers.filter(m=>m.kind==='crossing'&&m.style==='marked').length,8)
 assert.equal(markers.filter(m=>m.kind==='stop').length,16);assert.equal(markers.filter(m=>m.kind==='signal').length,4);assert.equal(markers.filter(m=>m.kind==='rail_crossing').length,12)
})
test('all five mapped parks receive independently valid paths and travel destinations',()=>{
 assert.deepEqual(w.parkVisits.map(p=>p.name).sort(),[...landscapedParks].sort())
 for(const name of landscapedParks){
  const p=w.parks.find(p=>p.name===name),paths=parkTiles.flatMap(t=>t.parkPaths).filter(a=>a.park===name),nodes=parkTiles.flatMap(t=>t.parkNodes).filter(a=>a.park===name)
  const trees=all.flatMap(t=>t.trees).filter(t=>inPolygon(t[0],t[1],p.points))
  const valid=(point,r)=>safeParkPoint(w,p,trees,index,roads,point,r)
  assert.ok(paths.length>1);assert.ok(nodes.some(p=>p.kind==='plaza'));assert.ok(nodes.some(p=>p.kind==='bench'))
  for(const a of paths)assert.ok(parkSegmentClear(a.a,a.b,valid,a.width/2),name)
  for(const n of nodes)assert.ok(valid([n.x,n.z],n.radius),name+' '+n.kind)
  const visit=w.parkVisits.find(v=>v.name===name);assert.ok(valid(visit.point,.35));assert.ok(visit.point.every(Number.isFinite))
 }
 const paths=parkTiles.flatMap(t=>t.parkPaths).map(p=>JSON.stringify(p));assert.equal(new Set(paths).size,paths.length)
})
test('bounded park route detours around an obstruction and rejects disconnected ground',()=>{
 const shape=[[0,0],[24,0],[24,24],[0,24]],valid=(p,r)=>p[0]>=r&&p[0]<=24-r&&p[1]>=r&&p[1]<=24-r&&!(p[0]>10-r&&p[0]<14+r&&p[1]<15+r)
 const a=[3,5],b=[21,5],route=parkRoute(a,b,shape,valid,1)
 assert.ok(route?.length>2);assert.deepEqual(route,parkRoute(a,b,shape,valid,1))
 for(let i=1;i<route.length;i++)assert.ok(parkSegmentClear(route[i-1],route[i],valid,1))
 assert.equal(parkRoute(a,b,shape,(p,r)=>valid(p,r)&&!(p[0]>10-r&&p[0]<14+r),1),null)
})
test('only explicit marked crossings get paint; signals and stop signs respect roadside clearance',()=>{
 const cross=[],controls=[]
 for(const tile of markTiles){const p=planRoadMarks(w,tile,index,roads);cross.push(...p.crosswalks);controls.push(...p.controls)}
 assert.ok(cross.length>=4&&cross.length<=8);assert.ok(controls.length>=16&&controls.length<=20)
 for(const c of cross){assert.equal(c.source.style,'marked');assert.equal(c.source.kind,'crossing');assert.ok(c.width>2.5);assert.ok(roads.clearance(...c.point)<0)}
 for(const c of controls){assert.ok(['signal','stop'].includes(c.source.kind));assert.ok(roads.clearance(...c.point)>1.8);assert.ok(!index.blocked(...c.point,.5))}
})
test('near and mid public-space meshes are finite and far LOD excludes detail',()=>{
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide}),materials={concrete:mat,gravel:mat}
 const tile=parkTiles.find(t=>t.parkNodes.some(p=>p.park==='Victoria Square'))
 for(const lod of ['near','mid','far']){
  const g=buildPublicSpaces(w,tile,lod,materials);assert.equal(g.children.length===0,lod==='far')
  g.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))})
  if(lod!=='far')assert.ok(g.userData.obstacles.length>0)
 }
 const m=markTiles.find(t=>planRoadMarks(w,t,index,roads).crosswalks.length)
 assert.ok(buildRoadMarks(w,m,'near',index,roads).getObjectByName('mapped-marked-crosswalks'))
 assert.equal(buildRoadMarks(w,m,'far',index,roads).children.length,0)
})
test('verge dressing is deterministic, bounded and avoids mapped surfaces',()=>{
 const tile=parkTiles[0],a=planVerge(w,tile,index,roads),b=planVerge(w,tile,index,roads);assert.deepEqual(a,b);assert.ok(a.length>0&&a.length<=135)
 for(const p of a){assert.ok(roads.clearance(p.x,p.z)>2.4);assert.ok(!index.blocked(p.x,p.z,p.radius));assert.ok(![...tile.water,...tile.parking,...tile.parks].some(q=>inPolygon(p.x,p.z,q.points)));assert.ok(Number.isFinite(ground(t,p.x,p.z)))}
 assert.ok(buildVerge(w,tile,'near',index,roads).children.length>0)
 assert.equal(buildVerge(w,tile,'far',index,roads).children.length,0)
})
