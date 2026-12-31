import * as T from 'three'
import {ground,RoadIndex,type Overview,type Point,type Road} from './world.ts'
import type {Bounds,Lod,TilePayload} from './tiles.ts'

export const SLEEPER_SPACING=.72
const bin=64
type Station={id:string;point:Point;tangent:Point;ordinal:number}
type Span={id:string;a:Point;b:Point;width:number;name:string;point:Point;tangent:Point;start:boolean;end:boolean}
type Plan={sleepers:Station[];spans:Span[];sleepersByCell:Map<string,Station[]>;spansByCell:Map<string,Span[]>}
const key=(p:Point)=>Math.floor(p[0]/bin)+','+Math.floor(p[1]/bin)
const owns=(p:Point,b:Bounds)=>p[0]>=b[0]&&p[0]<b[2]&&p[1]>=b[1]&&p[1]<b[3]
function add<T extends {point:Point}>(map:Map<string,T[]>,v:T){const k=key(v.point),a=map.get(k)??[];a.push(v);map.set(k,a)}
function query<T extends {point:Point}>(map:Map<string,T[]>,b:Bounds){const out:T[]=[];for(let x=Math.floor(b[0]/bin);x<=Math.floor(b[2]/bin);x++)for(let z=Math.floor(b[1]/bin);z<=Math.floor(b[3]/bin);z++)for(const p of map.get(x+','+z)??[])if(owns(p.point,b))out.push(p);return out}
const move=(p:Point,t:Point,a:number,b=0):Point=>[p[0]+t[0]*a-t[1]*b,p[1]+t[1]*a+t[0]*b]
function segments(points:Point[]){const result:{a:Point;b:Point;t:Point;length:number;offset:number}[]=[];let offset=0
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.001)continue;result.push({a,b,t:[dx/length,dz/length],length,offset});offset+=length}
 return {result,length:offset}
}
/** Station from the unclipped source line, never from individual sector fragments.
 * Skip the complete sleeper footprint wherever it meets a mapped carriageway. */
export function planInfrastructure(rails:Point[][],roads:Road[]):Plan{
 const sleepers:Station[]=[],spans:Span[]=[],sleepersByCell=new Map<string,Station[]>(),spansByCell=new Map<string,Span[]>(),roadIndex=new RoadIndex(roads),seen=new Map<string,Station[]>()
 rails.forEach((line,li)=>{const {result,length}=segments(line);let i=0
  for(let n=0;(n+.5)*SLEEPER_SPACING<length;n++){
   const station=(n+.5)*SLEEPER_SPACING;while(i<result.length-1&&station>=result[i].offset+result[i].length)i++
   const s=result[i],point=move(s.a,s.t,station-s.offset),tangent=s.t
   if([-1.25,0,1.25].some(b=>[-.13,.13].some(a=>roadIndex.clearance(...move(point,tangent,a,b),4)<.20)))continue
   // Close source-line ends or switches can supply overlapping ties: retain the first.
   let duplicate=false;for(let x=Math.floor(point[0]/.36)-1;x<=Math.floor(point[0]/.36)+1;x++)for(let z=Math.floor(point[1]/.36)-1;z<=Math.floor(point[1]/.36)+1;z++)if((seen.get(x+','+z)??[]).some(v=>Math.hypot(v.point[0]-point[0],v.point[1]-point[1])<.36))duplicate=true
   if(duplicate)continue;const v={id:'rail:'+li+':'+n,point,tangent,ordinal:n},k=Math.floor(point[0]/.36)+','+Math.floor(point[1]/.36),list=seen.get(k)??[];list.push(v);seen.set(k,list);sleepers.push(v);add(sleepersByCell,v)
  }
 })
 roads.forEach((road,ri)=>{if(!road.bridge)return;const {result,length}=segments(road.points);if(!length)return
  // Divide globally, with no caps or resets at sector boundaries.
  result.forEach((s,si)=>{const n=Math.ceil(s.length/2.5);for(let k=0;k<n;k++){const a=move(s.a,s.t,s.length*k/n),b=move(s.a,s.t,s.length*(k+1)/n),point=move(a,s.t,s.length/(2*n)),v={id:'bridge:'+ri+':'+si+':'+k,a,b,point,tangent:s.t,width:road.width||6,name:road.name||'Mapped bridge',start:si===0&&k===0,end:si===result.length-1&&k===n-1};spans.push(v);add(spansByCell,v)}})
 })
 return {sleepers,spans,sleepersByCell,spansByCell}
}
const cache=new WeakMap<Overview,Plan>()
export function infrastructureFor(w:Overview){let p=cache.get(w);if(!p){p=planInfrastructure(w.rails,w.roads);cache.set(w,p)}return p}
export function infrastructureIn(p:Plan,b:Bounds,lod:Lod){return {sleepers:lod==='far'?[]:query(p.sleepersByCell,b).filter(s=>lod==='near'||s.ordinal%2===0),spans:query(p.spansByCell,b)}}
type V=[number,number,number]
/** Tiny terrain-relative solid boxes, combined into material batches instead of object per tie. */
class SolidBatch{
 positions:number[]=[];colors:number[]=[]
 quad(a:V,b:V,c:V,d:V,tone:number){for(const v of [a,b,c,a,c,d]){this.positions.push(...v);this.colors.push(tone,tone,tone)}}
 box(p:Point,t:Point,length:number,width:number,bottom:number,top:number,g:(p:Point)=>number,tone=1){
  const corners=[move(p,t,-length/2,-width/2),move(p,t,length/2,-width/2),move(p,t,length/2,width/2),move(p,t,-length/2,width/2)]
  const row=(h:number)=>corners.map(q=>[q[0],g(q)+h,q[1]] as V),u=row(top),l=row(bottom)
  this.quad(u[3],u[2],u[1],u[0],tone);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(l[i],l[j],u[j],u[i],tone*.79)}
 }
 mesh(name:string,color:number,metalness=0){if(!this.positions.length)return null;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({color,vertexColors:true,roughness:metalness ? .58 : .97,metalness,side:T.DoubleSide}));m.name=name;m.receiveShadow=true;return m}
}
export function buildInfrastructure(w:Overview,tile:TilePayload,lod:Lod){
 const group=new T.Group();group.name='transport-infrastructure';if(!tile.cellBounds)return group
 const {sleepers,spans}=infrastructureIn(infrastructureFor(w),tile.cellBounds,lod),ties=new SolidBatch(),fascia=new SolidBatch(),steel=new SolidBatch(),posts=new SolidBatch(),g=(p:Point)=>ground(w.terrain,...p)
 for(const s of sleepers)ties.box(s.point,s.tangent,.24,2.48,.092,.171,g,.74+.23*(.5+.5*Math.sin(s.point[0]*13.72+s.point[1]*5.35)))
 for(const s of spans){const length=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]);for(const side of [-1,1]){
  const edge=move(s.point,s.tangent,0,side*(s.width/2+.18))
  // The road surface remains at the existing terrain-relative height; no inferred suspended decks.
  fascia.box(edge,s.tangent,length,.36,.055,.33,g,.88)
  if(lod==='far')continue
  steel.box(edge,s.tangent,length,.13,.84,.98,g)
  if(lod==='near')steel.box(edge,s.tangent,length,.09,.48,.55,g,.8)
  const start=move(s.a,s.tangent,0,side*(s.width/2+.18));posts.box(start,s.tangent,.16,.16,.33,.98,g)
  if(s.end)posts.box(move(s.b,s.tangent,0,side*(s.width/2+.18)),s.tangent,.16,.16,.33,.98,g)
 }}
 for(const m of [ties.mesh('rail-sleepers',0x665043),fascia.mesh('bridge-edge-plinth',0xb4b1a4),steel.mesh('bridge-guard-rails',0xa5aaab,.42),posts.mesh('bridge-guard-posts',0x696e6d,.24)])if(m)group.add(m)
 group.userData.sleepers=sleepers.length;group.userData.bridgeSections=spans.length
 return group
}
/** A source-linked study on a traversable approach, with an oblique view of the span. */
export function bridgeStudy(roads:Road[],blocked:(x:number,z:number)=>boolean){
 const sorted=roads.filter(r=>r.bridge&&r.name&&r.name!=='Highway 104').map(r=>({r,s:segments(r.points)})).filter(v=>v.s.length>=18).sort((a,b)=>Math.hypot(...a.r.points[0])-Math.hypot(...b.r.points[0]))
 const index=new RoadIndex(roads)
 for(const {r,s} of sorted){const first=s.result[0],last=s.result.at(-1)!;for(const [seg,end] of [[first,false],[last,true]] as const){
  const anchor=end?seg.b:seg.a,focus=move(anchor,seg.t,end?-Math.min(10,s.length/2):Math.min(10,s.length/2))
  for(const d of [9,14,5])for(const side of [1,-1]){const p=move(anchor,seg.t,end?d:-d,side*(r.width/2-.65));if(!blocked(...p)&&index.blocked(...p))return {name:r.name!,point:p,focus}}
 }}
 return null
}

/** Clip a transport surface triangle against the DEM's actual triangular facets.
 * All emitted vertices share a single affine terrain plane, preventing steep ground
 * from poking through a carriageway or rail ribbon between sampled vertices. */
/** Convex strips and disks clip as a whole before triangulation, eliminating redundant
 * interior strip diagonals while keeping every emitted triangle on an original DEM facet. */
export function terrainPolygonFacets(t:Overview['terrain'],polygon:Point[]):[Point,Point,Point][]{
 const fan=(p:Point[]):[Point,Point,Point][]=>{const out:[Point,Point,Point][]=[];for(let k=1;k<p.length-1;k++){const [a,b,c]=[p[0],p[k],p[k+1]];if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-9)out.push([a,b,c])}return out}
 if(polygon.length<3)return []
 const step=t.step,ox=t.x,oz=t.z
 if(t.unit===undefined||!Number.isFinite(step)||step<=0)return fan(polygon)
 const ix=(p:Point)=>Math.floor((p[0]-ox)/step),iz=(p:Point)=>Math.floor((p[1]-oz)/step)
 const x0=Math.min(...polygon.map(ix)),x1=Math.max(...polygon.map(ix)),z0=Math.min(...polygon.map(iz)),z1=Math.max(...polygon.map(iz))
 const diag=(p:Point,x:number,z:number)=>(p[0]-ox-x*step)+(p[1]-oz-z*step)-step
 if(x0===x1&&z0===z1&&(polygon.every(p=>diag(p,x0,z0)<=1e-8)||polygon.every(p=>diag(p,x0,z0)>=-1e-8)))return fan(polygon)
 const clip=(poly:Point[],distance:(p:Point)=>number)=>{const out:Point[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b);if(da>=0)out.push(a);if((da>0&&db<0)||(da<0&&db>0)){const f=da/(da-db);out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f])}}return out}
 const out:[Point,Point,Point][]=[]
 for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
  const x=ox+i*step,z=oz+j*step
  let p:Point[]=polygon;p=clip(p,v=>v[0]-x);p=clip(p,v=>x+step-v[0]);p=clip(p,v=>v[1]-z);p=clip(p,v=>z+step-v[1])
  for(const side of [-1,1]){const f=clip(p,v=>side*diag(v,i,j));out.push(...fan(f))}
 }
 return out
}
export function terrainFacets(t:Overview['terrain'],triangle:[Point,Point,Point]):[Point,Point,Point][]{
 return terrainPolygonFacets(t,triangle)
}
