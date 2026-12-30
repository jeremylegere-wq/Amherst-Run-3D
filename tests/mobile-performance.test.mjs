import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mobileLod,mobilePixelRatio,mobileActivity,compactAttributes,treeImpostorGeometry,wallOccludes,batchStaticMeshes,isMobileProfile,MobileVisibility} from '../src/mobile-performance.ts'
import {DEFAULT_ACTIVITY} from '../src/activity-profile.ts'

test('mobile opt-in, capped physical pixels and closer hysteretic LOD rings',()=>{
 const d={id:'t0-0',bounds:[0,0,20,20],buildings:1,trees:1}
 assert.equal(isMobileProfile(new URL('https://amherst.local/?mobile=1'),false),true)
 assert.equal(isMobileProfile(new URL('https://amherst.local/?mobile=0'),true),false)
 assert.equal(mobileLod(d,10,10,0,'walk',null),'near')
 assert.equal(mobileLod(d,110,10,0,'walk','near'),'near')
 assert.equal(mobileLod(d,110,10,0,'walk',null),'mid')
 assert.equal(mobileLod(d,400,10,0,'walk',null),'far')
 assert.equal(mobileLod(d,800,10,0,'walk','far'),null)
 assert.equal(mobileLod(d,10,10,500,'aerial',null),'far')
 for(const q of ['economy','balanced','high','ultra']){const ratio=mobilePixelRatio(1280,720,3,q);assert.ok(ratio>0&&ratio<=2)}
 assert.ok(1280*720*mobilePixelRatio(1280,720,3,'balanced')**2<=960*540)
 const capped=mobileActivity(DEFAULT_ACTIVITY);assert.equal(capped.cars,6);assert.equal(capped.people,8);assert.equal(capped.parkPeople,3)
})
test('quantized normals and RGB halve or quarter storage without moving surveyed vertices',()=>{
 const g=new T.BoxGeometry(1,2,3),positions=g.attributes.position.array.slice()
 const a=new Float32Array(g.attributes.position.count*3).fill(.42);g.setAttribute('color',new T.BufferAttribute(a,3))
 compactAttributes(g)
 assert.ok(g.attributes.normal.array instanceof Int8Array);assert.ok(g.attributes.color.array instanceof Uint8Array)
 assert.ok(g.attributes.color.normalized);assert.ok(Math.abs(g.attributes.color.getX(0)-.42)<=1/255)
 assert.deepEqual(g.attributes.position.array,positions)
 compactAttributes(g);assert.ok(g.attributes.normal.array instanceof Int8Array)
})
test('far tree crossed-card impostor uses four triangles and original normalized height',()=>{
 const g=treeImpostorGeometry();assert.equal(g.attributes.position.count,12);g.computeBoundingBox();assert.equal(g.boundingBox.min.y,0);assert.equal(g.boundingBox.max.y,1)
})
test('wall occlusion requires every bounding-box corner behind one opaque wall',()=>{
 const eye=new T.Vector3(0,2,0),w={ax:-4,az:5,bx:4,bz:5,bottom:0,top:6},box=(a,b)=>new T.Box3(new T.Vector3(...a),new T.Vector3(...b))
 assert.equal(wallOccludes(box([-1,1,9],[1,3,11]),eye,w),true)
 assert.equal(wallOccludes(box([-12,1,9],[12,3,11]),eye,w),false)
 assert.equal(wallOccludes(box([-1,1,2],[1,3,4]),eye,w),false)
 assert.equal(wallOccludes(box([-1,1,9],[1,20,11]),eye,w),false)
})
test('batch compatible static geometry without merging distinct materials or instances',()=>{
 const group=new T.Group(),m=new T.MeshBasicMaterial(),a=new T.Mesh(new T.PlaneGeometry(),m),b=new T.Mesh(new T.PlaneGeometry(),m)
 a.geometry.clearGroups();b.geometry.clearGroups();group.add(a,b,new T.InstancedMesh(new T.BoxGeometry(),m,1))
 assert.equal(batchStaticMeshes(group),1);assert.equal(group.children.length,2)
 const batched=group.children.find(o=>o.name.startsWith('mobile-batched'));assert.equal(batched.geometry.attributes.position.count,8)
})
test('sector frustum culling never mutates its obstacles and recovers when view turns',()=>{
 const group=new T.Group(),obstacles=[{x:0,z:10,r:1}];group.userData.obstacles=obstacles
 const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());mesh.position.z=10;group.add(mesh)
 const c=new MobileVisibility();c.add(group)
 const camera=new T.PerspectiveCamera(60,1,.1,100);camera.lookAt(0,0,-1);c.update(camera);assert.equal(group.visible,false)
 c.restore();assert.equal(group.visible,true);camera.lookAt(0,0,1);c.update(camera);assert.equal(group.visible,true);assert.equal(group.userData.obstacles,obstacles)
 c.remove(group)
})

import {readFileSync} from 'node:fs'
import {SpatialIndex} from '../src/world.ts'
import {buildTile,disposeTile} from '../src/geometry.ts'
test('measured woodland geometry: mobile near and far are cheaper while mapped tree data remain unchanged',()=>{
 const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),manifest=JSON.parse(read('manifest.json')),w=manifest.overview,t=w.terrain,raw=read('terrain-height.bin')
 t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
 const p=w.districtStops.find(s=>s.kind==='woodland').point,desc=manifest.tiles.find(d=>p[0]>=d.cellBounds[0]&&p[0]<d.cellBounds[2]&&p[1]>=d.cellBounds[1]&&p[1]<d.cellBounds[3]),tile=JSON.parse(read(desc.id+'.json'))
 const mat=new T.MeshStandardMaterial(),ms=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane','displayGlass','grass','glass','frame','door','metal','lamp','litGlass','foliage','bark','leafCards','treeContact','canopyLeaves','needleLeaves','mobileBroadTree','mobileNeedleTree','mobileCanopy','mobileSpruce'].map(k=>[k,mat]))
 const index=new SpatialIndex(w.buildings),groups=[buildTile(w,tile,ms,index,'near'),buildTile(w,tile,ms,index,'near',true),buildTile(w,tile,ms,index,'far'),buildTile(w,tile,ms,index,'far',true)]
 const metrics=groups.map(g=>{let triangles=0,calls=0;g.traverse(o=>{if(o instanceof T.Mesh){const n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;triangles+=n*(o instanceof T.InstancedMesh?o.count:1);calls++}});return {triangles:Math.round(triangles),calls}})
 console.log('Woodland tile',desc.id,'trees',tile.trees.length,'desktop-near/mobile-near/desktop-far/mobile-far',metrics)
 assert.ok(metrics[1].triangles<metrics[0].triangles*.65);assert.ok(metrics[3].triangles<metrics[2].triangles)
 assert.ok(!groups[1].getObjectByName('fidelity-broadleaf-shells'));assert.ok(groups[1].getObjectByName('mobile-leafy-crown-volumes'));assert.ok(groups[1].getObjectByName('mobile-spruce-bough-volumes'));assert.equal(groups[0].userData.obstacles.length,groups[1].userData.obstacles.length)
 for(const g of groups)disposeTile(g,ms);mat.dispose()
})
