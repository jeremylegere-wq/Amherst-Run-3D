import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {planTree,CROWN_ENVELOPE} from '../src/vegetation.ts'
import {planForestFloor,buildForestFloor,understoryGeometry,FOREST_FLOOR_LIMIT} from '../src/forest-floor.ts'
import {shadowFrame} from '../src/shadow-frame.ts'
import {sampleAtmosphere,climates} from '../src/atmosphere.ts'
import {ground,SpatialIndex,RoadIndex,inPolygon} from '../src/world.ts'
import {woodlandAt} from '../src/landscape.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads)
const all=manifest.tiles.filter(d=>d.trees>50&&d.bounds[0]>-4500&&d.bounds[2]<4500&&d.bounds[1]>-4500&&d.bounds[3]<4500).slice(0,180).map(d=>JSON.parse(read(d.id+'.json')))
test('source trees get four deterministic forms and height-bounded visual details, stable between LODs',()=>{
 const forms=new Set();let count=0
 for(const tile of all.slice(0,24))for(const tree of tile.trees.slice(0,150)){
  const h=tree[2],wood=!!woodlandAt(t,tree[0],tree[1]),near=planTree(tree,wood,'near'),mid=planTree(tree,wood,'mid'),far=planTree(tree,wood,'far');forms.add(near.form);count++
  assert.deepEqual(planTree(tree,wood,'near'),near);assert.equal(near.form,mid.form);assert.equal(near.form,far.form);assert.equal(near.radius,far.radius);assert.equal(near.trunkRadius,mid.trunkRadius);assert.deepEqual(near.wood[0].a,[0,0,0])
  assert.ok(near.crowns.length<=7&&near.cards.length<=3&&near.wood.length<=9);assert.ok(mid.crowns.length<=3&&mid.cards.length===0&&mid.wood.length===1);assert.equal(far.crowns.length,1);assert.equal(far.wood.length,0);assert.equal(far.cards.length,0)
  for(const p of [near,mid,far]){for(const c of p.crowns){assert.ok(c.p.concat(c.s,c.color).every(Number.isFinite));assert.ok(c.p[1]+c.s[1]*CROWN_ENVELOPE<=h+1e-7);assert.ok(c.p[1]-c.s[1]*CROWN_ENVELOPE>=-1e-7);assert.ok(Math.hypot(c.p[0],c.p[2])+Math.max(c.s[0],c.s[2])*CROWN_ENVELOPE<=h*.4+1e-7)}
   for(const v of p.cards){assert.ok(v.p[1]+v.s[1]<=h+1e-7);assert.ok(v.p[1]-v.s[1]>=0);assert.ok(Math.hypot(v.p[0],v.p[2])+v.s[0]<=h*.4+1e-7)}
   for(const v of p.wood){assert.ok(v.a.concat(v.b).every(Number.isFinite));assert.ok(v.b[1]<=h)}
  }
 }
 assert.equal(forms.size,4);assert.ok(count>200);console.log('Tree plans tested:',count,Array.from(forms))
})
test('woodland edge understory is bounded, deterministic and clear of mapped travel surfaces and trunks',()=>{
 let count=0,woodland=0,open=0;const types=new Set()
 for(const tile of all){const a=planForestFloor(w,tile,index,roads);assert.deepEqual(a,planForestFloor(w,tile,index,roads));assert.ok(a.length<=FOREST_FLOOR_LIMIT)
  for(const p of a){count++;types.add(p.kind);p.woodland?woodland++:open++;assert.ok(roads.clearance(p.x,p.z,35)>=2.7+p.radius);assert.ok(!index.blocked(p.x,p.z,p.radius));assert.ok(![...tile.parks,...tile.parking,...tile.water].some(q=>inPolygon(p.x,p.z,q.points)));assert.ok(tile.trees.every(t=>Math.hypot(t[0]-p.x,t[1]-p.z)>=p.radius+Math.max(.45,t[2]*.04)));assert.ok(Number.isFinite(ground(t,p.x,p.z)))}
 }
 assert.ok(count>25&&woodland>0&&open>0);assert.equal(types.size,2);console.log('Understory plans:',count,{woodland,open})
 for(const kind of ['fern','sedge']){const a=understoryGeometry(kind,'near'),b=understoryGeometry(kind,'mid');assert.ok(a.attributes.position.count>b.attributes.position.count);assert.ok(a.attributes.position.array.every(Number.isFinite));a.dispose();b.dispose()}
 const tile=all.find(t=>planForestFloor(w,t,index,roads).length>15),near=buildForestFloor(w,tile,'near',index,roads),far=buildForestFloor(w,tile,'far',index,roads);assert.ok(near.children.length>0);assert.equal(far.children.length,0)
 for(const o of near.children){o.geometry.dispose();o.material.dispose();o.dispose()}
})
test('shadow frustum uses light-space snapping, tighter low-quality coverage and disables high aerial shadow work',()=>{
 const dir=new T.Vector3(.3,.8,.5).normalize(),focus=new T.Vector3(24,9,-50),hi=shadowFrame(focus,dir,'high'),lo=shadowFrame(focus,dir,'economy'),air=shadowFrame(focus,dir,'high',220,true),high=shadowFrame(focus,dir,'high',750,true)
 assert.ok(hi.extent>lo.extent);assert.ok(hi.texel<lo.texel);assert.ok(air.extent>hi.extent);assert.equal(air.enabled,true);assert.equal(high.enabled,false);assert.ok(hi.normalBias>0&&hi.far>hi.position.distanceTo(hi.center));assert.ok(hi.position.clone().sub(hi.center).normalize().distanceTo(dir)<1e-8)
 const r=new T.Vector3().crossVectors(new T.Vector3(0,1,0),dir).normalize(),u=new T.Vector3().crossVectors(dir,r).normalize(),step=hi.texel*Math.max(16,Math.ceil(5/hi.texel))
 for(const axis of [r,u])assert.ok(Math.abs(hi.center.dot(axis)/step-Math.round(hi.center.dot(axis)/step))<1e-8)
 const nearlyVertical=shadowFrame(focus,new T.Vector3(0,1,0),'high');assert.ok(nearlyVertical.center.toArray().every(Number.isFinite))
})
test('new lighting keeps weather and solar timing continuous without underground daylight',()=>{
 const noon=sampleAtmosphere(12,45.826,climates.clear),rain=sampleAtmosphere(12,45.826,climates.rain),night=sampleAtmosphere(23,45.826,climates.clear),dawn=sampleAtmosphere(5.5,45.826,climates.clear)
 assert.ok(noon.intensity>rain.intensity&&noon.ambient>night.ambient);assert.equal(night.intensity,0);assert.ok(dawn.sunColor.r>dawn.sunColor.b);assert.ok(noon.hemiSky.b>noon.hemiSky.r)
})
test('regional tree wood and canopy meshes preserve finite instancing and far-detail budgets',()=>{
 const mat=new T.MeshStandardMaterial(),ms=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','grass','glass','frame','door','metal','lamp','litGlass','foliage','bark','leafCards','treeContact'].map(k=>[k,mat]))
 const tile=all.find(v=>v.buildings.length>20&&v.trees.length>80)||all[0],hi=buildTile(w,tile,ms,index,'near'),mid=buildTile(w,tile,ms,index,'mid'),far=buildTile(w,tile,ms,index,'far')
 assert.ok(hi.getObjectByName('tree-branch-wood'));assert.ok(hi.getObjectByName('tree-leaf-silhouettes'));assert.ok(!far.getObjectByName('tree-branch-wood'));assert.ok(!mid.getObjectByName('tree-leaf-silhouettes'));assert.ok(!far.getObjectByName('forest-floor'))
 assert.equal(hi.getObjectByName('tree-crowns').geometry.attributes.position.count/3,80);assert.equal(mid.getObjectByName('tree-crowns').geometry.attributes.position.count/3,20)
 for(const layer of [hi,mid,far]){layer.traverse(o=>{if(o.geometry){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))}});disposeTile(layer,ms)}
 mat.dispose()
})
