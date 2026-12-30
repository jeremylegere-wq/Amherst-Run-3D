import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {houseDesign,houseOpenings,windowCell,doorCell,porchPlan,atticWindow} from '../src/house-design.ts'
import {townscapePlan} from '../src/townscape.ts'
import {profileFor} from '../src/heritage.ts'
import {center} from '../src/world.ts'
import {districtAt} from '../src/districts.ts'
import {HOUSE_GLASS_ATLAS} from '../src/storefront-art.ts'
import {atlasUV} from '../src/storefront.ts'
const source=JSON.parse(readFileSync(new URL('../.cache/town/town.json',import.meta.url)))
const w=JSON.parse(readFileSync(new URL('../public/world/tiles/manifest.json',import.meta.url))).overview
test('whole-town housing families use deterministic palettes and retain source massing and material identity',()=>{
 const families=new Map();let total=0
 for(const b of source.buildings){
  if(profileFor(b))continue
  const district=districtAt(w.districtField,...center(b.points)),p=townscapePlan(b,district),d=houseDesign(b,p.architecture,p.wallHeight,district)
  if(!d)continue
  total++;families.set(d.family,(families.get(d.family)||0)+1)
  assert.deepEqual(d,houseDesign(structuredClone(b),p.architecture,p.wallHeight,district))
  assert.ok(d.foundation>=.32&&d.foundation<=.53)
  if(p.architecture.finish!=='siding')assert.equal(d.color,p.architecture.wallColor)
  for(let i=0;i<b.points.length;i++){
   const a=b.points[i],q=b.points[(i+1)%b.points.length],len=Math.hypot(q[0]-a[0],q[1]-a[1])
   const front=i===0,o=houseOpenings(d,p.architecture,len,p.wallHeight,front,i)
   for(const [j,x] of o.entries()){
    assert.ok(x.u-x.w/2>=0&&x.u+x.w/2<=len)
    assert.ok(x.y-x.h/2>=0&&x.y+x.h/2<=p.wallHeight+1e-8)
    assert.ok(o.slice(j+1).every(y=>Math.abs(x.u-y.u)>=(x.w+y.w)/2||Math.abs(x.y-y.y)>=(x.h+y.h)/2))
   }
   assert.ok(o.filter(x=>x.kind==='door').length<=(front?1:0))
   if(front){const por=porchPlan(d,len,p.wallHeight,o);if(por){assert.ok(por.u-por.w/2>=0&&por.u+por.w/2<=len);assert.ok(por.depth<=1.36&&por.steps<=4);if(por.covered)assert.ok(por.roof+.12<=p.wallHeight)}}
  }
 }
 console.log('Housing families:',total,Object.fromEntries(families))
 assert.ok(total>=3000&&families.size===5)
})
test('window trim atlas has distinct day/night/door cells and gutter-safe UVs',()=>{
 const d={family:'victorian',sash:0,door:7}
 assert.equal(doorCell(d),39)
 for(let i=0;i<40;i++){
  const uv=atlasUV(i,HOUSE_GLASS_ATLAS,-1);assert.ok(uv.every(p=>p[0]>0&&p[0]<1&&p[1]>0&&p[1]<1))
 }
 for(let seed=0;seed<1000;seed++)assert.ok(windowCell(d,seed,false)>=0&&windowCell(d,seed,false)<32)
})
test('attic windows fit gable triangle and maintain the same appearance near and mid',()=>{
 const d={family:'classical'}
 for(let width=3;width<=15;width++)for(let rise=1.4;rise<6;rise+=.2){
  const o=atticWindow(d,width,rise,'near');if(!o)continue
  assert.equal(o.w<=width*(1-(o.y+o.h/2)/rise),true)
  assert.ok(o.y-o.h/2>0&&o.y+o.h/2<rise)
  assert.deepEqual(o,atticWindow(d,width,rise,'mid'))
  assert.equal(atticWindow(d,width,rise,'far'),null)
 }
})
