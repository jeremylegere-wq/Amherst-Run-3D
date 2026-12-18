import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ObstacleIndex,overlaps,walkStep,findClear} from '../src/collision.ts'
import {buildGuide,nearbyPlace,readDiscoveries,bearing} from '../src/guide.ts'
import {planCrossings,crossingDeck,buildCrossings,railClear} from '../src/railway.ts'
import {buildPlaceLabels,planPlaceLabels} from '../src/place-labels.ts'
import {classifyBuilding} from '../src/architecture.ts'
import {RoadIndex,SpatialIndex,distSegment,ground,center} from '../src/world.ts'
import {buildBase,buildTile,disposeTile} from '../src/geometry.ts'
import * as T from 'three'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain
const raw=read('terrain-height.bin');t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const roads=new RoadIndex(w.roads),footprints=new SpatialIndex(w.buildings)
const tileAt=(x,z)=>JSON.parse(read(m.tiles.find(d=>d.cellBounds&&x>=d.cellBounds[0]&&x<d.cellBounds[2]&&z>=d.cellBounds[1]&&z<d.cellBounds[3]).id+'.json'))
test('stream-owned obstacles replace independently and include circle/rotated rectangle player radius',()=>{
 const a={},b={},o=new ObstacleIndex(),same={x:7.99,z:0,r:.1};o.set(a,[same]);o.set(b,[same])
 assert.ok(o.blocked(8.15,0));o.remove(a);assert.ok(o.blocked(8.15,0));assert.equal(o.count,1)
 o.set(b,[{x:0,z:0,halfX:1,halfZ:.3,angle:Math.PI/2}]);assert.ok(!o.blocked(8.15,0));assert.ok(o.blocked(0,1.15));assert.ok(!o.blocked(1.1,0));o.remove(b);assert.equal(o.count,0)
 assert.ok(overlaps({x:0,z:0,r:.1},.39,0))
})
test('substep walking prevents tunnelling, slides along walls and finds safe landings',()=>{
 const blocked=(x,z)=>x>=1&&x<=1.25
 const p=walkStep([0,0],[5,2],blocked);assert.ok(p[0]<1&&p[1]>1.9)
 const q=findClear([1.1,0],blocked);assert.ok(q&&!blocked(...q))
 assert.equal(findClear([0,0],()=>true,1),null)
 assert.deepEqual(walkStep([0,0],[0,0],blocked),[0,0])
})
test('field guide is anchored to mapped locations, proximity and storage are bounded',()=>{
 const places=buildGuide(w);assert.equal(places.length,31);assert.equal(places.filter(p=>!p.regional).length,25);assert.equal(new Set(places.map(p=>p.id)).size,places.length)
 for(const p of places){assert.ok(p.point.every(Number.isFinite));if(p.id.startsWith('building:'))assert.deepEqual(p.point,center(w.buildings.find(b=>b.name===p.id.slice(9)).points))}
 const station=places.find(p=>p.id==='building:Station')
 assert.equal(nearbyPlace(places,station.point)?.id,station.id);assert.equal(nearbyPlace(places,[12400,6500]),undefined)
 assert.deepEqual([...readDiscoveries(JSON.stringify([station.id,'invented',station.id]),places)],[station.id]);assert.equal(readDiscoveries('invalid',places).size,0)
 assert.equal(bearing([0,0],[0,-10]),'N');assert.equal(bearing([0,0],[10,10]),'SE')
})
test('rail decks follow true mapped intersections; bridge and shallow crossings excluded; geometry bounded',()=>{
 const rail=[[[-10,0],[10,0]]],road={name:'Test',width:6,type:'side',points:[[0,-10],[0,10]]}
 const cs=planCrossings(rail,[road,{...road,bridge:true},{...road,points:[[-10,-1],[10,1]]}]);assert.equal(cs.length,1);assert.equal(railClear(cs,0,0),false);assert.equal(railClear(cs,0,3),true);assert.equal(railClear(cs,40,0),true)
 const deck=crossingDeck(cs[0]);assert.ok(deck.deck.every(p=>Math.abs(p[0])<=3.000001&&Math.abs(p[1])<=1.22+.00001));assert.equal(planCrossings(rail,[{...road,bridge:true}]).length,0)
 const crossings=planCrossings(w.rails,w.roads);assert.equal(crossings.length,11)
 for(const c of crossings){
  const p=[c.x,c.z];assert.ok(w.rails.some(line=>line.slice(1).some((v,i)=>distSegment(...p,line[i],v)<.001)))
  assert.ok(w.roads.some(r=>r.name===c.name&&!r.bridge&&r.points.slice(1).some((v,i)=>distSegment(...p,r.points[i],v)<.001)))
  const tile=tileAt(...p),g=buildCrossings(w,tile,'near');assert.ok(g.getObjectByName('crossing-deck'));g.traverse(o=>{if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))});disposeTile(g,{})
  assert.equal(buildCrossings(w,tile,'far').children.length,0)
 }
})
test('place plaques use inherited names with finite geometry and named use inference is labelled',()=>{
 const b=w.buildings.find(b=>b.name==="Dayle's Dept. Store"),p=center(b.points),tile=tileAt(...p)
 assert.deepEqual(classifyBuilding(b),{kind:'commercial',basis:'source-name'})
 const labels=planPlaceLabels(tile.buildings,roads);assert.ok(labels.some(l=>l.name===b.name));assert.ok(labels.length<=36);assert.ok(labels.every(l=>tile.buildings.some(b=>b.name===l.name)))
 const group=buildPlaceLabels(w,tile.buildings,roads),mesh=group.getObjectByName('source-name-plaques');assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));disposeTile(group,{})
})
test('real generated near meshes carry their own collider anchors; far tree meshes are decorative',()=>{
 const mat=new T.MeshStandardMaterial(),materials=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage'].map(k=>[k,mat])),tile=tileAt(...w.spawn),base=buildBase(w,materials,footprints),near=buildTile(w,tile,materials,footprints,'near'),far=buildTile(w,tile,materials,footprints,'far')
 const monument=w.landmarks.find(l=>l.kind==='cenotaph')
 assert.ok(base.userData.obstacles.some(o=>o.x===monument.x&&o.z===monument.z))
 // New park furniture belongs to the owning streamed sector, not the always-loaded base.
 const parkTile=tileAt(...w.parkVisits.find(p=>p.name==='Victoria Square').focus),parkGroup=buildTile(w,parkTile,materials,footprints,'near'),parkDetail=parkGroup.getObjectByName('public-space-detail')
 assert.ok(parkDetail.userData.obstacles.length>=4)
 assert.ok(parkDetail.userData.obstacles.every(o=>parkTile.parkNodes.some(n=>n.x===o.x&&n.z===o.z)))
 assert.equal(far.getObjectByName('public-space-detail'),undefined);assert.ok(near.userData.obstacles.length>=tile.trees.length);assert.equal(far.userData.obstacles.length,0)
 const prop=near.userData.obstacles.find(o=>tile.trees.some(v=>v[0]===o.x&&v[1]===o.z));assert.ok(prop)
 for(const g of [base,near,far,parkGroup])disposeTile(g,materials)
})

