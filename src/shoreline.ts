import * as T from 'three'
import {type Overview,distSegment,ground,seeded,featureSeed,SpatialIndex,RoadIndex} from './world.ts'
import {TOWN_TILE_SIZE,type TilePayload,type Lod} from './tiles.ts'
type Reed={x:number;z:number;height:number;angle:number;scale:number;tint:number}
const cache=new WeakMap<Overview,Map<string,Reed[]>>()
const cellKey=(w:Overview,x:number,z:number)=>Math.floor((x-w.bounds[0])/TOWN_TILE_SIZE)+','+Math.floor((z-w.bounds[1])/TOWN_TILE_SIZE)
/** Sample only original water boundaries, not the artificial clipped tile borders. */
function candidates(w:Overview){
 const old=cache.get(w);if(old)return old
 const bins=new Map<string,Reed[]>(),water=new SpatialIndex(w.water)
 for(const f of w.water){
  const points=f.points;if(points.length<3)continue
  const sign=Math.sign(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1]},0));if(!sign)continue
  let distance=0
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)continue
   // Continuous spacing through vertices, with deterministic land-side variation.
   for(let t=6-distance;t<len;t+=6){
    const ax=a[0]+dx*t/len,az=a[1]+dz*t/len,r=seeded(featureSeed(ax,az,2907)),offset=1.1+r()*1.6
    const x=ax+sign*dz/len*offset,z=az-sign*dx/len*offset
    if(x<w.bounds[0]||x>=w.bounds[2]||z<w.bounds[1]||z>=w.bounds[3]||water.blocked(x,z,.55))continue
    const p={x,z,height:.45+r()*.52,angle:r()*Math.PI*2,scale:.7+r()*.5,tint:r()}
    const k=cellKey(w,x,z),list=bins.get(k)??[];list.push(p);bins.set(k,list)
   }
   distance=(distance+len)%6
  }
 }
 cache.set(w,bins);return bins
}
export function planShoreline(w:Overview,tile:TilePayload,lod:Lod,buildings:SpatialIndex,roads:RoadIndex){
 if(lod==='far'||!tile.cellBounds)return []
 const [x0,z0,x1,z1]=tile.cellBounds,cap=lod==='near'?90:40,valid:Reed[]=[]
 const list=candidates(w).get(cellKey(w,x0+.01,z0+.01))??[]
 for(const p of list){
  const {x,z}=p;if(x<x0||x>=x1||z<z0||z>=z1||roads.clearance(x,z,8)<2.1||buildings.blocked(x,z,.6)||(tile.rails??[]).some(line=>line.slice(1).some((b,i)=>distSegment(x,z,line[i],b)<2.1))||tile.trees.some(t=>Math.hypot(x-t[0],z-t[1])<.9))continue
  const g=(a:number,b:number)=>ground(w.terrain,a,b),y=g(x,z);if(!Number.isFinite(y)||Math.abs(g(x+1,z)-g(x-1,z))>.9||Math.abs(g(x,z+1)-g(x,z-1))>.9)continue
  valid.push(p)
 }
 // Evenly distribute the capped detail along long shorelines.
 if(valid.length<=cap)return valid
 return Array.from({length:cap},(_,i)=>valid[Math.floor(i*valid.length/cap)])
}
export function buildShoreline(w:Overview,tile:TilePayload,lod:Lod,buildings:SpatialIndex,roads:RoadIndex){
 const layer=new T.Group();layer.name='Inferred land-side reeds'
 const reeds=planShoreline(w,tile,lod,buildings,roads);if(!reeds.length)return layer
 const verts:number[]=[]
 // A small original tuft, 5 angled leaf pairs, no alpha textures or additional models.
 for(let i=0;i<5;i++){
  const angle=i*2.399,dx=Math.cos(angle),dz=Math.sin(angle),r=.10+i*.018,h=.68+i*.08
  const base=[dx*r,0,dz*r],mid=[dx*.28,h*.54,dz*.28],tip=[dx*.42,h,dz*.42],w=.044
  const left=[mid[0]-dz*w,mid[1],mid[2]+dx*w],right=[mid[0]+dz*w,mid[1],mid[2]-dx*w]
  verts.push(...base,...left,...right,...left,...tip,...right)
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));geometry.computeVertexNormals()
 const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.96}),mesh=new T.InstancedMesh(geometry,material,reeds.length),obj=new T.Object3D(),color=new T.Color()
 reeds.forEach((p,i)=>{obj.position.set(p.x,ground(w.terrain,p.x,p.z)+.02,p.z);obj.rotation.set(0,p.angle,0);obj.scale.set(p.scale,p.height,p.scale);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,color.setHSL(.16+p.tint*.09,.24+p.tint*.18,.30+p.tint*.12))})
 mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.receiveShadow=true;layer.add(mesh);return layer
}
