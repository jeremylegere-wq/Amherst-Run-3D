import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground,SpatialIndex,RoadIndex,center,distSegment,inPolygon} from '../src/world.ts'
import {RESIDENTIAL_CORRIDORS,featurePolygon,featureSamples,isDrive,plotFor,plotsInCell,plotSurfaceIndex,drivewayMouth,planResidentialBlocks,yardPlacementIndex} from '../src/residential-blocks.ts'
import {buildResidentialYards,yardHeight} from '../src/yard-render.ts'
import {groundClearance,planGrass} from '../src/ground-detail.ts'
import {overlaps} from '../src/collision.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview
const raw=read('terrain-height.bin');w.terrain.heights=new Int16Array(w.terrain.nx*w.terrain.nz)
for(let i=0;i<w.terrain.heights.length;i++)w.terrain.heights[i]=raw.readInt16LE(i*2)
w.terrain.woodland=read('woodland.bin')
const roads=new RoadIndex(w.roads),index=new SpatialIndex(w.buildings),surfaces=new SpatialIndex([...w.water,...w.parks,...w.parking]),plots=w.residentialPlots,cache=new Map()
const desc=p=>manifest.tiles.find(d=>p[0]>=d.cellBounds[0]&&p[0]<d.cellBounds[2]&&p[1]>=d.cellBounds[1]&&p[1]<d.cellBounds[3])
const tile=d=>{if(!cache.has(d.id))cache.set(d.id,JSON.parse(read(d.id+'.json')));return cache.get(d.id)}
const treesNear=(x,z,r)=>manifest.tiles.filter(d=>d.cellBounds[0]<x+r&&d.cellBounds[2]>x-r&&d.cellBounds[1]<z+r&&d.cellBounds[3]>z-r).some(d=>tile(d).trees.some(t=>Math.hypot(x-t[0],z-t[1])<r+t[2]*.03))
test('three mapped residential corridors contain diverse source-keyed plans, with clear visits',()=>{
 assert.ok(plots.length>=38);assert.equal(w.blockVisits.length,3)
 for(const c of RESIDENTIAL_CORRIDORS){
  const local=plots.filter(p=>p.street===c.street),kinds=new Set(local.flatMap(p=>p.features.map(f=>f.kind)))
  assert.ok(local.length>=8&&kinds.has('walk')&&kinds.has('bed')&&kinds.has('picket')&&kinds.has('hedge')&&kinds.has('lawn')&&[...kinds].some(isDrive))
  const view=w.blockVisits.find(v=>v.id===c.id);assert.ok(view&&!index.blocked(...view.point,.8)&&roads.clearance(...view.point,15)>=.55)
 }
 for(const p of plots){const b=w.buildings.find(b=>Math.hypot(center(b.points)[0]-p.anchor[0],center(b.points)[1]-p.anchor[1])<.015);assert.ok(b&&plotFor(w,b)===p&&roads.nearest(...p.anchor,65)===p.street)}
 const counts=plots.flatMap(p=>p.features).reduce((a,f)=>(a[f.kind]=(a[f.kind]||0)+1,a),{});console.log('Residential plot count:',plots.length,counts)
})
test('yard footprints stay clear of mapped buildings, trees, surfaces, roads and each other',()=>{
 const previous=[]
 for(const p of plots){const cell=desc(p.anchor).cellBounds
  for(const f of p.features){const live=featureSamples(f)
   for(const q of live){
    assert.ok(q[0]>cell[0]+.64&&q[0]<cell[2]-.64&&q[1]>cell[1]+.64&&q[1]<cell[3]-.64)
    assert.ok(!index.blocked(...q,.20)&&!surfaces.blocked(...q,.2)&&!treesNear(...q,.57))
    assert.ok(roads.clearance(...q,32)>=(isDrive(f.kind)?.089:f.kind==='walk'?1.019:1.89))
    assert.ok(!previous.some(a=>distSegment(...q,a.a,a.b)<a.width/2+.20))
   }
   if(isDrive(f.kind)){assert.ok(drivewayMouth(w,...f.b,p.street));assert.equal(roads.project(...f.b,25).road.name,p.street)}
   previous.push(f)
  }
 }
})
test('plot planner is deterministic for pinned source data and retains the same terrain ownership',()=>{
 const source=JSON.parse(readFileSync(new URL('../.cache/town/town.json',import.meta.url)))
 const p=planResidentialBlocks({...source,districtField:w.districtField,signatureVisits:w.signatureVisits,districtStops:w.districtStops},index,roads,treesNear,q=>desc(q).cellBounds)
 assert.deepEqual(p.plots,plots);assert.deepEqual(p.visits,w.blockVisits)
})
test('yard meshes reduce at distance and keep solid obstacles separate from walkable surfaces',()=>{
 const material=new T.MeshStandardMaterial(),materials=Object.fromEntries(['sidewalk','grass','asphalt','concrete','gravel','streetWear','yardMulch'].map(k=>[k,material]))
 const sectors=[...new Set(plots.map(p=>desc(p.anchor)))]
 const stats=[]
 for(const d of sectors){
  const metrics=[]
  for(const lod of ['near','mid','far']){
   const group=buildResidentialYards(w,tile(d),lod,materials,roads,true),owned=plotsInCell(w,d.cellBounds),f=owned.flatMap(p=>p.features),solids=f.filter(q=>['bed','hedge','picket'].includes(q.kind))
   assert.equal(group.userData.obstacles.length,lod==='far'?0:solids.length)
   assert.equal(group.userData.exclusions.length,lod==='far'?0:f.length)
   if(lod!=='far')for(const q of f.filter(q=>q.kind==='walk'||isDrive(q.kind))){const p=center(featurePolygon(q));assert.ok(!group.userData.obstacles.some(o=>overlaps(o,...p,.15)))}
   let triangles=0,calls=0
   group.traverse(o=>{if(o instanceof T.Mesh){const a=o.geometry.attributes.position;assert.ok(a.array.every(Number.isFinite));triangles+=(o.geometry.index?.count??a.count)/3*(o instanceof T.InstancedMesh?o.count:1);calls++;o.geometry.dispose();if(o.material!==material)o.material.dispose();if(o instanceof T.InstancedMesh)o.dispose()}})
   assert.ok(calls<=9&&triangles<18000);metrics.push([triangles,calls])
  }
  assert.ok(metrics[0][0]>metrics[1][0]&&metrics[2][0]===0);stats.push([d.id,metrics])
 }
 console.log('Mobile yard-only near/mid/far triangles and calls:',JSON.stringify(stats));material.dispose()
})
test('camera-local grass excludes landscaped surfaces, and driveway aprons have bounded elevations',()=>{
 const p=plots.find(p=>p.features.some(f=>isDrive(f.kind))),f=p.features.find(f=>isDrive(f.kind)),clear=groundClearance(w),q=center(featurePolygon(f))
 assert.ok(plotSurfaceIndex(w).blocked(...q)&&yardPlacementIndex(w).blocked(...q))
 assert.ok(planGrass(w,q,'high',clear).every(t=>!inPolygon(t.x,t.z,featurePolygon(f))))
 assert.ok(yardHeight(f,.2)>.25&&yardHeight(f,1.2)>.28&&yardHeight(f,4)<.12)
})
