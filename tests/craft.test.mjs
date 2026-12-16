import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import * as T from 'three'
import {footprintRoof,interiorAnchor} from '../src/landmark-roofs.ts'
import {profileFor,craftedNames,landmarkMassing} from '../src/heritage.ts'
import {facadeCraft} from '../src/streetcraft.ts'
import {architectureFor,facadeOpenings} from '../src/architecture.ts'
import {distSegment,inPolygon,SpatialIndex,streetEdge,landmarkView} from '../src/world.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview
const raw=read('terrain-height.bin');w.terrain.heights=new Int16Array(raw.length/2)
for(let i=0;i<w.terrain.heights.length;i++)w.terrain.heights[i]=raw.readInt16LE(i*2)
w.terrain.woodland=read('woodland.bin')
const index=new SpatialIndex(w.buildings),matches=new Map()
for(const d of m.tiles){if(!d.buildings)continue;const t=JSON.parse(read(d.id+'.json'));for(const b of t.buildings)if(craftedNames.includes(b.name))matches.set(b.name,{tile:t,b})}
const boundary=(p,points)=>Math.min(...points.map((a,i)=>distSegment(p[0],p[1],a,points[(i+1)%points.length])))
test('all eight authored models are tied to unique source buildings; no measurement rewritten',()=>{
 assert.equal(craftedNames.length,8);assert.equal(matches.size,8)
 for(const name of craftedNames){const {b}=matches.get(name),source=w.buildings.find(b=>b.name===name),mass=landmarkMassing(b)
  assert.deepEqual(source.points,b.points);assert.equal(source.height,b.height)
  assert.ok(mass.wallHeight>0&&mass.wallHeight<=b.height)
  if(mass.roof)assert.ok(Math.abs(mass.wallHeight+mass.roof.rise-b.height)<1e-9)
  const v=landmarkView(b,w,index);assert.ok(v&&Object.values(v).every(Number.isFinite),name);assert.ok(!index.blocked(v.x,v.z))
 }
})
test('concave footprint roof follows source polygon with finite shared heights and bounded eaves',()=>{
 const p=[[0,0],[15,0],[15,8],[8,8],[8,17],[0,17]],spec={shape:'cross',rise:3.5}
 const roof=footprintRoof(p,7,spec,9),low=footprintRoof(p,7,spec,4)
 assert.ok(roof.length>low.length&&low.length>0)
 const seen=new Map()
 for(const tri of roof)for(const [x,y,z] of tri){const q=[x,z],d=boundary(q,p);assert.ok(inPolygon(x,z,p)||d<1e-7);assert.ok(Number.isFinite(y)&&y>=7-1e-8&&y<=10.5+1e-8);if(d<1e-7)assert.ok(Math.abs(y-7)<1e-7)
  const key=x.toFixed(6)+','+z.toFixed(6);if(seen.has(key))assert.ok(Math.abs(seen.get(key)-y)<1e-6);else seen.set(key,y)
 }
 for(const t of roof){const x=t.reduce((s,v)=>s+v[0],0)/3,z=t.reduce((s,v)=>s+v[2],0)/3;assert.ok(inPolygon(x,z,p)||boundary([x,z],p)<1e-7)}
 assert.ok(roof.some(a=>a.some(v=>v[1]>8.5)))
 assert.equal(interiorAnchor({points:p},p[0],p[1],.5,2,1.2)?.length,2)
 assert.equal(interiorAnchor({points:p},p[0],p[1],.5,2,20),null)
})
test('real landmark roof triangles stay in surveyed footprint, stable across detail tiers',()=>{
 for(const {b} of matches.values()){const {wallHeight,roof}=landmarkMassing(b);if(!roof)continue
  for(const detail of [4,12]){const ts=footprintRoof(b.points,wallHeight,roof,detail);assert.ok(ts.length>0)
   for(const t of ts)for(const [x,y,z] of t){assert.ok(inPolygon(x,z,b.points)||boundary([x,z],b.points)<1e-6,b.name);assert.ok(y>=wallHeight-1e-6&&y<=b.height+1e-6)}
  }
 }
})
test('source-aware storefront and residential detail is deterministic and stays within facade and bounded projections',()=>{
 for(const type of ['commercial','house','industrial']){
  const b={name:'Test',buildingType:type,points:[[0,0],[12,0],[12,10],[0,10]],height:7,roof:'gable',storeys:2},a=architectureFor(b),openings=facadeOpenings(a,12,7,true,0),p=facadeCraft(a,12,7,true,openings)
  assert.deepEqual(p,facadeCraft(a,12,7,true,openings));if(type!=='industrial')assert.ok(p.length>5)
  for(const v of p){assert.ok(v.u-v.w/2>=-.015&&v.u+v.w/2<=12.015);assert.ok(v.y-v.h/2>=0&&v.y+v.h/2<=7.015);assert.ok(v.d+v.depth/2<=.42)}
 }
})
test('all eight isolated authored landmark meshes have finite data, bounded geometry and tier-sensitive detail',()=>{
 const mat=new T.MeshStandardMaterial(),materials=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage'].map(k=>[k,mat]))
 for(const {b,tile} of matches.values()){
  const payload={id:tile.id,version:tile.version,buildings:[b],trees:[]},counts=[]
  for(const lod of ['near','mid','far']){
   const g=buildTile(w,payload,materials,index,lod),detail=g.getObjectByName('authored-landmark-details');let n=0
   if(lod==='near')assert.ok(detail,b.name)
   g.traverse(o=>{if(!o.isMesh)return;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)})
   counts.push(n);assert.ok(n<30000&&n>0,b.name+':'+n);disposeTile(g,materials)
  }
  assert.ok(counts[0]>counts[1]&&counts[1]>counts[2],b.name+': '+counts)
 }
})
test('standalone GLB export produces eight valid standard glTF binaries with local geographic anchors',()=>{
 const dir=mkdtempSync(join(tmpdir(),'amherst-models-'))
 try{
  execFileSync(process.execPath,['scripts/export_landmarks.mjs',dir],{stdio:'pipe'})
  const manifest=JSON.parse(readFileSync(join(dir,'manifest.json')));assert.equal(manifest.models.length,8);assert.equal(manifest.sourceCommit,w.source.commit)
  for(const model of manifest.models){const bytes=readFileSync(join(dir,model.file));assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length)
   const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));assert.match(json.asset.version,/^2/);assert.ok(json.meshes.length>0&&json.accessors.length>0);assert.ok(!json.extensionsRequired?.includes('EXT_mesh_gpu_instancing'));assert.ok(model.anchor.every(Number.isFinite));assert.ok(model.triangles>0)
   for(const a of json.accessors)if(a.min&&a.max){assert.ok(a.min.every(Number.isFinite)&&a.max.every(Number.isFinite))}
   const positions=json.meshes.flatMap(m=>m.primitives.map(p=>json.accessors[p.attributes.POSITION]));assert.ok(positions.every(p=>[...p.min,...p.max].every(v=>Math.abs(v)<100)))
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
})
