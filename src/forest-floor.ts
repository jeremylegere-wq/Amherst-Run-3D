import * as T from 'three'
import {featureSeed,seeded,ground,inPolygon,distSegment,SpatialIndex,RoadIndex,type Overview,type Tree} from './world.ts'
import type {TilePayload,Lod} from './tiles.ts'
import {woodlandAt} from './landscape.ts'
import {overlaps,type Obstacle} from './collision.ts'
export const FOREST_FLOOR_LIMIT=88
type Accent={x:number;z:number;radius:number;height:number;kind:'fern'|'sedge';seed:number;woodland:boolean}
type P3=[number,number,number]
/** Small illustrative understory, only adjacent to source trees or woodland and mapped road edges. */
export function planForestFloor(w:Overview,tile:TilePayload,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]):Accent[]{
 const b=tile.cellBounds;if(!b||!tile.roads?.length||!tile.trees.length)return []
 const grid=new Map<string,Tree[]>(),cell=8
 for(const t of tile.trees){const k=Math.floor(t[0]/cell)+','+Math.floor(t[1]/cell),a=grid.get(k)??[];a.push(t);grid.set(k,a)}
 const treesNear=(x:number,z:number)=>{const i=Math.floor(x/cell),j=Math.floor(z/cell),list:Tree[]=[];for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)list.push(...grid.get(a+','+b)??[]);return list}
 const out:Accent[]=[]
 for(let x=Math.ceil(b[0]/6)*6;x<b[2];x+=6)for(let z=Math.ceil(b[1]/6)*6;z<b[3];z+=6){
  const seed=featureSeed(x,z,17123),r=seeded(seed),px=x+(r()-.5)*3.5,pz=z+(r()-.5)*3.5,woodland=!!woodlandAt(w.terrain,px,pz),radius=.38+r()*.30,height=.36+r()*.29
  if(px<b[0]+1.1||px>b[2]-1.1||pz<b[1]+1.1||pz>b[3]-1.1||r()>(woodland?.73:.35))continue
  const c=roads.clearance(px,pz,35);if(c<2.7+radius||c>22||index.blocked(px,pz,radius+.4))continue
  const nearby=treesNear(px,pz);if(!nearby.some(t=>Math.hypot(t[0]-px,t[1]-pz)<8)||nearby.some(t=>Math.hypot(t[0]-px,t[1]-pz)<radius+Math.max(.45,t[2]*.04)))continue
  if([...(tile.parks??[]),...(tile.parking??[]),...(tile.water??[])].some(p=>inPolygon(px,pz,p.points)||p.points.some((a,i)=>distSegment(px,pz,a,p.points[(i+1)%p.points.length])<radius+.4)))continue
  if((tile.rails??[]).some(l=>l.slice(1).some((q,i)=>distSegment(px,pz,l[i],q)<radius+2.3))||props.some(p=>overlaps(p,px,pz,radius+.3)))continue
  const base=ground(w.terrain,px,pz);if(Math.abs(ground(w.terrain,px+.6,pz)-base)>.35||Math.abs(ground(w.terrain,px,pz+.6)-base)>.35)continue
  out.push({x:px,z:pz,radius,height,kind:r()<(woodland?.76:.35)?'fern':'sedge',seed,woodland})
 }
 return out.sort((a,b)=>(a.seed>>>0)-(b.seed>>>0)).slice(0,FOREST_FLOOR_LIMIT)
}
/** A handful of curved fronds with individual geometric leaflets, instanced per cell. */
export function understoryGeometry(kind:'fern'|'sedge',lod:Lod){
 const pos:number[]=[],emit=(a:P3,b:P3,c:P3)=>pos.push(...a,...b,...c),near=lod==='near',count=kind==='fern'?(near?7:4):(near?9:4)
 for(let i=0;i<count;i++){
  const a=i*2.399963,dx=Math.cos(a),dz=Math.sin(a),nx=-dz,nz=dx,reach=.78+(i%3)*.10
  const at=(t:number,side=0):P3=>[dx*reach*t+nx*side,Math.sin(t*Math.PI*.79)*.74+t*.24,dz*reach*t+nz*side]
  if(kind==='sedge'){const base=at(0),m=at(.48),tip=at(1);emit([base[0]-nx*.07,0,base[2]-nz*.07],[m[0]-nx*.045,m[1],m[2]-nz*.045],tip);emit(base,[m[0]+nx*.045,m[1],m[2]+nz*.045],tip);continue}
  const levels=near?5:3
  for(let j=0;j<levels;j++){
   const t=j/levels,q=(j+1)/levels,p=at(t,.02),u=at(t,-.02),v=at(q,-.015),w=at(q,.015);emit(p,u,v);emit(p,v,w)
   const f=t+.14/levels,leaf=.24*(1-f*.78)
   for(const side of [-1,1]){const x=at(f),tip=at(Math.min(1,f+.20),side*leaf),y=at(Math.min(1,f+.16),side*leaf*.24);emit(x,tip,y)}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g
}
export function buildForestFloor(w:Overview,tile:TilePayload,lod:Lod,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]){
 const group=new T.Group();group.name='forest-floor';if(lod==='far')return group
 const plans=planForestFloor(w,tile,index,roads,props).slice(0,lod==='mid'?40:FOREST_FLOOR_LIMIT),o=new T.Object3D()
 for(const kind of ['fern','sedge'] as const){const p=plans.filter(v=>v.kind===kind);if(!p.length)continue
  const geo=understoryGeometry(kind,lod),mat=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide,flatShading:true}),mesh=new T.InstancedMesh(geo,mat,p.length);mesh.name='understory-'+kind;mesh.castShadow=false;mesh.receiveShadow=true
  p.forEach((v,i)=>{const r=seeded(v.seed);o.position.set(v.x,ground(w.terrain,v.x,v.z)+.035,v.z);o.scale.set(v.radius,v.height,v.radius);o.rotation.set(0,r()*6.283,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color().setHSL((v.woodland?.265:.23)+(r()-.5)*.065,.36+r()*.16,.27+r()*.10))})
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh)
 }
 return group
}
