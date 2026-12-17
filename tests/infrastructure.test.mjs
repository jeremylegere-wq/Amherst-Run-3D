import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {planInfrastructure,infrastructureIn,infrastructureFor,buildInfrastructure,bridgeStudy,SLEEPER_SPACING} from '../src/infrastructure.ts'
import {buildCrossings,planCrossings} from '../src/railway.ts'
import {RoadIndex,SpatialIndex,distSegment} from '../src/world.ts'
import {disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview
const t=w.terrain,raw=read('terrain-height.bin');t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2)
const road=(a,b,extra={})=>({points:[a,b],type:'side',width:6,name:'Study road',...extra})
const tileAt=(x,z)=>manifest.tiles.find(d=>x>=d.cellBounds[0]&&x<d.cellBounds[2]&&z>=d.cellBounds[1]&&z<d.cellBounds[3])
test('global chainage continues across half-open cell seams with nested LOD stations',()=>{
 const p=planInfrastructure([[[-10,0],[0,0],[20,0]]],[]),a=infrastructureIn(p,[-20,-5,0,5],'near'),b=infrastructureIn(p,[0,-5,30,5],'near')
 assert.equal(a.sleepers.length+b.sleepers.length,p.sleepers.length);assert.equal(new Set([...a.sleepers,...b.sleepers].map(s=>s.id)).size,p.sleepers.length)
 assert.ok(Math.abs(b.sleepers[0].point[0]-a.sleepers.at(-1).point[0]-SLEEPER_SPACING)<1e-8)
 const mid=infrastructureIn(p,[-20,-5,30,5],'mid');assert.ok(mid.sleepers.every(s=>s.ordinal%2===0));assert.equal(infrastructureIn(p,[-20,-5,30,5],'far').sleepers.length,0)
})
test('ties and close source duplicates are removed from the road corridor',()=>{
 const rails=[[[-20,0],[20,0]],[[-20,0],[20,0]]],roads=[road([0,-10],[0,10])],p=planInfrastructure(rails,roads)
 assert.ok(p.sleepers.length>25&&p.sleepers.length<56)
 assert.ok(p.sleepers.every(s=>Math.abs(s.point[0])>=3.33));assert.deepEqual(p.sleepers,planInfrastructure(rails,roads).sleepers)
})
test('only bridge-tagged road sections receive continuous, bounded edge spans',()=>{
 const roads=[road([-10,-5],[18,-5],{bridge:true}),road([-10,8],[18,8])],p=planInfrastructure([],roads)
 assert.ok(p.spans.length>0&&p.spans.every(s=>s.a[1]===-5&&s.b[1]===-5&&Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1])<=2.50001))
 assert.deepEqual(p.spans[0].a,roads[0].points[0]);assert.ok(Math.abs(p.spans.at(-1).b[0]-18)<1e-8)
 for(let i=1;i<p.spans.length;i++)assert.ok(Math.abs(p.spans[i-1].b[0]-p.spans[i].a[0])<1e-8)
 const a=infrastructureIn(p,[-20,-20,0,20],'far'),b=infrastructureIn(p,[0,-20,30,20],'near');assert.equal(a.spans.length+b.spans.length,p.spans.length)
})
test('snapshot has deterministic globally owned stations and bridge sections, without altering mapped data',()=>{
 const p=infrastructureFor(w);assert.strictEqual(p,infrastructureFor(w));assert.equal(p.sleepers.length,20653);assert.equal(p.spans.length,712)
 const ids=new Set(),spans=new Set();for(const tile of manifest.tiles){const f=infrastructureIn(p,tile.cellBounds,'near');for(const s of f.sleepers){assert.ok(!ids.has(s.id));ids.add(s.id)}for(const s of f.spans){assert.ok(!spans.has(s.id));spans.add(s.id)}}
 assert.equal(ids.size,p.sleepers.length);assert.equal(spans.size,p.spans.length)
 const i=new RoadIndex(w.roads);assert.ok(p.sleepers.every(s=>!i.blocked(...s.point)));assert.equal(new Set(p.spans.map(s=>s.id.split(':')[1])).size,w.roads.filter(r=>r.bridge).length)
})
test('near and mid meshes are finite batched geometry, far retains bridge edges only; release tile resources',()=>{
 const p=infrastructureFor(w),s=p.sleepers[0],b=p.spans.find(b=>b.name==='Highway 2'),a=tileAt(...s.point),v=tileAt(...b.point)
 const n=buildInfrastructure(w,a,'near'),m=buildInfrastructure(w,a,'mid'),bridge=buildInfrastructure(w,v,'near'),far=buildInfrastructure(w,v,'far')
 assert.ok(n.getObjectByName('rail-sleepers'));assert.ok(n.userData.sleepers>=m.userData.sleepers*1.8)
 assert.ok(bridge.getObjectByName('bridge-guard-posts')&&bridge.getObjectByName('bridge-guard-rails'))
 assert.ok(far.getObjectByName('bridge-edge-plinth'));assert.ok(!far.getObjectByName('bridge-guard-rails'))
 for(const group of [n,m,bridge,far]){group.traverse(o=>{if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))});disposeTile(group,{});assert.equal(group.children.length,0)}
})
test('crossing transitions join existing low rails; bridge study stays on mapped road approach',()=>{
 const c=planCrossings(w.rails,w.roads).find(c=>c.name==='Victoria St W'),tile=tileAt(c.x,c.z),g=buildCrossings(w,tile,'near')
 assert.ok(g.getObjectByName('crossing-rail-transitions'));disposeTile(g,{})
 const roads=new RoadIndex(w.roads),buildings=new SpatialIndex(w.buildings),water=new SpatialIndex(w.water),blocked=(x,z)=>buildings.blocked(x,z,.3)||(water.blocked(x,z,.3)&&!roads.blocked(x,z))
 const study=bridgeStudy(w.roads,blocked);assert.ok(study&&!blocked(...study.point)&&roads.blocked(...study.point))
 assert.ok(w.roads.filter(r=>r.bridge&&r.name===study.name).some(r=>distSegment(...study.focus,r.points[0],r.points[1])<.01))
})
test('transport triangles are clipped along the actual DEM facets on sharp grades',async()=>{
 const {terrainFacets}=await import('../src/infrastructure.ts'),{ground}=await import('../src/world.ts')
 const terrain={x:0,z:0,step:10,nx:3,nz:3,heights:[0,80,0,70,0,80,0,60,0],unit:.1},tri=[[1,1],[19,3],[4,19]],parts=terrainFacets(terrain,tri),area=([a,b,c])=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
 assert.ok(parts.length>4);assert.ok(Math.abs(parts.reduce((n,t)=>n+area(t),0)-area(tri))<1e-7)
 for(const p of parts){const x=p.reduce((s,v)=>s+v[0],0)/3,z=p.reduce((s,v)=>s+v[1],0)/3;assert.ok(Math.abs(ground(terrain,x,z)-p.reduce((s,v)=>s+ground(terrain,...v),0)/3)<1e-7)}
})
