import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {SIGNATURE_RESIDENCES,signatureFor,signatureRoof,signatureDormers,signatureTurret,signatureHouse,signatureOpenings,signaturePorch,frontFrame,roofHeightAt} from '../src/signature-residences.ts'
import {districtAt} from '../src/districts.ts'
import {houseDesign,houseOpenings} from '../src/house-design.ts'
import {townscapePlan} from '../src/townscape.ts'
import {SpatialIndex,RoadIndex,center,distSegment,inPolygon} from '../src/world.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview,source=JSON.parse(readFileSync(new URL('../.cache/town/town.json',import.meta.url)))
const raw=read('terrain-height.bin');w.terrain.heights=new Int16Array(w.terrain.nx*w.terrain.nz)
for(let i=0;i<w.terrain.heights.length;i++)w.terrain.heights[i]=raw.readInt16LE(i*2)
w.terrain.woodland=read('woodland.bin')
const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads),matches=source.buildings.filter(b=>signatureFor(b))
const valid=(v,b,r)=>{assert.ok(v.every(Number.isFinite)&&v[1]>=-1e-7&&v[1]<=r+1e-7);assert.ok(inPolygon(v[0],v[2],b.points)||Math.min(...b.points.map((q,i)=>distSegment(v[0],v[2],q,b.points[(i+1)%b.points.length])))<1e-5)}
test('four source-keyed signature models, unique profiles and authored roof envelopes',()=>{
 assert.equal(matches.length,4);assert.equal(new Set(matches.map(b=>signatureFor(b).style)).size,4)
 for(const b of matches){
  const s=signatureFor(b),k=districtAt(w.districtField,...center(b.points)),p=townscapePlan(b,k),r=signatureRoof(b,s,p.rise),d=signatureDormers(b,s,r),t=signatureTurret(b,s,p.rise)
  assert.ok(r.roof.length>=4);assert.equal(Math.max(...r.roof.flat().map(v=>v[1])),p.rise)
  for(const v of [...r.roof,...r.gable].flat())valid(v,b,p.rise)
  assert.ok(roofHeightAt(r.roof,...center(b.points))>=p.rise-.01)
  assert.equal(d.length,s.dormers.length)
  for(const o of d)for(const v of [...o.front,...o.back,o.ridge,o.backRidge,...o.window])valid(v,b,p.rise)
  assert.equal(!!t,s.style==='queen-anne')
  if(t)for(const v of [...t.base,...t.eave,t.tip,...t.windows.flat()])valid(v,b,p.rise)
  const house=signatureHouse(houseDesign(b,p.architecture,p.wallHeight,k),s),f=frontFrame(b,s.front),open=signatureOpenings(s,houseOpenings(house,{...p.architecture,storeys:2},f.len,p.wallHeight,true,s.front),p.wallHeight),porch=signaturePorch(s,house,f.len,p.wallHeight,open)
  assert.ok(porch?.covered&&porch.w>=2.6&&porch.depth<=1.85&&porch.u-porch.w/2>=0&&porch.u+porch.w/2<=f.len)
  assert.equal(roads.nearest(...center(b.points),80),s.street)
 }
})
test('four source-anchored travel destinations keep clear ground positions and real facade targets',()=>{
 assert.equal(w.signatureVisits.length,4)
 for(const s of w.signatureVisits){const b=matches.find(b=>signatureFor(b).id===s.id);assert.ok(b&&!index.blocked(...s.point,.8)&&roads.clearance(...s.point,28)>=.65);const j=signatureFor(b).front;assert.ok(distSegment(...s.focus,b.points[j],b.points[(j+1)%4])<1e-6)}
})
test('all four signature meshes render on real tile data in near, mid and far; bounded extra mesh work',()=>{
 const mat=new T.MeshStandardMaterial(),ms=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','houseWindow','shopWindow','shopSign','grass','glass','frame','door','metal','lamp','litGlass','foliage','bark','leafCards','treeContact','canopyLeaves','needleLeaves','mobileBroadTree','mobileNeedleTree','mobileCanopy','mobileSpruce','cedarShingle','streetWear'].map(k=>[k,mat]))
 for(const b of matches){
  const s=signatureFor(b),[x,z]=center(b.points),desc=manifest.tiles.find(d=>x>=d.cellBounds[0]&&x<d.cellBounds[2]&&z>=d.cellBounds[1]&&z<d.cellBounds[3]),actual=JSON.parse(read(desc.id+'.json')),tile={...actual,buildings:[b]},metrics=[]
  for(const lod of ['near','mid','far']){
   const g=buildTile(w,tile,ms,index,lod,true),record=g.userData.signatureResidences.find(r=>r.id===s.id)
   assert.ok(record);assert.equal(record.dormers,lod==='far'?0:s.dormers.length);assert.equal(record.turret,s.style==='queen-anne')
   if(lod==='near'||lod==='mid')assert.ok(record.porch,s.id+' covered porch clearance failed')
   let triangles=0,calls=0;g.traverse(o=>{if(o instanceof T.Mesh){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));const n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;triangles+=n*(o instanceof T.InstancedMesh?o.count:1);calls++}})
   metrics.push({lod,triangles:Math.round(triangles),calls,...record})
   disposeTile(g,ms)
  }
  assert.ok(metrics[2].triangles<metrics[0].triangles);assert.ok(metrics[2].calls<metrics[0].calls)
  console.log(s.id,metrics)
 }
 mat.dispose()
})
