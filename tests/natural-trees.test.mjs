import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {NATURAL_FORMS,naturalTree,naturalCanopyGeometry,naturalWoodGeometry} from '../src/natural-trees.ts'
import {planTree} from '../src/vegetation.ts'
import {SpatialIndex} from '../src/world.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'

test('four deterministic continuous crowns fit measured height and radius at both LODs',()=>{
 for(const form of NATURAL_FORMS)for(const mobile of [true,false]){
  const near=naturalCanopyGeometry(form,'near',mobile),mid=naturalCanopyGeometry(form,'mid',mobile),repeat=naturalCanopyGeometry(form,'near',mobile)
  assert.deepEqual(near.attributes.position.array,repeat.attributes.position.array)
  assert.ok(near.attributes.position.count>mid.attributes.position.count)
  for(const g of [near,mid]){
   const p=g.attributes.position,n=g.attributes.normal
   for(let i=0;i<p.count;i++){assert.ok(p.getY(i)>=0&&p.getY(i)<=1);assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=.986);assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.001)}
   g.dispose()
  }
  repeat.dispose()
 }
})
test('connected wood is rooted, bounded and has lower mobile and mid complexity',()=>{
 for(const form of NATURAL_FORMS){
  const a=naturalWoodGeometry(form,'near',true),b=naturalWoodGeometry(form,'mid',true),c=naturalWoodGeometry(form,'near',false)
  assert.ok(b.attributes.position.count<a.attributes.position.count&&a.attributes.position.count<c.attributes.position.count)
  for(const g of [a,b,c]){
   const p=g.attributes.position,n=g.attributes.normal;g.computeBoundingBox()
   assert.ok(g.boundingBox.min.y<.02);assert.ok(g.boundingBox.max.y<=1.01)
   for(let i=0;i<p.count;i++){assert.ok(Number.isFinite(p.getX(i)));assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=1);assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.001)}
   g.dispose()
  }
 }
})
test('natural tree placement retains stable plan, radius, trunk collision and source height',()=>{
 for(const tree of [[73,148,12],[-300,22,8],[549,-368,19],[51,20,5]])for(const woodland of [true,false]){
  const plan=planTree(tree,woodland,'far'),a=naturalTree(tree,woodland)
  assert.deepEqual(a,naturalTree(tree,woodland));assert.equal(a.form,plan.form);assert.equal(a.radius,plan.radius);assert.equal(a.trunkRadius,plan.trunkRadius);assert.equal(a.height,tree[2])
 }
})
test('full woodland sector uses one crown and wood per source tree, preserves colliders and cheap far cards',()=>{
 const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview,t=w.terrain,raw=read('terrain-height.bin')
 t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
 const p=w.districtStops.find(s=>s.kind==='woodland').point,d=manifest.tiles.find(d=>p[0]>=d.cellBounds[0]&&p[0]<d.cellBounds[2]&&p[1]>=d.cellBounds[1]&&p[1]<d.cellBounds[3]),tile=JSON.parse(read(d.id+'.json'))
 const mat=new T.MeshStandardMaterial(),legacy=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','grass','glass','frame','door','metal','lamp','litGlass','foliage','bark','leafCards','treeContact','canopyLeaves','needleLeaves','mobileBroadTree','mobileNeedleTree','mobileCanopy','mobileSpruce'].map(k=>[k,mat])),modern={...legacy,naturalCanopy:mat,naturalNeedle:mat},index=new SpatialIndex(w.buildings)
 const groups=[buildTile(w,tile,legacy,index,'near',true),buildTile(w,tile,modern,index,'near',true),buildTile(w,tile,modern,index,'mid',true),buildTile(w,tile,modern,index,'far',true)]
 function metrics(g){let triangles=0,calls=0;g.traverse(o=>{if(o instanceof T.Mesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof T.InstancedMesh?o.count:1);calls++}});return {triangles:Math.round(triangles),calls}}
 const m=groups.map(metrics)
 console.log('M29 woodland',d.id,'trees',tile.trees.length,'legacy near / natural near / natural mid / natural far',JSON.stringify(m))
 for(const group of groups.slice(1,3)){
  for(const name of ['natural-tree-crown-','natural-tree-wood-']){let count=0;group.traverse(o=>{if(o.name.startsWith(name))count+=o.count});assert.equal(count,tile.trees.length)}
  assert.deepEqual(group.userData.obstacles,groups[0].userData.obstacles)
 }
 assert.ok(m[2].triangles<m[1].triangles);assert.ok(m[3].triangles<m[2].triangles)
 assert.ok(m[1].triangles<=m[0].triangles)
 let farCount=0;groups[3].traverse(o=>{if(o instanceof T.InstancedMesh&&o.geometry.attributes.position.count===12){assert.equal(o.geometry.attributes.position.count,12);farCount+=o.count}})
 assert.equal(farCount,tile.trees.length)
 for(const g of groups)disposeTile(g,modern);mat.dispose()
})
