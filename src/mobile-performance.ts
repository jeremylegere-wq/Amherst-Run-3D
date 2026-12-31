import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {distanceToBounds,type TileDescriptor,type Lod,type ViewMode} from './tiles.ts'
import type {RenderQuality} from './quality.ts'
import type {ActivityProfile} from './activity-profile.ts'
import {seeded} from './world.ts'

/** The native wrapper and optional web test URL use exactly the same engine. */
export function isMobileProfile(url:URL,coarse:boolean){return url.searchParams.get('mobile')==='1'||(coarse&&url.searchParams.get('mobile')!=='0')}
export function mobileLod(d:TileDescriptor,x:number,z:number,altitude:number,mode:ViewMode,previous:Lod|null):Lod|null{
 const h=distanceToBounds(d.bounds,x,z),dist=Math.hypot(h,mode==='aerial'?altitude:0)
 if(h>(mode==='aerial'?Math.min(1600,850+altitude*.65):previous?625:525))return null
 if(dist<=(previous==='near'?105:75))return 'near'
 if(dist<=(previous==='near'||previous==='mid'?260:200))return 'mid'
 return 'far'
}
/** Scale an already DPR-adjusted backbuffer to a hard phone-sized pixel budget. */
export function mobilePixelRatio(width:number,height:number,dpr:number,q:RenderQuality){
 const scale=q==='economy'?.72:q==='balanced'?.90:1
 const budget=q==='ultra'?1440*900:q==='high'?1280*720:960*540
 return Math.min(dpr,Math.sqrt(budget/Math.max(width*height,1)))*scale
}
export function mobileActivity(p:ActivityProfile):ActivityProfile{return {...p,cars:Math.min(6,p.cars),people:Math.min(8,p.people),parkPeople:Math.min(3,p.parkPeople),parked:p.parked*.65}}
/** Quantize vertex normals and linear RGB only, keeping exact positions and repeating UVs.
 * Out-of-range colour is retained as float. Shared buffers are processed once per tile. */
export function compactAttributes(g:T.BufferGeometry){
 for(const name of ['normal','color']){
  const a=g.getAttribute(name)
  if(!(a instanceof T.BufferAttribute)||a.normalized||!(a.array instanceof Float32Array)||a.itemSize!==3)continue
  if(name==='normal'){
   if(!a.array.every(v=>Number.isFinite(v)&&Math.abs(v)<=1.00001))continue
   g.setAttribute(name,new T.BufferAttribute(Int8Array.from(a.array,v=>Math.round(Math.max(-1,Math.min(1,v))*127)),3,true))
  }else{
   if(!a.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1))continue
   g.setAttribute(name,new T.BufferAttribute(Uint8Array.from(a.array,v=>Math.round(v*255)),3,true))
  }
 }
}
/** Merge compatible static meshes within one spatial group only. Never merge instancing,
 * transparent/ordered objects, special labels or objects carrying collision metadata. */
export function batchStaticMeshes(group:T.Group){
 const byKey=new Map<string,T.Mesh[]>()
 for(const mesh of [...group.children]){
  if(mesh instanceof T.Group){batchStaticMeshes(mesh);continue}
  if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh||mesh instanceof T.SkinnedMesh||Array.isArray(mesh.material)||mesh.material.transparent||mesh.renderOrder||Object.keys(mesh.userData).length||mesh.geometry.groups.length||mesh.morphTargetInfluences||mesh.name.includes('label')||!mesh.visible)continue
  // Only bake meshes with identity transforms; world-space surfaces share it.
  if(mesh.position.lengthSq()||mesh.quaternion.w!==1||mesh.scale.x!==1||mesh.scale.y!==1||mesh.scale.z!==1)continue
  const attrs=Object.keys(mesh.geometry.attributes).sort().map(n=>{const a=mesh.geometry.getAttribute(n);return n+':'+a.itemSize+':'+a.normalized+':'+a.array.constructor.name}).join(',')
  const key=[mesh.material.uuid,attrs,!!mesh.geometry.index,mesh.castShadow,mesh.receiveShadow].join('|')
  const list=byKey.get(key)??[];list.push(mesh);byKey.set(key,list)
 }
 let saved=0
 for(const list of byKey.values()){
  if(list.length<2)continue
  const geometry=mergeGeometries(list.map(m=>m.geometry));if(!geometry)continue
  geometry.computeBoundingSphere();const first=list[0],mesh=new T.Mesh(geometry,first.material)
  mesh.name='mobile-batched-'+first.name;mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow
  // Some geometry instances can also be referenced elsewhere; disposal is safe only
  // when no other remaining mesh references the original buffer.
  for(const old of list)group.remove(old)
  const others=new Set<T.BufferGeometry>();group.traverse(o=>{if(o instanceof T.Mesh)others.add(o.geometry)})
  for(const g of new Set(list.map(m=>m.geometry)))if(!others.has(g))g.dispose()
  group.add(mesh);saved+=list.length-1
 }
 return saved
}

/** Two crossed cards work without camera-facing matrix updates; 4 triangles per tree. */
export function treeImpostorGeometry(){
 const p:number[]=[],uv:number[]=[],n:number[]=[]
 for(const a of [0,Math.PI/2]){
  const x=Math.cos(a),z=Math.sin(a),verts=[[-x,0,-z],[x,0,z],[x,1,z],[-x,1,-z]]
  for(const i of [0,1,2,0,2,3]){p.push(...verts[i]);uv.push(i===0||i===3?0:1,i<2?0:1);n.push(-z,0,x)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();return g
}
/** Procedurally drawn, atlas-free silhouettes. Alpha cutout avoids sorted transparency. */
export function treeImpostorMaterial(conifer:boolean){
 const c=document.createElement('canvas');c.width=128;c.height=256;const ctx=c.getContext('2d')!,r=seeded(conifer?62913:43120)
 ctx.fillStyle='#776853';ctx.fillRect(61,65,6,191)
 for(let i=0;i<450;i++){
  const y=conifer?22+r()*176:25+r()*138, t=(y-22)/176
  const envelope=conifer?Math.max(3,53*t):Math.max(2,55*Math.sqrt(Math.max(0,1-Math.pow((y-89)/70,2))))
  const x=64+(r()*2-1)*envelope,rad=3+r()*8
  const tone=Math.round(135+r()*90);ctx.fillStyle='rgb('+tone+','+Math.min(255,tone+10)+','+Math.round(tone*.81)+')'
  ctx.beginPath();ctx.ellipse(x,y,rad,rad*(conifer?.66:.88),0,0,Math.PI*2);ctx.fill()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.44})
}
/** Conservative wall occlusion. Entire 3D bounds must be behind one actual opaque wall.
 * No visibility decisions are used for physics, routing or sector ownership. */
export type Occluder={ax:number;az:number;bx:number;bz:number;bottom:number;top:number}
export function wallOccludes(box:T.Box3,eye:T.Vector3,w:Occluder){
 const dx=w.bx-w.ax,dz=w.bz-w.az,len=Math.hypot(dx,dz);if(len<2||w.top-w.bottom<1)return false
 const ex=eye.x-w.ax,ez=eye.z-w.az,side=dx*ez-dz*ex
 if(Math.abs(side)/len<.25)return false
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
  const end=dx*(z-w.az)-dz*(x-w.ax)
  if(end*side>=0)return false
  const t=side/(side-end),ix=eye.x+(x-eye.x)*t,iz=eye.z+(z-eye.z)*t,iy=eye.y+(y-eye.y)*t
  const u=((ix-w.ax)*dx+(iz-w.az)*dz)/len
  if(u<.25||u>len-.25||iy<w.bottom+.25||iy>w.top-.25)return false
 }
 return true
}
/** Divide up to two expensive instanced batches in a dense tile into at most nine
 * spatial batches each. Keep exact matrices/colours and the original shared buffers.
 * This allows Three to reject hidden cells for the camera AND the shadow map. */
export function splitDenseInstances(group:T.Group){
 if((group.userData.buildingCount??0)<35)return 0
 const large:T.InstancedMesh[]=[]
 group.traverse(o=>{if(o instanceof T.InstancedMesh&&o.count>=200&&o.visible&&o.frustumCulled&&!o.morphTexture&&!Array.isArray(o.material)&&!o.material.transparent&&!o.renderOrder&&!Object.keys(o.userData).length)large.push(o)})
 const cost=(o:T.InstancedMesh)=>(o.geometry.index?.count??o.geometry.attributes.position.count)/3*o.count
 large.sort((a,b)=>cost(b)-cost(a));let split=0,added=0
 const pos=new T.Vector3(),matrix=new T.Matrix4(),color=new T.Color()
 for(const mesh of large){
  if(split===2||cost(mesh)<6000)break
  const bounds=new T.Box3()
  for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);bounds.expandByPoint(pos.setFromMatrixPosition(matrix))}
  const w=bounds.max.x-bounds.min.x,h=bounds.max.z-bounds.min.z
  if(Math.max(w,h)<140)continue
  const cells=new Map<number,number[]>(),cell=(p:number,min:number,n:number)=>n<1e-6?0:Math.min(2,Math.max(0,Math.floor(3*(p-min)/n)))
  for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);pos.setFromMatrixPosition(matrix);const k=cell(pos.x,bounds.min.x,w)*3+cell(pos.z,bounds.min.z,h),indices=cells.get(k)??[];indices.push(i);cells.set(k,indices)}
  if(cells.size<3)continue
  const parent=mesh.parent;if(!parent)continue
  for(const [key,indices] of cells){
   const part=new T.InstancedMesh(mesh.geometry,mesh.material,indices.length)
   part.name=(mesh.name||'mobile-instances')+'-cell-'+key;part.position.copy(mesh.position);part.quaternion.copy(mesh.quaternion);part.scale.copy(mesh.scale)
   part.castShadow=mesh.castShadow;part.receiveShadow=mesh.receiveShadow;part.layers.mask=mesh.layers.mask
   for(const [i,j] of indices.entries()){mesh.getMatrixAt(j,matrix);part.setMatrixAt(i,matrix);if(mesh.instanceColor){mesh.getColorAt(j,color);part.setColorAt(i,color)}}
   part.computeBoundingBox();part.computeBoundingSphere();part.instanceMatrix.needsUpdate=true;if(part.instanceColor)part.instanceColor.needsUpdate=true
   parent.add(part)
  }
  parent.remove(mesh);mesh.dispose();split++;added+=cells.size-1
 }
 return added
}
type Candidate={mesh:T.Mesh;bounds:T.Box3}
type TileVisibility={bounds:T.Box3;occluders:Occluder[];candidates:Candidate[]}
export class MobileVisibility{
 private tiles=new Map<T.Group,TileVisibility>()
 private frustum=new T.Frustum();private shadowFrustum=new T.Frustum();private projection=new T.Matrix4();private size=new T.Vector3()
 private lastEye=new T.Vector3(Infinity,Infinity,Infinity)
 private nearby:Occluder[]=[]
 add(group:T.Group){
  batchStaticMeshes(group);group.userData.mobileSpatialBatches=splitDenseInstances(group);group.updateMatrixWorld(true)
  const bounds=new T.Box3(),candidates:Candidate[]=[],geometries=new Set<T.BufferGeometry>()
  group.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   if(!geometries.has(o.geometry)){geometries.add(o.geometry);compactAttributes(o.geometry)}
   const b=new T.Box3().setFromObject(o);if(b.isEmpty())return
   b.expandByScalar(.35);bounds.union(b)
   // Only compact props, never roads, walls, terrain or sky. Clustered boxes may be
   // culled by the renderer's own bounding sphere even when too large for wall occlusion.
   b.getSize(this.size)
   if(o.visible&&this.size.length()<35&&o.frustumCulled&&!o.name.startsWith('surface-')&&o.name!=='terrain')candidates.push({mesh:o,bounds:b})
  })
  this.tiles.set(group,{bounds,occluders:group.userData.mobileOccluders??[],candidates});this.lastEye.set(Infinity,Infinity,Infinity)
 }
 remove(group:T.Group){this.tiles.delete(group);this.lastEye.set(Infinity,Infinity,Infinity)}
 /** Full restoration for external callers. Production shadow-aware update keeps
  * any caster intersecting the actual light frustum, even behind the camera. */
 restore(){for(const [group,tile] of this.tiles){group.visible=true;for(const c of tile.candidates)c.mesh.visible=true}return {culled:0,occluded:0,shadowRetained:0}}
 update(camera:T.PerspectiveCamera,shadowCamera?:T.Camera){
  camera.updateMatrixWorld(true);this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  if(shadowCamera){shadowCamera.updateMatrixWorld(true);this.shadowFrustum.setFromProjectionMatrix(this.projection.multiplyMatrices(shadowCamera.projectionMatrix,shadowCamera.matrixWorldInverse))}
  const eye=camera.position
  if(this.lastEye.distanceToSquared(eye)>.0625||!Number.isFinite(this.lastEye.x)){
   this.nearby=[]
   for(const {occluders} of this.tiles.values())for(const w of occluders){const dx=w.bx-w.ax,dz=w.bz-w.az,f=Math.max(0,Math.min(1,((eye.x-w.ax)*dx+(eye.z-w.az)*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(eye.x-w.ax-dx*f,eye.z-w.az-dz*f)<65.5)this.nearby.push(w)}
   this.lastEye.copy(eye)
  }
  let culled=0,occluded=0,shadowRetained=0
  for(const [group,tile] of this.tiles){
   const visible=this.frustum.intersectsBox(tile.bounds),light=!!shadowCamera&&this.shadowFrustum.intersectsBox(tile.bounds)
   group.visible=visible||light
   if(!group.visible){culled++;continue}
   if(!visible&&light)shadowRetained++
   for(const c of tile.candidates){
    const inView=this.frustum.intersectsBox(c.bounds),caster=!!shadowCamera&&c.mesh.castShadow&&this.shadowFrustum.intersectsBox(c.bounds)
    const blocked=inView&&!caster&&this.nearby.some(w=>wallOccludes(c.bounds,eye,w))
    c.mesh.visible=caster||(inView&&!blocked)
    if(blocked)occluded++
   }
  }
  return {culled,occluded,shadowRetained}
 }
}
