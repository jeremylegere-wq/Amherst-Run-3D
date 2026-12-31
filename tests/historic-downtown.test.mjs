import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {armouryMass,marketBays,historicOpeningCell} from '../src/historic-downtown.ts'
import {profileFor} from '../src/heritage.ts'
import {streetEdge,inPolygon,distSegment,SpatialIndex,landmarkView} from '../src/world.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview
const raw=read('terrain-height.bin');w.terrain.heights=new Int16Array(raw.length/2);for(let i=0;i<w.terrain.heights.length;i++)w.terrain.heights[i]=raw.readInt16LE(i*2)
w.terrain.woodland=read('woodland.bin')
const buildings=new Map();for(const d of manifest.tiles){if(!d.buildings)continue;const t=JSON.parse(read(d.id+'.json'));for(const b of t.buildings)if(['Armoury',"Dayle's Dept. Store"].includes(b.name))buildings.set(b.name,{b,t})}
const index=new SpatialIndex(w.buildings)
test('Armoury uses Acadia entrance, exact source outline, four roof slopes and two towers',()=>{
 const {b}=buildings.get('Armoury'),front=streetEdge(b,w),m=armouryMass(b,front)
 assert.equal(front,3);assert.equal(profileFor(b).kind,'armoury');assert.equal(m.towers.length,2)
 assert.equal(m.surfaces.filter(s=>s.kind==='roof').length,7)
 assert.ok(m.eave<m.entry&&m.entry<b.height&&m.tower>b.height&&m.tower<b.height*1.2)
 for(const s of m.surfaces){assert.ok(s.vertices.length===3||s.vertices.length===4);assert.ok(s.vertices.every(v=>v.every(Number.isFinite)))
  for(const [x,y,z] of s.vertices){assert.ok(inPolygon(x,z,b.points)||Math.min(...b.points.map((a,i)=>distSegment(x,z,a,b.points[(i+1)%4])))<1e-6);assert.ok(y>=0&&y<=m.tower+1e-7)}
  const [a,c,d]=s.vertices.map(v=>new T.Vector3(...v));assert.ok(c.sub(a).cross(d.sub(a)).length()>.0001)
 }
 assert.ok(m.surfaces.some(s=>s.kind==='brick'));assert.ok(m.surfaces.some(s=>s.kind==='sandstone'))
 assert.ok(landmarkView(b,w,index))
})
test("Dayle's bays preserve near/mid opening positions and the shared atlas range",()=>{
 const {b}=buildings.get("Dayle's Dept. Store"),j=streetEdge(b,w),a=b.points[j],c=b.points[(j+1)%b.points.length],len=Math.hypot(c[0]-a[0],c[1]-a[1])
 const near=marketBays(len,b.height,'near');assert.deepEqual(near,marketBays(len,b.height,'mid'));assert.deepEqual([],marketBays(len,b.height,'far'))
 assert.ok(near.length>=8&&near.length<=12);assert.equal(near.filter(b=>b.entry).length,2)
 for(const [i,b] of near.entries()){assert.ok(b.u-b.width/2>=0&&b.u+b.width/2<=len);assert.ok(b.cell>=2&&b.cell<=3);for(const level of [1,2]){const cell=historicOpeningCell(i,level);assert.ok(cell>=40&&cell<64)}}
})
test('both detailed maps render atlas glazing and keep a bounded authored geometry budget',()=>{
 const keys=['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage','shopWindow','houseWindow','shopSign'],materials=Object.fromEntries(keys.map(k=>[k,new T.MeshStandardMaterial()]))
 for(const [name,{b,t}] of buildings){
  const counts=[]
  for(const lod of ['near','mid','far']){
   const g=buildTile(w,{id:t.id,version:t.version,buildings:[b],trees:[]},materials,index,lod,true);let tris=0,atlas=0
   g.traverse(o=>{if(!o.isMesh)return;let n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);tris+=n;if(o.material===materials.shopWindow||o.material===materials.houseWindow)atlas+=n;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))})
   if(name==="Dayle's Dept. Store"&&lod!=='far')assert.ok(atlas>=40)
   counts.push(tris);disposeTile(g,materials)
  }
  assert.ok(counts[0]>counts[1]&&counts[1]>counts[2],JSON.stringify({name,counts}));assert.ok(counts[0]<25000);console.log(name,counts)
 }
})
