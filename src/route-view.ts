import * as T from 'three'
import {pointAlong,type Journey} from './routes.ts'
import type {Point} from './world.ts'
/** Bounded original ground arrows, visible only for the current guided leg. */
export class RouteArrows {
 readonly mesh:T.InstancedMesh;private key=''
 constructor(){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.95,0,1.15,0,0,-1.1,.95,0,1.15,-.47,0,1.15,0,0,.15,.47,0,1.15],3));g.computeVertexNormals()
  const mat=new T.MeshBasicMaterial({color:0xffd587,side:T.DoubleSide,transparent:true,opacity:.80,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  this.mesh=new T.InstancedMesh(g,mat,7);this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.name='exploration-route-arrows';this.mesh.renderOrder=4
 }
 update(j:Journey,p:Point,ground:(x:number,z:number)=>number,visible:boolean){
  const r=j.route,along=j.progress?.along??0,start=Math.ceil((along+5)/11)*11,k=visible&&r&&j.status==='active'?j.target?.id+':'+r.start.join(',')+':'+r.end.join(',')+':'+start:''
  if(k===this.key)return false;this.key=k;this.mesh.count=0
  if(!k||!r)return true
  const d=new T.Object3D()
  for(let s=start;s<r.length-1&&this.mesh.count<7;s+=11){const a=pointAlong(r,s),b=pointAlong(r,Math.min(r.length,s+3));if(Math.hypot(a[0]-p[0],a[1]-p[1])>100)continue;d.position.set(a[0],ground(...a)+.48,a[1]);d.rotation.y=Math.atan2(a[0]-b[0],a[1]-b[1]);d.updateMatrix();this.mesh.setMatrixAt(this.mesh.count++,d.matrix)}
  this.mesh.instanceMatrix.needsUpdate=true;return true
 }
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose()}
}
