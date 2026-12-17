import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {shopPlan,shopOpenings,storefrontStyle,atlasUV,SHOP_GLASS_ATLAS,SHOP_SIGN_ATLAS,SHOP_STYLES} from '../src/storefront.ts'
import {HOUSE_GLASS_ATLAS} from '../src/storefront-art.ts'
import {wallBands} from '../src/material-craft.ts'
import {architectureFor,facadeOpenings,facingEdge} from '../src/architecture.ts'
import {profileFor} from '../src/heritage.ts'
import {SpatialIndex,RoadIndex,center,distSegment} from '../src/world.ts'
import {planPlaceLabels} from '../src/place-labels.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const source=JSON.parse(readFileSync(new URL('../.cache/town/town.json',import.meta.url))),index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads)
const tileAt=(x,z)=>JSON.parse(read(m.tiles.find(d=>d.cellBounds&&x>=d.cellBounds[0]&&x<d.cellBounds[2]&&z>=d.cellBounds[1]&&z<d.cellBounds[3]).id+'.json'))
test('source commercial facade plans are deterministic, bounded, retain entrances and keep LOD panel identity',()=>{
 let buildings=0,windows=0,signs=0;const styles=new Set()
 for(const b of source.buildings){if(profileFor(b))continue;const a=architectureFor(b);if(a.kind!=='commercial')continue
  const j=facingEdge(b,roads);if(j<0)continue;const p=b.points[j],q=b.points[(j+1)%b.points.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]),initial=facadeOpenings(a,len,b.height,true,j),openings=shopOpenings(a,len,b.height,true,initial),plan=shopPlan(b,a,len,b.height,openings,'near')
  assert.deepEqual(initial.filter(o=>o.kind!=='display'),openings.filter(o=>o.kind!=='display'))
  if(!plan)continue
  buildings++;styles.add(plan.style.id);const mid=shopPlan(b,a,len,b.height,openings,'mid')
  assert.deepEqual(plan,shopPlan(b,a,len,b.height,openings,'near'));assert.deepEqual(mid.panels,plan.panels);assert.ok(mid.relief.length<=plan.relief.length);assert.equal(shopPlan(b,a,len,b.height,openings,'far'),null)
  for(const q of plan.panels){assert.ok(q.u-q.w/2>=0&&q.u+q.w/2<=len&&q.y-q.h/2>=0&&q.y+q.h/2<=b.height);assert.ok(q.d<=.30);if(q.kind==='glass'){windows++;assert.ok(openings.some(o=>o.kind==='display'&&o.u===q.u&&o.y===q.y&&o.w===q.w&&o.h===q.h))}else {signs++;assert.ok(openings.every(o=>Math.abs(o.u-q.u)>o.w/2+q.w/2||(q.y-q.h/2>=o.y+o.h/2)||(q.y+q.h/2<=o.y-o.h/2)))}}
  for(const q of plan.relief){assert.ok(q.u-q.w/2>=0&&q.u+q.w/2<=len&&q.y-q.h/2>=0&&q.y+q.h/2<=b.height&&q.d+q.depth/2<=.37)}
  if(b.amenity==='cafe')assert.equal(plan.style.id,'cafe')
 }
 assert.equal(styles.size,6);assert.ok(buildings>=30&&windows>=140&&signs>=25)
 console.log('Storefront plans:',buildings,windows,'window planes,',signs,'signs;',Array.from(styles))
})
test('shared atlas rectangles are bounded, avoid cell bleed and preserve readable outside-facing text on either winding',()=>{
 for(const [atlas,count] of [[SHOP_GLASS_ATLAS,SHOP_STYLES.length*2],[SHOP_SIGN_ATLAS,SHOP_STYLES.length],[HOUSE_GLASS_ATLAS,8]])for(let i=0;i<count;i++){
  const u=atlasUV(i,atlas,-1),rev=atlasUV(i,atlas,1),minX=(i%atlas.columns)/atlas.columns,maxX=minX+1/atlas.columns,maxY=1-Math.floor(i/atlas.columns)/atlas.rows,minY=maxY-1/atlas.rows
  for(const p of u)assert.ok(p[0]>minX&&p[0]<maxX&&p[1]>minY&&p[1]<maxY)
  assert.deepEqual(rev,[u[1],u[0],u[3],u[2]])
  assert.ok(u[0][0]<u[1][0]&&u[0][1]<u[2][1])
 }
})
test('subtle deterministic weathering retains wall envelope and ordered vertical positions at all LODs',()=>{
 for(const h of [1.6,2.8,5,12,30])for(const base of [-4,0,15])for(const lod of ['near','mid','far']){
  const a=wallBands(base-.8,base,base+h,lod,44);assert.equal(a[0].y,base-.8);assert.equal(a.at(-1).y,base+h);assert.deepEqual(a,wallBands(base-.8,base,base+h,lod,44))
  for(const [i,p] of a.entries()){assert.ok(p.tone>=.65&&p.tone<=1.07);assert.ok(i===0||p.y>a[i-1].y)}
  if(lod==='far')assert.deepEqual(a,[{y:base-.8,tone:1},{y:base+h,tone:1}]);else assert.ok(a[0].tone<a.at(-1).tone)
 }
})
test('real study sectors use batched storefront and domestic atlases, omit them at distance and keep valid geometry',()=>{
 const mat=new T.MeshStandardMaterial(),ms=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','houseWindow','shopWindow','shopSign','grass','glass','frame','door','metal','lamp','litGlass','foliage','bark','leafCards','treeContact'].map(k=>[k,mat]))
 for(const key of ['shop','roof']){
  const study=w.townscapeStudies.find(s=>s.id===key),b=source.buildings.find(b=>b.points.some((a,i)=>distSegment(...study.focus,a,b.points[(i+1)%b.points.length])<1e-6)),tile=tileAt(...center(b.points)),layers=['near','mid','far'].map(lod=>buildTile(w,tile,ms,index,lod))
  const name=key==='shop'?'townscape-storefront-glazing':'mid-facade-domestic-glazing',near=layers[0].getObjectByName(name),mid=layers[1].getObjectByName(name)
  assert.ok(near&&mid);assert.ok(!near.isInstancedMesh&&!mid.isInstancedMesh);assert.equal(near.geometry.attributes.position.count,mid.geometry.attributes.position.count);assert.ok(!layers[2].getObjectByName(name))
  if(key==='shop'){const sign=layers[1].getObjectByName('craft-storefront-signs');assert.ok(sign);assert.equal(sign.material,mat);assert.equal(layers[2].getObjectByName('craft-storefront-signs'),undefined)
   const labels=planPlaceLabels(tile.buildings,roads,true),label=labels.find(l=>l.name===b.name);assert.ok(label&&label.styleIndex!==undefined)
   const a=architectureFor(b),j=facingEdge(b,roads),p=b.points[j],q=b.points[(j+1)%b.points.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]),plan=shopPlan(b,a,len,b.height,shopOpenings(a,len,b.height,true,facadeOpenings(a,len,b.height,true,j)),'near')
   assert.equal(label.width,plan.sign.w);assert.equal(label.bottom,plan.sign.y-plan.sign.h/2);assert.equal(label.height,plan.sign.h);assert.ok(layers[0].getObjectByName('source-name-plaques'))
   const nearGeneric=layers[0].getObjectByName('craft-storefront-signs')?.geometry.attributes.position.count??0
   assert.equal(sign.geometry.attributes.position.count-nearGeneric,6*labels.filter(l=>l.styleIndex!==undefined).length)
  }
  for(const l of layers){l.traverse(o=>{if(o.geometry){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.geometry.attributes.uv)assert.ok(o.geometry.attributes.uv.array.every(Number.isFinite));if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))}});disposeTile(l,ms)}
 }
 mat.dispose()
})
