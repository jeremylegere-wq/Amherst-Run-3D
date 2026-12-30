import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bayPlan,gardenPlan} from '../src/residential-craft.ts'
import {houseDesign,houseOpenings} from '../src/house-design.ts'
import {mobileCrownGeometry} from '../src/fidelity-foliage.ts'
import {townscapePlan} from '../src/townscape.ts'
import {districtAt} from '../src/districts.ts'
import {facingEdge} from '../src/architecture.ts'
import {center,RoadIndex,SpatialIndex,featureSeed,distSegment} from '../src/world.ts'
const source=JSON.parse(readFileSync(new URL('../.cache/town/town.json',import.meta.url)))
const w=JSON.parse(readFileSync(new URL('../public/world/tiles/manifest.json',import.meta.url))).overview
test('authored bay relief and planting islands remain bounded, deterministic and clear of entrances',()=>{
 const roads=new RoadIndex(w.roads);let bays=0,beds=0
 for(const b of source.buildings){
  const mid=center(b.points),kind=districtAt(w.districtField,...mid),p=townscapePlan(b,kind),house=houseDesign(b,p.architecture,p.wallHeight,kind)
  if(!house)continue
  const edge=facingEdge(b,roads);if(edge<0)continue
  const a=b.points[edge],q=b.points[(edge+1)%b.points.length],len=Math.hypot(q[0]-a[0],q[1]-a[1]),openings=houseOpenings(house,p.architecture,len,p.wallHeight,true,edge),seed=featureSeed(...mid,0x52a8),bay=bayPlan(house,len,p.wallHeight,openings,seed)
  assert.deepEqual(bay,bayPlan(house,len,p.wallHeight,openings,seed))
  if(bay){bays++;assert.ok(bay.u-bay.w/2>=.24&&bay.u+bay.w/2<=len-.24);assert.ok(bay.depth<=.93&&bay.bottom>=house.foundation+.08&&bay.cap<=p.wallHeight-.12);assert.ok(openings.includes(bay.window))}
  const plans=gardenPlan(house,len,openings,seed,()=>true,bay);beds+=plans.length
  assert.deepEqual(gardenPlan(house,len,openings,seed,()=>false,bay),[])
  for(const g of plans){assert.ok(g.u-g.w/2>=.18&&g.u+g.w/2<=len-.18);assert.ok(g.d-g.depth/2>.7);const door=openings.find(o=>o.kind==='door');assert.ok(Math.abs(g.u-door.u)>(g.w+door.w)/2+.25)}
 }
 console.log('Eligible architectural bay plans:',bays,'potential planting islands:',beds)
 assert.ok(bays>=30&&beds>=150)
})
test('residential travel study is a traversable location and focuses a mapped wall',()=>{
 const s=w.residentialStudy;assert.ok(s?.label.startsWith('Victorian residence study'))
 const roads=new RoadIndex(w.roads),index=new SpatialIndex(w.buildings)
 assert.ok(!index.blocked(...s.point,.8)&&roads.clearance(...s.point,28)>=.65)
 assert.ok(source.buildings.some(b=>b.points.some((a,j)=>distSegment(...s.focus,a,b.points[(j+1)%b.points.length])<1e-6)))
 console.log(s.label,s.point,s.focus)
})
test('mobile foliage has bounded 20/8 triangle volume meshes with finite UVs',()=>{
 const g=mobileCrownGeometry();assert.equal(g.attributes.position.count,60);const needle=mobileCrownGeometry('conifer');assert.equal(needle.attributes.position.count,24);needle.dispose()
 assert.ok(g.attributes.position.array.every(Number.isFinite))
 assert.ok(g.attributes.uv.array.every(x=>x>=0&&x<=1))
 assert.ok(g.attributes.normal.array.every(Number.isFinite));g.dispose()
})
