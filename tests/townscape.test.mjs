import {PhotoCamera} from '../src/camera-rig.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {townscapePlan,interpretedRoof,roofAxes,roofTextureUV,roofStamps,townscapeOpenings,canopyPlan,facadeBlocks,eaveTrim,planTownscapeStudies} from '../src/townscape.ts'
import {districtAt} from '../src/districts.ts'
import {architectureFor,facadeOpenings,footprintArea} from '../src/architecture.ts'
import {profileFor} from '../src/heritage.ts'
import {center,distSegment,inPolygon,SpatialIndex,RoadIndex} from '../src/world.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain
const raw=read('terrain-height.bin');t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const source=JSON.parse(readFileSync(new URL('../.cache/town/town.json',import.meta.url)));source.terrain=t;source.districtField=w.districtField
const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads),f=w.districtField,plan=b=>townscapePlan(b,districtAt(f,...center(b.points))),tileAt=(x,z)=>JSON.parse(read(m.tiles.find(d=>d.cellBounds&&x>=d.cellBounds[0]&&x<d.cellBounds[2]&&z>=d.cellBounds[1]&&z<d.cellBounds[3]).id+'.json'))
const boundary=(p,poly)=>Math.min(...poly.map((a,i)=>distSegment(...p,a,poly[(i+1)%poly.length])))
const contained=(p,poly)=>inPolygon(...p,poly)||boundary(p,poly)<1e-6
test('conservative complex residential roof inference preserves the source envelope and deterministic classification',()=>{
 const inferred=source.buildings.filter(b=>!profileFor(b)&&plan(b).basis==='inferred'&&plan(b).shape==='cross')
 assert.equal(inferred.length,241)
 for(const b of inferred){const p=plan(b);assert.deepEqual(p,plan(structuredClone(b)));assert.equal(p.architecture.kind,'house');assert.equal(b.roof,'flat');assert.ok(b.points.length>=5);assert.ok(Math.abs(p.wallHeight+p.rise-b.height)<1e-9);assert.ok(p.wallHeight>2.8);assert.deepEqual(interpretedRoof(b,p,p.wallHeight,'near'),interpretedRoof(b,p,p.wallHeight,'far'))
  for(const lod of ['near','mid','far']){const ts=interpretedRoof(b,p,p.wallHeight,lod);assert.ok(ts.length&&ts.length<=350);const seen=new Map()
   for(const tri of ts){const c=[tri.reduce((s,p)=>s+p[0],0)/3,tri.reduce((s,p)=>s+p[2],0)/3];assert.ok(contained(c,b.points))
    for(const [x,y,z] of tri){assert.ok(contained([x,z],b.points));assert.ok(y>=p.wallHeight-1e-8&&y<=b.height+1e-8);if(boundary([x,z],b.points)<1e-7)assert.ok(Math.abs(y-p.wallHeight)<1e-7)
     const key=x.toFixed(5)+':'+z.toFixed(5);if(seen.has(key))assert.ok(Math.abs(y-seen.get(key))<1e-5);seen.set(key,y)}
   }
  }
 }
 const commercial=source.buildings.filter(b=>['retail','industrial','commercial','warehouse'].includes(b.buildingType))
 assert.ok(commercial.every(b=>plan(b).basis==='inherited'))
})
test('inherited pitched roof geometry and orientation are unchanged; material UVs follow the source ridge',()=>{
 for(const b of source.buildings.filter(b=>b.points.length===4&&b.roof!=='flat'&&b.roofHeight>.3&&!profileFor(b))){const p=plan(b);assert.equal(p.basis,'inherited');assert.equal(p.wallHeight,b.height);assert.equal(p.rise,b.roofHeight);assert.equal(p.shape,b.roof);const a=roofAxes(b),uv=roofTextureUV(a,...a.origin)
  assert.ok(uv.every(v=>v===0));assert.ok(Math.abs(Math.hypot(...a.u)-1)<1e-9&&Math.abs(a.u[0]*a.v[0]+a.u[1]*a.v[1])<1e-10)
  for(const q of eaveTrim(b,p)){assert.ok(q.y<0&&q.w>0&&q.h<=.18&&boundary([q.x,q.z],b.points)<1e-7)}
 }
})
test('roof coping and equipment remain inside actual footprint with bounded tier cost',()=>{
 let objects=0,metal=0
 for(const b of source.buildings.filter(b=>!profileFor(b)&&['commercial','industrial'].includes(plan(b).architecture.kind))){const p=plan(b),hi=roofStamps(b,p,'near'),mid=roofStamps(b,p,'mid'),far=roofStamps(b,p,'far')
  assert.deepEqual(hi,roofStamps(b,p,'near'));assert.ok(hi.length>=mid.length&&mid.length>=far.length);assert.ok(far.every(v=>v.kind==='coping'));assert.ok(hi.length<=b.points.length+7)
  for(const s of hi){const c=Math.cos(s.angle),a=Math.sin(s.angle);for(const u of [-1,0,1])for(const v of [-1,0,1])assert.ok(contained([s.x+c*u*s.w/2+a*v*s.d/2,s.z-a*u*s.w/2+c*v*s.d/2],b.points));assert.ok(s.y+s.h/2<=.70);if(s.kind!=='coping')objects++}
  if(p.style==='metal')metal++
 }
 assert.ok(objects>=25&&metal>0)
})
test('striped shop canopies and industrial bays are dimensionally bounded and repeatable',()=>{
 const b={points:[[0,0],[30,0],[30,18],[0,18]],height:6,roof:'flat',roofHeight:0,ridgeAcross:false,buildingType:'commercial',lidar:true,material:'siding',storeys:2},a=architectureFor(b)
 const o=facadeOpenings(a,30,6,true,0),c=canopyPlan(a,30,6,o,42);assert.ok(c.length>0);assert.deepEqual(c,canopyPlan(a,30,6,o,42))
 for(const p of c){assert.ok(p.u-p.w/2>=0&&p.u+p.w/2<=30&&p.y+.16<=3&&p.depth<=1&&p.drop<.25)}
 const ia=architectureFor({...b,buildingType:'industrial'}),base=facadeOpenings(ia,30,6,true,0),front=townscapeOpenings(ia,30,6,true,base);assert.ok(front.filter(p=>p.kind==='garage').length>=3);assert.deepEqual(townscapeOpenings(ia,30,6,false,base),base)
 const doors=front.filter(p=>p.kind==='garage');for(const [i,d] of doors.entries()){assert.ok(d.u-d.w/2>=0&&d.u+d.w/2<=30);assert.ok(d.y-d.h/2>=0&&d.y+d.h/2<=6);if(i>0)assert.ok(d.u-d.w/2>doors[i-1].u+doors[i-1].w/2)}
 for(const p of facadeBlocks(ia,30,6,true,front,'near'))assert.ok(p.u-p.w/2>=0&&p.u+p.w/2<=30&&p.y-p.h/2>=0&&p.y+p.h/2<=6)
 assert.equal(facadeBlocks(ia,30,6,true,front,'far').length,0)
})
test('three generated architecture views have clear source-building and named-road anchors',()=>{
 assert.equal(w.townscapeStudies.length,3);assert.equal(new Set(w.townscapeStudies.map(s=>s.id)).size,3)
 for(const s of w.townscapeStudies){assert.ok(!index.blocked(...s.point,.8));assert.ok(roads.clearance(...s.point,28)>.6);const b=source.buildings.find(b=>boundary(s.focus,b.points)<1e-6);assert.ok(b,s.label);if(s.id==='roof')assert.equal(plan(b).basis,'inferred');else assert.equal(plan(b).architecture.kind,s.id==='shop'?'commercial':'industrial')
  const tile=tileAt(...s.point);assert.ok(tile.trees.every(t=>Math.hypot(t[0]-s.point[0],t[1]-s.point[1])>1))
 }
 // View generation remains stable given identical source survey and accepted tree checks.
 const nearTree=(x,z,r)=>tileAt(x,z).trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<r+t[2]*.03)
 assert.deepEqual(planTownscapeStudies(source,index,roads,nearTree),w.townscapeStudies)
})
test('rendered architecture study sectors have finite batched geometry and preserve near/mid/far detail budgets',()=>{
 const mat=new T.MeshStandardMaterial(),ms=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','grass','glass','frame','door','metal','lamp','litGlass','foliage'].map(k=>[k,mat]))
 let canopies=0,glazing=0,roofRelief=0,facade=0
 for(const s of w.townscapeStudies){const building=source.buildings.find(b=>boundary(s.focus,b.points)<1e-6),p=center(building.points),tile=tileAt(...p)
  for(const lod of ['near','mid','far']){const g=buildTile(w,tile,ms,index,lod);g.traverse(o=>{if(o.geometry){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))}})
   if(lod==='near'){canopies+=Number(!!g.getObjectByName('townscape-canopies'));glazing+=Number(!!g.getObjectByName('townscape-storefront-glazing'));roofRelief+=Number(!!g.getObjectByName('townscape-roof-relief'));facade+=Number(!!g.getObjectByName('townscape-facade-relief'))}
   if(lod==='far'){assert.equal(g.getObjectByName('townscape-canopies'),undefined);assert.equal(g.getObjectByName('townscape-facade-relief'),undefined)}disposeTile(g,ms)
  }
 }
 assert.ok(canopies>0&&glazing>0&&roofRelief>0&&facade>0)
})

test('elevated roof photo view is bounded, repeatable and independent of player anchor',()=>{
 const anchor={x:5,y:12,z:7,yaw:.4,pitch:0,fov:64},camera=new PhotoCamera(anchor)
 camera.roofView();assert.deepEqual(camera.anchor,anchor);assert.deepEqual(camera.frame,{...anchor,y:24,pitch:-.48,fov:62})
 camera.roofView();assert.equal(camera.frame.y,24);assert.deepEqual(new PhotoCamera(camera.anchor).frame,anchor)
})

test('new simple residential hip roofs use exactly six triangles inside the original measured envelope',()=>{
 const houses=source.buildings.filter(b=>plan(b).basis==='inferred'&&plan(b).shape==='hip')
 console.log('New compact inferred hip roofs:',houses.length)
 assert.ok(houses.length>=100)
 for(const b of houses){const p=plan(b),tris=interpretedRoof(b,p,p.wallHeight,'near')
  assert.equal(b.points.length,4);assert.equal(b.roof,'flat');assert.equal(p.architecture.kind,'house')
  assert.equal(tris.length,6);assert.deepEqual(tris,interpretedRoof(b,p,p.wallHeight,'far'))
  assert.ok(Math.abs(p.wallHeight+p.rise-b.height)<1e-8)
  for(const tri of tris)for(const [x,y,z] of tri){assert.ok(contained([x,z],b.points));assert.ok(y>=p.wallHeight-1e-8&&y<=b.height+1e-8)}
 }
})
