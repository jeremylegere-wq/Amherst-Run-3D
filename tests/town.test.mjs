import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground,SpatialIndex,RoadIndex,renderableTree} from '../src/world.ts'
import {partitionTown,distanceToBounds,desiredLod} from '../src/tiles.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
import {regionalLandmarks} from '../src/regional-landmarks.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root))
const m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2)
t.woodland=read('woodland.bin')
const tile=d=>JSON.parse(read(d.id+'.json'))
test('full pinned survey spans contiguous cells with exact sample dimensions',()=>{
 assert.equal(m.version,2);assert.equal(m.tiles.length,1620);assert.equal(m.size,400)
 assert.equal(t.nx,1415);assert.equal(t.nz,1123);assert.equal(raw.length,2*t.nx*t.nz);assert.equal(t.woodland.length,t.nx*t.nz)
 assert.ok(t.woodland.some(v=>v===1));assert.ok(t.woodland.some(v=>v===0))
 assert.equal(w.buildings.length,6591);assert.equal(w.landmarks.filter(l=>l.kind==='turbine').length,17);assert.ok(w.landmarks.some(l=>l.kind==='lighthouse'))
 assert.equal(w.bounds[2]-w.bounds[0],17675);assert.equal(w.bounds[3]-w.bounds[1],14025)
 const area=m.tiles.reduce((s,d)=>s+(d.cellBounds[2]-d.cellBounds[0])*(d.cellBounds[3]-d.cellBounds[1]),0)
 assert.ok(Math.abs(area-17675*14025)<1e-3)
})
test('every source building and accepted tree is assigned once; streamed roads retain total geometry length',()=>{
 const length=ps=>ps.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-ps[i][0],p[1]-ps[i][1]),0)
 let roads=0,buildings=0,trees=0,rails=0;const unique=new Set()
 for(const d of m.tiles){const a=tile(d);assert.equal(a.version,2);assert.deepEqual(a.cellBounds,d.cellBounds);assert.equal(a.trees.length,d.trees);assert.equal(a.buildings.length,d.buildings)
  buildings+=a.buildings.length;trees+=a.trees.length;roads+=a.roads.reduce((s,r)=>s+length(r.points),0);rails+=a.rails.reduce((s,r)=>s+length(r),0)
  for(const b of a.buildings)for(const p of b.points)assert.equal(distanceToBounds(d.bounds,...p),0)
  for(const tr of a.trees){const key=tr.slice(0,2).join(',');assert.ok(!unique.has(key));unique.add(key);assert.equal(distanceToBounds(d.bounds,tr[0],tr[1]),0)}
 }
 assert.equal(buildings,m.stats.buildings);assert.equal(trees,m.stats.trees)
 assert.ok(Math.abs(roads-w.roads.reduce((s,r)=>s+length(r.points),0))<1e-5)
 assert.ok(Math.abs(rails-w.rails.reduce((s,r)=>s+length(r),0))<1e-5)
})
test('regional mesh edges share identical elevation and normals; source-elevation samples remain exact',()=>{
 const mat=new T.MeshStandardMaterial(),materials=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage'].map(k=>[k,mat]))
 const a=m.tiles.find(d=>d.id==='t13-18'),b=m.tiles.find(d=>d.id==='t14-18'),index=new SpatialIndex(w.buildings)
 const groups=[a,b].map(d=>buildTile(w,{...tile(d),buildings:[],trees:[],roads:[],rails:[],parks:[],parking:[],water:[]},materials,index,'far'))
 const edges=groups.map((g,j)=>{const geo=g.getObjectByName('terrain').geometry,p=geo.attributes.position,n=geo.attributes.normal,x=a.cellBounds[2],arr=[];for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)-x)<.002)arr.push([p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)]);return arr})
 assert.equal(edges[0].length,33);assert.deepEqual(edges[0],edges[1])
 for(const [x,z] of [[t.x,t.z],[t.x+25,t.z+50],[t.x+100*t.step,t.z+200*t.step]]){const i=Math.round((x-t.x)/t.step),j=Math.round((z-t.z)/t.step);assert.equal(ground(t,x,z),t.heights[j*t.nx+i]*t.unit)}
 groups.forEach(g=>disposeTile(g,materials))
})
test('spatial road clearance matches brute force and regional travel selects bounded working sets',()=>{
 const roads=new RoadIndex(w.roads),idx=new SpatialIndex(w.buildings)
 const downtown=m.tiles.find(d=>d.id==='t13-18');for(const p of tile(downtown).trees.slice(0,40))assert.equal(!idx.blocked(p[0],p[1],1.1)&&!roads.blocked(p[0],p[1]),renderableTree(p,idx,w.roads))
 const places=[[0,0],...w.landmarks.filter(l=>l.kind==='lighthouse'||l.kind==='turbine').map(l=>[l.x,l.z])]
 for(const [x,z] of places){for(const mode of ['walk','aerial']){const selected=m.tiles.filter(d=>desiredLod(d,x,z,mode==='walk'?0:260,mode,null));assert.ok(selected.length>0&&selected.length<200);assert.ok(selected.some(d=>distanceToBounds(d.cellBounds,x,z)===0))}}
 const landmarks=regionalLandmarks(w);landmarks.update(12);assert.equal(landmarks.group.children.length,w.landmarks.length)
})
