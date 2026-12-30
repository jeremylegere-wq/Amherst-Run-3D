import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {foliageShell} from '../src/fidelity-foliage.ts'
import {planGrass,grassGeometry,groundClearance,GroundDetail,GRASS_LIMIT} from '../src/ground-detail.ts'
import {ground,distSegment,SpatialIndex} from '../src/world.ts'
import {QUALITY,renderQuality,qualityPixelRatio,chooseSamples} from '../src/quality.ts'
import {shadowFrame} from '../src/shadow-frame.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const clear=groundClearance(w)
test('original layered deciduous and needle geometry is finite and bounded by crown envelope',()=>{
 for(const kind of ['broadleaf','conifer']){const a=foliageShell(kind),b=foliageShell(kind);assert.deepEqual(a.attributes.position.array,b.attributes.position.array);assert.ok(a.attributes.position.count>=100&&a.attributes.position.count<=220);for(let i=0;i<a.attributes.position.count;i++){const p=a.attributes.position;assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=1.12001)}
 assert.ok(a.attributes.uv.array.every(v=>v>=0&&v<=1));assert.ok(a.attributes.normal.array.every(Number.isFinite));a.dispose();b.dispose()}
})
test('camera-local grass is deterministic and restricted to safe terrain with a fixed hard budget',()=>{
 const p=w.districtStops.find(s=>s.kind==='woodland').point,a=planGrass(w,p,'high',clear),b=planGrass(w,p,'economy',clear)
 assert.deepEqual(a,planGrass(w,p,'high',clear));assert.ok(a.length>b.length&&a.length>400&&a.length<=GRASS_LIMIT)
 for(const v of a){assert.ok(Math.hypot(v.x-p[0],v.z-p[1])<=35.00001);assert.ok(clear.roads.clearance(v.x,v.z,12)>=1.85);assert.ok(!clear.buildings.blocked(v.x,v.z,.26)&&!clear.surfaces.blocked(v.x,v.z,.35));assert.ok(Math.abs(v.y-ground(t,v.x,v.z)-.035)<1e-7);assert.ok(v.height>=.065&&v.height<=.55);assert.ok(!clear.rails.some(l=>l.slice(1).some((q,i)=>distSegment(v.x,v.z,l[i],q)<2.65)))}
 const g=grassGeometry();assert.equal(g.attributes.position.count,81);assert.ok(g.attributes.position.array.every(Number.isFinite));g.dispose()
})
test('detail patch is reused in the same grid cell and hides in aerial or other styles',()=>{
 const detail=new GroundDetail(w),p=w.districtStops.find(s=>s.kind==='country').point
 assert.equal(detail.update(...p,1.7,'high',true,0,.3),true);assert.ok(detail.mesh.count>0)
 assert.equal(detail.update(...p,1.7,'high',true,2,.4),false);assert.equal(detail.mesh.visible,true);
 detail.update(...p,80,'high',true,2,.4);assert.equal(detail.mesh.visible,false);detail.update(...p,1.7,'high',false,2,.4);assert.equal(detail.mesh.visible,false);detail.dispose()
})
test('Ultra adds high resolution shadows and advertised-only samples without changing lower settings',()=>{
 assert.equal(renderQuality('ultra'),'ultra');assert.equal(QUALITY.ultra.shadows,4096);assert.equal(qualityPixelRatio(3,'ultra'),2);assert.equal(chooseSamples([4,2],'ultra'),4);assert.equal(chooseSamples([8,4],'ultra'),8)
 const focus=new T.Vector3(0,10,0),dir=new T.Vector3(.5,.7,.5),u=shadowFrame(focus,dir,'ultra'),h=shadowFrame(focus,dir,'high');assert.ok(u.texel<h.texel)
})
test('fidelity tree shells render only in close sectors and dispose normally',()=>{
 const mat=new T.MeshStandardMaterial(),ms=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','grass','glass','frame','door','metal','lamp','litGlass','foliage','bark','leafCards','treeContact','canopyLeaves','needleLeaves'].map(k=>[k,mat]))
 const p=w.districtStops.find(s=>s.kind==='woodland').point,tile=JSON.parse(read(m.tiles.find(d=>p[0]>=d.cellBounds[0]&&p[0]<d.cellBounds[2]&&p[1]>=d.cellBounds[1]&&p[1]<d.cellBounds[3]).id+'.json')),index=new SpatialIndex(w.buildings),near=buildTile(w,tile,ms,index,'near'),mid=buildTile(w,tile,ms,index,'mid')
 assert.ok(near.getObjectByName('fidelity-broadleaf-shells'));assert.ok(near.getObjectByName('fidelity-needle-boughs'));assert.ok(!mid.getObjectByName('fidelity-broadleaf-shells'));assert.ok(!mid.getObjectByName('fidelity-needle-boughs'));disposeTile(near,ms);disposeTile(mid,ms);mat.dispose()
})
test('mobile lawn patch uses three blades, at most 720 instances and hides at altitude',()=>{
 const detail=new GroundDetail(w,true),p=w.districtStops.find(s=>s.kind==='country').point
 assert.equal(detail.update(...p,1.7,'high',true,0,.3),true)
 assert.ok(detail.mesh.count>0&&detail.mesh.count<=720)
 assert.equal(detail.mesh.geometry.attributes.position.count,27)
 detail.update(...p,80,'high',true,0,.3);assert.equal(detail.mesh.visible,false);detail.dispose()
})
