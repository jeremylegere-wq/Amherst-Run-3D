import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {architectureFor,classifyBuilding,facadeOpenings,facingEdge,entrancePath} from '../src/architecture.ts'
import {landscapeTint,woodlandAt} from '../src/landscape.ts'
import {planStreetscape,buildStreetscape} from '../src/streetscape.ts'
import {SpatialIndex,RoadIndex,inPolygon,ground} from '../src/world.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root))
const m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads)
const tile=id=>JSON.parse(read(id+'.json'))
const rect=(type,area=80)=>({points:[[0,0],[10,0],[10,area/10],[0,area/10]],height:6,roof:'gable',roofHeight:2,ridgeAcross:false,tower:false,steeple:'none',material:'siding',lidar:true,buildingType:type})
test('source building semantics take priority; ambiguous footprints are labelled inference',()=>{
 for(const [tag,kind] of [['house','house'],['shed','outbuilding'],['industrial','industrial'],['retail','commercial'],['school','civic']])assert.deepEqual(classifyBuilding(rect(tag)),{kind,basis:'source-tag'})
 assert.deepEqual(classifyBuilding(rect('yes')),{kind:'house',basis:'geometry'})
 assert.deepEqual(classifyBuilding({...rect('yes',20),height:3}),{kind:'outbuilding',basis:'geometry'})
 assert.ok(w.buildings.filter(b=>b.buildingType==='house').length>=680)
 assert.ok(w.buildings.filter(b=>b.buildingType==='industrial').length>=20)
 assert.equal(w.buildings.length,6591)
})
test('facade layouts are repeatable, contained inside walls and distinguish building types',()=>{
 for(const tag of ['house','shed','industrial','commercial','yes']){
  const b=rect(tag),a=architectureFor(b);assert.deepEqual(a,architectureFor(structuredClone(b)))
  for(const l of [3,6,9,18,50])for(const front of [true,false])for(const o of facadeOpenings(a,l,b.height,front,0)){
   assert.ok(o.u-o.w/2>=0&&o.u+o.w/2<=l);assert.ok(o.y-o.h/2>=0&&o.y+o.h/2<=b.height)
  }
 }
 const p=facadeOpenings(architectureFor(rect('house')),10,6,true,0);assert.ok(p.some(a=>a.kind==='door'));assert.ok(p.some(a=>a.kind==='window'))
 const s=facadeOpenings(architectureFor(rect('shed')),10,4,true,0);assert.equal(s.length,1);assert.equal(s[0].kind,'garage')
 assert.ok(facadeOpenings(architectureFor(rect('commercial')),10,6,true,0).some(a=>a.kind==='display'))
 const r=new RoadIndex([{name:'Test street',type:'side',width:6,points:[[-10,-6],[20,-6]]}]);assert.equal(facingEdge(rect('house'),r),0)
})
test('landscape respects mapped woodland and samples deterministic nonuniform, seam-consistent colours',()=>{
 const a=tile('t13-18'),b=tile('t14-18'),x=a.cellBounds[2];assert.equal(x,b.cellBounds[0])
 for(let z=a.cellBounds[1];z<=a.cellBounds[3];z+=12.5){const c=landscapeTint(t,x,z);assert.deepEqual(c,landscapeTint(t,b.cellBounds[0],z));assert.ok(c.every(v=>Number.isFinite(v)&&v>.1&&v<1.6))}
 assert.notDeepEqual(landscapeTint(t,x,0),landscapeTint(t,x+53,37))
 const flat={x:0,z:0,nx:2,nz:2,step:12.5,heights:[15,15,15,15],woodland:[0,0,0,0]}
 const forest={...flat,woodland:[1,1,1,1]};assert.equal(woodlandAt(forest,0,0),1);assert.ok(landscapeTint(forest,0,0)[0]<landscapeTint(flat,0,0)[0])
})
test('street props use source street names, avoid mapped geometry, and obey per-sector limits',()=>{
 let signs=0,poles=0,sleepers=0,parking=0
 for(const id of ['t13-18','t12-18','t13-19','t12-19','t10-22','t13-23','t14-24']){
  const a=tile(id),p=planStreetscape(w,a,index,roads);assert.deepEqual(p,planStreetscape(w,a,index,roads))
  assert.ok(p.poles.length<=75&&p.signs.length<=28&&p.grass.length<=310&&p.sleepers.length<=900&&p.parking.length<=220)
  for(const s of p.signs){assert.ok(a.roads.some(r=>r.name===s.name));assert.ok(roads.clearance(s.x,s.z)>.8)}
  for(const s of [...p.poles,...p.signs,...p.grass]){assert.ok(!index.blocked(s.x,s.z,.2));assert.ok(!a.water.some(poly=>inPolygon(s.x,s.z,poly.points)));assert.equal(s.y,ground(t,s.x,s.z))}
  signs+=p.signs.length;poles+=p.poles.length;sleepers+=p.sleepers.length;parking+=p.parking.length
 }
 assert.ok(signs>0&&poles>0&&sleepers===0&&parking>0,{signs,poles,sleepers,parking})
})
test('visual feature meshes are bounded by LOD and disposed with cell',()=>{
 const a=tile('t13-18'),hi=buildStreetscape(w,a,'near',index,roads),mid=buildStreetscape(w,a,'mid',index,roads),far=buildStreetscape(w,a,'far',index,roads)
 assert.ok(hi.getObjectByName('street-name-signs'));assert.ok(hi.getObjectByName('utility-poles'));assert.ok(hi.getObjectByName('verge-grass'))
 assert.ok(!mid.getObjectByName('street-name-signs'));assert.equal(far.children.length,0)
 let disposed=0;hi.traverse(o=>{if(o.geometry){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));o.geometry.addEventListener('dispose',()=>disposed++)}})
 disposeTile(hi,{});assert.ok(disposed>0);assert.equal(hi.children.length,0);disposeTile(mid,{});disposeTile(far,{})
})

test('illustrative entrance paths stop at the road edge and reject blocked or misaligned routes',()=>{
 const clear=(x,z)=>10-x;assert.deepEqual(entrancePath([0,0],[1,0],clear,()=>false),[[0,0],[9,0]])
 assert.equal(entrancePath([0,0],[1,0],clear,x=>x>3&&x<4),null)
 assert.equal(entrancePath([0,0],[-1,0],clear,()=>false),null)
})

