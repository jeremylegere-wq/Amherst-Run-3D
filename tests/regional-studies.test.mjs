import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {planRegionalStudies,regionalStudiesFor} from '../src/regional-studies.ts'
import {buildGuide,nearbyPlace,readDiscoveries} from '../src/guide.ts'
import {districtAt} from '../src/districts.ts'
import {RouteNetwork,scenicTours,Journey} from '../src/routes.ts'
import {distSegment,SpatialIndex,RoadIndex} from '../src/world.ts'
import {planFrontages,buildFrontages} from '../src/frontages.ts'
import {disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const network=new RouteNetwork(w.roads),index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads),water=new SpatialIndex(w.water),studies=regionalStudiesFor(w,network)
const tileAt=(x,z)=>JSON.parse(read(m.tiles.find(d=>x>=d.cellBounds[0]&&x<d.cellBounds[2]&&z>=d.cellBounds[1]&&z<d.cellBounds[3]).id+'.json'))
test('six regional studies are deterministic and genuinely tied to the existing geographic snapshot',()=>{
 assert.deepEqual(studies.map(s=>s.id),['west-wind','welcome','boat-landing','east-woodland','blair-water','nappan'])
 assert.deepEqual(planRegionalStudies(w,network),studies);assert.strictEqual(regionalStudiesFor(w),studies)
 for(const v of studies){assert.ok(v.source&&v.note&&v.observation);assert.ok(v.point.every(Number.isFinite)&&v.focus.every(Number.isFinite));assert.ok(!index.blocked(...v.point,.8)&&!water.blocked(...v.point,.8)&&roads.clearance(...v.point)>.55)
 assert.ok(w.roads.some(r=>r.name===v.road&&r.points.slice(1).some((q,i)=>distSegment(...v.anchor,r.points[i],q)<.00001)))
 const r=network.route(w.spawn,v.point);assert.ok(r&&r.endGap<12&&r.length>3000)
 assert.ok(tileAt(...v.point).trees.every(t=>Math.hypot(t[0]-v.point[0],t[1]-v.point[1])>1.5))
 }
 const by=id=>studies.find(v=>v.id===id)
 for(const id of ['boat-landing','blair-water'])assert.ok(w.water.some(p=>p.points.some((a,i)=>distSegment(...by(id).focus,a,p.points[(i+1)%p.points.length])<.00001)))
 assert.ok(w.landmarks.some(p=>p.kind==='lighthouse'&&p.x===by('welcome').focus[0]&&p.z===by('welcome').focus[1]));assert.ok(w.landmarks.some(p=>p.kind==='turbine'&&p.x===by('west-wind').focus[0]&&p.z===by('west-wind').focus[1]))
 assert.equal(districtAt(w.districtField,...by('east-woodland').focus),'woodland');assert.ok(w.roads.filter(r=>r.bridge&&r.name==='Nappan Rd').some(r=>distSegment(...by('nappan').focus,r.points[0],r.points.at(-1))<1e-6))
})
test('missing source features and legacy world do not invent destinations',()=>{
 assert.deepEqual(planRegionalStudies({...w,version:1},network),[])
 assert.deepEqual(planRegionalStudies({...w,landmarks:[],water:[],districtField:undefined,roads:w.roads.filter(r=>!r.bridge)},network),[])
})
test('regional guide records use stable unique IDs and old saved discoveries survive',()=>{
 const places=buildGuide(w,network),newPlaces=places.filter(p=>p.regional)
 assert.equal(places.length,31);assert.equal(newPlaces.length,6);assert.equal(new Set(places.map(p=>p.id)).size,31)
 for(const p of newPlaces){assert.equal(nearbyPlace(places,p.point)?.id,p.id);assert.equal(p.name,p.regional.name)}
 assert.deepEqual([...readDiscoveries(['building:Station','district:country','regional:welcome','invented'],places)],['building:Station','district:country','regional:welcome'])
})
test('regional journeys have connected source-road legs and real roadside arrivals',()=>{
 const places=buildGuide(w,network),tours=scenicTours(places).filter(t=>t.stops.every(p=>p.regional));assert.equal(tours.length,3)
 assert.equal(new Set(tours.flatMap(t=>t.stops.map(p=>p.id))).size,6)
 for(const tour of tours){const journey=new Journey(network);journey.begin(w.spawn,tour.stops,tour.name)
 for(let i=0;i<tour.stops.length;i++){assert.ok(journey.route&&journey.route.length>1000);const end=journey.route.end;journey.update(end,false);assert.equal(journey.status,'active');journey.update(end,true);assert.equal(journey.status,'arrived');assert.ok(Math.hypot(end[0]-tour.stops[i].point[0],end[1]-tour.stops[i].point[1])<12);journey.next(end)}
 assert.equal(journey.status,'complete')}
})
test('interpretive roadside boards are single-owned, bounded, safe and omitted in far tier',()=>{
 let count=0
 for(const s of studies){const tile=tileAt(...s.point),plan=planFrontages(w,tile,index,roads),boards=plan.filter(p=>p.kind==='regional-board');assert.ok(boards.length<=1);assert.deepEqual(planFrontages(w,tile,index,roads),plan)
 for(const b of boards){count++;assert.equal(b.label,s.name);assert.ok(roads.clearance(b.x,b.z)>2.15&&!index.blocked(b.x,b.z,.8)&&!water.blocked(b.x,b.z,.8));assert.ok(Math.hypot(b.x-s.point[0],b.z-s.point[1])>2)}
 const near=buildFrontages(w,tile,'near',index,roads),far=buildFrontages(w,tile,'far',index,roads);assert.equal(far.children.length,0);near.traverse(o=>{if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))});disposeTile(near,{});disposeTile(far,{})
 }
 assert.equal(count,5)
})
test('generated poles and signs preserve near viewpoint framing; regional rail ties have one renderer',async()=>{
 const {planStreetscape}=await import('../src/streetscape.ts')
 for(const s of studies){const tile=tileAt(...s.point),plan=planStreetscape(w,tile,index,roads),dx=s.focus[0]-s.point[0],dz=s.focus[1]-s.point[1],n=Math.hypot(dx,dz),end=[s.point[0]+dx/n*Math.min(n,10),s.point[1]+dz/n*Math.min(n,10)]
 for(const a of [...plan.poles,...plan.signs]){assert.ok(Math.hypot(a.x-s.point[0],a.z-s.point[1])>2.3);assert.ok(distSegment(a.x,a.z,s.point,end)>.85)}
 assert.equal(plan.sleepers.length,0)}
 const rail=w.rails[0][0],tile=tileAt(...rail);assert.equal(planStreetscape(w,tile,index,roads).sleepers.length,0)
})
