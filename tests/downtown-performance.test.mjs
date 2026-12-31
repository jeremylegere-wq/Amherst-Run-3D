import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {terrainFacets,terrainPolygonFacets} from '../src/infrastructure.ts'
import {ground,SpatialIndex} from '../src/world.ts'
import {architectureFor,facadeOpenings} from '../src/architecture.ts'
import {COMMERCIAL_CELL_START,COMMERCIAL_CELL_COUNT,commercialWindowPlan,commercialPaneReflectivity,commercialWindowCell} from '../src/commercial-facades.ts'
import {HOUSE_GLASS_ATLAS,housePaneReflectivity} from '../src/storefront-art.ts'
import {atlasUV} from '../src/storefront.ts'
import {MobileVisibility,splitDenseInstances} from '../src/mobile-performance.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'

test('convex strip clipping preserves the exact polygon area and DEM slopes with fewer triangles',()=>{
 const terrain={x:0,z:0,step:12.5,nx:9,nz:9,heights:Array.from({length:81},(_,i)=>(i*29+i%7*11)%100),unit:.1}
 const a=[2,5],b=[91,82],len=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/len,nz=(b[0]-a[0])/len
 const at=(f,d)=>[a[0]+(b[0]-a[0])*f+nx*d,a[1]+(b[1]-a[1])*f+nz*d]
 const quad=[at(0,-2),at(0,2),at(1,2),at(1,-2)],newParts=terrainPolygonFacets(terrain,quad),oldParts=[]
 const n=Math.ceil(len/2.8)
 for(let i=0;i<n;i++){const p=at(i/n,-2),q=at(i/n,2),r=at((i+1)/n,2),s=at((i+1)/n,-2);oldParts.push(...terrainFacets(terrain,[p,q,r]),...terrainFacets(terrain,[p,r,s]))}
 const area=([a,b,c])=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
 assert.ok(newParts.length<oldParts.length*.55)
 assert.ok(Math.abs(newParts.reduce((s,t)=>s+area(t),0)-len*4)<1e-6)
 for(const t of newParts){const mid=[t.reduce((s,p)=>s+p[0],0)/3,t.reduce((s,p)=>s+p[1],0)/3],affine=t.reduce((s,p)=>s+ground(terrain,...p),0)/3;assert.ok(Math.abs(ground(terrain,...mid)-affine)<1e-7)}
 const disk=Array.from({length:12},(_,i)=>[45+Math.cos(i*Math.PI/6)*5,45+Math.sin(i*Math.PI/6)*5]),parts=terrainPolygonFacets(terrain,disk)
 assert.ok(Math.abs(parts.reduce((s,t)=>s+area(t),0)-75)<1e-6)
})
test('all 24 new cells fit existing glazing atlas; openings and style persist between LODs',()=>{
 assert.equal(COMMERCIAL_CELL_START+COMMERCIAL_CELL_COUNT,HOUSE_GLASS_ATLAS.columns*HOUSE_GLASS_ATLAS.rows)
 const styles=new Set()
 for(const finish of ['brick','sandstone','stucco']){
  const a={...architectureFor({points:[[0,0],[16,0],[16,10],[0,10]],height:10,storeys:3,buildingType:'commercial'}),finish}
  for(let seed=0;seed<120;seed++){const cell=commercialWindowCell(a,seed);styles.add(cell);assert.ok(cell>=40&&cell<64)}
  for(const o of facadeOpenings(a,16,10,true,0).filter(o=>o.kind==='window')){
   const near=commercialWindowPlan(a,o,16,10,true,'near',271),mid=commercialWindowPlan(a,o,16,10,true,'mid',271),far=commercialWindowPlan(a,o,16,10,true,'far',271)
   assert.equal(near.cell,mid.cell);assert.equal(near.w,mid.w);assert.equal(near.h,mid.h);assert.ok(o.u-near.w/2>0&&o.u+near.w/2<16&&o.y-near.h/2>0&&o.y+near.h/2<10);assert.ok(near.sill);assert.equal(mid.sill,false);assert.equal(far,null)
  }
 }
 assert.equal(styles.size,24)
 for(let cell=40;cell<64;cell++){
  assert.ok(commercialPaneReflectivity(cell,31,50)>0);assert.equal(commercialPaneReflectivity(cell,64,60),0);assert.equal(commercialPaneReflectivity(cell,3,3),0);assert.equal(housePaneReflectivity(cell,31,50),commercialPaneReflectivity(cell,31,50))
  const uv=atlasUV(cell,HOUSE_GLASS_ATLAS,-1);assert.ok(uv.flat().every(u=>u>0&&u<1))
 }
})
test('dense instance spatial partition retains identical transforms, instance colours and shadow flags',()=>{
 const g=new T.Group();g.userData.buildingCount=102
 const geo=new T.BoxGeometry(),mat=new T.MeshStandardMaterial(),mesh=new T.InstancedMesh(geo,mat,729),m=new T.Matrix4(),c=new T.Color(),expected=[]
 for(let i=0;i<mesh.count;i++){m.makeTranslation((i%27)*14,2+Math.floor(i/100),(Math.floor(i/27))*14);c.setRGB(i/mesh.count,.2,.7);mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);expected.push([...(m.elements),...new Float32Array(c.toArray())].join(','))}
 mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh)
 const added=splitDenseInstances(g);assert.ok(added>=2&&added<=8)
 const got=[];for(const o of g.children){assert.equal(o.geometry,geo);assert.equal(o.material,mat);assert.ok(o.castShadow&&o.receiveShadow);for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);o.getColorAt(i,c);got.push([...m.elements,...c.toArray()].join(','))}o.dispose()}
 assert.deepEqual(got.sort(),expected.sort());geo.dispose();mat.dispose()
})
test('shadow-aware culling retains off-camera casters but removes non-casters and recovers on turn',()=>{
 const g=new T.Group(),mat=new T.MeshBasicMaterial(),caster=new T.Mesh(new T.BoxGeometry(),mat),prop=new T.Mesh(new T.BoxGeometry(),mat);g.userData.obstacles=[{x:0,z:10,r:1}]
 caster.position.set(0,0,10);caster.castShadow=true;prop.position.set(2,0,10);g.add(caster,prop)
 const v=new MobileVisibility();v.add(g)
 const cam=new T.PerspectiveCamera(60,1,.1,100);cam.position.set(0,2,0);cam.lookAt(0,2,-1)
 const shadow=new T.OrthographicCamera(-5,5,5,-5,.1,50);shadow.position.set(0,12,10);shadow.lookAt(0,0,10)
 assert.equal(v.update(cam,shadow).shadowRetained,1);assert.ok(g.visible&&caster.visible&&!prop.visible)
 assert.equal(v.update(cam).culled,1);assert.equal(g.visible,false)
 cam.lookAt(0,0,10);v.update(cam);assert.ok(g.visible&&caster.visible&&prop.visible);assert.equal(g.userData.obstacles.length,1)
 v.remove(g);caster.geometry.dispose();prop.geometry.dispose();mat.dispose()
})
test('real Havelock sector: near triangle budget below M30 with both facade and road changes; collisions retained',()=>{
 const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview,t=w.terrain,raw=read('terrain-height.bin')
 t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
 const tile=JSON.parse(read('t13-17.json')),index=new SpatialIndex(w.buildings),keys=['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','grass','glass','frame','door','metal','lamp','litGlass','foliage','bark','leafCards','treeContact','canopyLeaves','needleLeaves','mobileBroadTree','mobileNeedleTree','mobileCanopy','mobileSpruce','naturalCanopy','naturalNeedle','houseWindow','shopWindow','shopSign','sidewalk','curb','streetWear','foundationShade','yardMulch','cedarShingle'],ms=Object.fromEntries(keys.map(k=>[k,new T.MeshStandardMaterial()]))
 const group=buildTile(w,tile,ms,index,'near',true),mid=buildTile(w,tile,ms,index,'mid',true)
 const counts=g=>{let triangles=0,calls=0;g.traverse(o=>{if(o instanceof T.Mesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof T.InstancedMesh?o.count:1);calls++}});return {triangles,calls}}
 const m=counts(group),mm=counts(mid)
 console.log('M31 Havelock sector',JSON.stringify({near:m,mid:mm,obstacles:group.userData.obstacles.length}))
 assert.ok(m.triangles<363327*.68);assert.ok(mm.triangles<99563*.95)
 const nearWindows=group.getObjectByName('mid-facade-domestic-glazing'),midWindows=mid.getObjectByName('mid-facade-domestic-glazing')
 assert.ok(nearWindows&&midWindows);assert.equal(nearWindows.geometry.attributes.position.count,midWindows.geometry.attributes.position.count)
 const oldCount=group.userData.obstacles.length,before=counts(group)
 const vis=new MobileVisibility();vis.add(group);assert.equal(counts(group).triangles,before.triangles);assert.ok(group.userData.mobileSpatialBatches<=16);assert.equal(group.userData.obstacles.length,oldCount);vis.remove(group)
 disposeTile(group,ms);disposeTile(mid,ms);for(const mat of Object.values(ms))mat.dispose()
})
