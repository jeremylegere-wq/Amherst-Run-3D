import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DISTRICTS,districtAt,districtWeights,validDistrictField,blendDistrictTint,buildDistrictField} from '../src/districts.ts'
import {planFrontages,buildFrontages} from '../src/frontages.ts'
import {buildGuide,nearbyPlace,readDiscoveries} from '../src/guide.ts'
import {SpatialIndex,RoadIndex,distSegment} from '../src/world.ts'
import {disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain
const raw=read('terrain-height.bin');t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads),f=w.districtField,tileAt=(x,z)=>JSON.parse(read(m.tiles.find(d=>d.cellBounds&&x>=d.cellBounds[0]&&x<d.cellBounds[2]&&z>=d.cellBounds[1]&&z<d.cellBounds[3]).id+'.json'))
test('district field covers the survey, is compact and spans all character types',()=>{
 assert.ok(validDistrictField(f));assert.equal(f.step,100);assert.equal(f.x,w.bounds[0]);assert.equal(f.z,w.bounds[1]);assert.ok(f.x+(f.nx-1)*f.step>=w.bounds[2]);assert.ok(f.z+(f.nz-1)*f.step>=w.bounds[3])
 assert.equal(new Set(f.cells).size,DISTRICTS.length);assert.equal(f.cells.length,f.nx*f.nz);assert.equal(validDistrictField({...f,cells:'9'.repeat(f.cells.length)}),false)
 const sample=JSON.parse(readFileSync(new URL('../.cache/town/town.json',import.meta.url)));sample.terrain=t;assert.deepEqual(buildDistrictField(sample),f)
})
test('district terrain color blends continuously across cells and never changes elevation',()=>{
 for(let j=1;j<f.nz-1;j+=11)for(let i=1;i<f.nx-1;i+=9){const x=f.x+i*f.step,z=f.z+j*f.step,a=blendDistrictTint([1,1,1],f,x-.001,z),b=blendDistrictTint([1,1,1],f,x+.001,z)
 assert.ok(a.every((v,k)=>Math.abs(v-b[k])<.0001));assert.ok(Math.abs(districtWeights(f,x+.33,z+.55).reduce((s,v)=>s+v,0)-1)<1e-10)}
 assert.deepEqual(blendDistrictTint([.7,.8,.9],undefined,0,0),[.7,.8,.9])
})
test('six trail stops are safe, source-road anchored and discoverable without losing old visits',()=>{
 assert.equal(w.districtStops.length,6);assert.equal(new Set(w.districtStops.map(s=>s.kind)).size,6)
 const guide=buildGuide(w);assert.equal(guide.filter(p=>p.trail).length,6)
 for(const stop of w.districtStops){assert.equal(districtAt(f,...stop.point),stop.kind)
  for(const p of [stop.point,stop.board]){assert.ok(!index.blocked(...p,.8));assert.ok(roads.clearance(...p)>2.3);assert.ok(!new SpatialIndex([...w.water,...w.parks,...w.parking]).blocked(...p,.8));assert.ok(w.roads.some(r=>r.name===stop.road&&r.points.slice(1).some((b,i)=>distSegment(...p,r.points[i],b)<r.width/2+4)));assert.ok(tileAt(...p).trees.every(t=>Math.hypot(t[0]-p[0],t[1]-p[1])>1))}
  assert.equal(nearbyPlace(guide,stop.point).id,'district:'+stop.kind)
 }
 assert.deepEqual([...readDiscoveries(['building:Station','district:country','invalid'],guide)],['building:Station','district:country'])
})
test('frontage plans are deterministic, bounded and respect road and building buffers',()=>{
 const counts={}
 for(const stop of w.districtStops){const tile=tileAt(...stop.point),plan=planFrontages(w,tile,index,roads);assert.deepEqual(planFrontages(w,tile,index,roads),plan);assert.ok(plan.length<=90)
  for(const p of plan){counts[p.kind]=(counts[p.kind]||0)+1;assert.ok(roads.clearance(p.x,p.z)>2.15);assert.ok(!index.blocked(p.x,p.z,.32));assert.ok(p.x>=tile.cellBounds[0]&&p.x<tile.cellBounds[2]&&p.z>=tile.cellBounds[1]&&p.z<tile.cellBounds[3])}
  assert.ok(plan.some(p=>p.kind==='board'))
  for(const lod of ['near','mid','far']){const group=buildFrontages(w,tile,lod,index,roads);assert.equal(group.name,'district-frontages');if(lod==='far'){assert.equal(group.children.length,0);assert.equal(group.userData.obstacles.length,0)}else{assert.ok(group.children.length);group.traverse(o=>{if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))})}disposeTile(group,{})}
 }
 console.log('district trail sector detail counts',counts)
 assert.ok(counts.bed&&counts.planter&&counts.pallet&&counts.meadow&&counts.board)
})
