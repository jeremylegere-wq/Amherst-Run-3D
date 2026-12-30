import {plotSurfaceIndex} from './residential-blocks.ts'
import * as T from 'three'
import {ground,featureSeed,seeded,SpatialIndex,RoadIndex,distSegment,type Point,type Overview} from './world.ts'
import {woodlandAt} from './landscape.ts'
import type {RenderQuality} from './quality.ts'
export const GRASS_LIMIT=6200
export type GrassTuft={x:number;z:number;y:number;height:number;width:number;angle:number;color:[number,number,number]}
export type GroundClearance={roads:RoadIndex;buildings:SpatialIndex;surfaces:SpatialIndex;yards?:SpatialIndex;lawns?:SpatialIndex;rails:Point[][];paths:Overview['parkPaths']}
export function groundClearance(w:Overview):GroundClearance{return {roads:new RoadIndex(w.roads),buildings:new SpatialIndex(w.buildings),surfaces:new SpatialIndex([...w.water,...w.parking]),yards:plotSurfaceIndex(w),lawns:plotSurfaceIndex(w,true),rails:w.rails,paths:w.parkPaths}}
export function planGrass(w:Overview,anchor:Point,quality:RenderQuality,clear:GroundClearance):GrassTuft[]{
 const radius=quality==='ultra'?43:quality==='high'?35:quality==='balanced'?26:18,step=quality==='ultra'?.64:quality==='high'?.76:quality==='balanced'?.93:1.18,tufts:GrassTuft[]=[],nearRadius=quality==='ultra'?12:quality==='high'?10:quality==='balanced'?7:0
 const grids=[{spacing:step,min:nearRadius,max:radius,short:false},{spacing:.33,min:0,max:nearRadius,short:true}]
 for(const grid of grids){if(grid.max<=0)continue;const step=grid.spacing;for(let i=Math.ceil((anchor[0]-grid.max)/step);i<=(anchor[0]+grid.max)/step;i++)for(let j=Math.ceil((anchor[1]-grid.max)/step);j<=(anchor[1]+grid.max)/step;j++){
  const r=seeded(featureSeed(i,j,grid.short?73429:73219)),x=(i+(r()-.5)*.76)*step,z=(j+(r()-.5)*.76)*step,dist=Math.hypot(x-anchor[0],z-anchor[1]);if(dist>grid.max||dist<grid.min||x<w.bounds[0]+1||x>w.bounds[2]-1||z<w.bounds[1]+1||z>w.bounds[3]-1)continue
  if(dist>radius*.6&&r()<(dist/radius-.6)*1.35)continue
  const road=clear.roads.clearance(x,z,12);if(road<1.85||clear.yards?.blocked(x,z,.25)||clear.lawns?.blocked(x,z,.15)||clear.buildings.blocked(x,z,.26)||clear.surfaces.blocked(x,z,.35)||clear.rails.some(l=>l.slice(1).some((b,k)=>distSegment(x,z,l[k],b)<2.65))||clear.paths?.some(p=>distSegment(x,z,p.a,p.b)<p.width/2+.38))continue
  const wood=!!woodlandAt(w.terrain,x,z),verge=road<5,h=grid.short?(.065+r()*.10):(verge?.14:wood?.19:.11)+r()*(verge?.16:wood?.22:.13),t=r(),tone:[number,number,number]=wood?[.13+t*.11,.24+t*.17,.09+t*.055]:[.18+t*.13,.30+t*.18,.11+t*.075]
  tufts.push({x,z,y:ground(w.terrain,x,z)+.035,height:h,width:grid.short?.24+r()*.14:.28+r()*.22,angle:r()*Math.PI*2,color:tone})
 }}
 // Deterministic nearest selection when the high-density patch reaches its hard budget.
 if(tufts.length>GRASS_LIMIT){tufts.sort((a,b)=>Math.hypot(a.x-anchor[0],a.z-anchor[1])-Math.hypot(b.x-anchor[0],b.z-anchor[1]));tufts.length=GRASS_LIMIT}
 return tufts
}
export function grassGeometry(blades=9){
 const pos:number[]=[],col:number[]=[],r=seeded(80271)
 for(let i=0;i<blades;i++){const a=i*2.39996,radius=.07+r()*.29,x=Math.cos(a)*radius,z=Math.sin(a)*radius,h=.47+r()*.53,lean=.20+r()*.30,width=.026+r()*.032,u=Math.cos(a),v=Math.sin(a)
  const base=[x,0,z],mid=[x+u*lean*.40,h*.64,z+v*lean*.4],tip=[x+u*lean,h,z+v*lean],w=[-v*width,0,u*width],verts=[[base[0]+w[0],0,base[2]+w[2]],[base[0]-w[0],0,base[2]-w[2]],[mid[0]-w[0]*.54,mid[1],mid[2]-w[2]*.54],[mid[0]+w[0]*.54,mid[1],mid[2]+w[2]*.54],tip]
  for(const k of [0,1,2,0,2,3,3,2,4]){pos.push(...verts[k]);const b=k<2?.45:k<4?.79:1.16;col.push(b,b,b*.92)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();g.computeBoundingSphere();return g
}
/** Camera-local original geometry, independent of geographic sector ownership or physics. */
export class GroundDetail{
 readonly mesh:T.InstancedMesh
 private clear:GroundClearance
 private key=''
 private time={value:0};private wind={value:.3}
 private w:Overview
 private mobile:boolean
 constructor(w:Overview,mobile=false){this.w=w;this.mobile=mobile;
  this.clear=groundClearance(w);const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94})
  mat.onBeforeCompile=s=>{s.uniforms.grassTime=this.time;s.uniforms.grassWind=this.wind;s.vertexShader='uniform float grassTime; uniform float grassWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
   vec2 anchor=instanceMatrix[3].xz;
   float phase=dot(anchor,vec2(.19,.23));transformed.x+=sin(grassTime*1.9+phase)*.18*grassWind*position.y*position.y;
  #endif`)};mat.customProgramCacheKey=()=> 'amherst-fidelity-grass-v1'
  this.mesh=new T.InstancedMesh(grassGeometry(mobile?3:9),mat,mobile?720:GRASS_LIMIT);this.mesh.name='fidelity-ground-detail';this.mesh.count=0;this.mesh.receiveShadow=true;this.mesh.castShadow=false;this.mesh.frustumCulled=false
 }
 update(x:number,z:number,altitude:number,quality:RenderQuality,enabled:boolean,time:number,wind:number){
  this.mesh.visible=enabled&&altitude<42;this.time.value=time;this.wind.value=wind;if(!this.mesh.visible)return false
  const anchor:Point=[Math.floor(x/8)*8+4,Math.floor(z/8)*8+4],key=anchor.join(',')+':'+quality;if(key===this.key)return false;this.key=key
  const detail=planGrass(this.w,anchor,this.mobile?(quality==='economy'?'economy':'balanced'):quality,this.clear),o=new T.Object3D()
  if(this.mobile&&detail.length>720){detail.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));detail.length=720}
  this.mesh.count=detail.length;detail.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.scale.set(p.width,p.height,p.width);o.rotation.y=p.angle;o.updateMatrix();this.mesh.setMatrixAt(i,o.matrix);this.mesh.setColorAt(i,new T.Color().setRGB(...p.color))});this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;return true
 }
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();this.mesh.dispose()}
}
