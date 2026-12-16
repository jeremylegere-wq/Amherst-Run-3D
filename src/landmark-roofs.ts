import * as T from 'three'
import {distSegment,inPolygon,type Point,type Building} from './world.ts'

export type RoofVertex=[number,number,number]
export type RoofTriangle=[RoofVertex,RoofVertex,RoofVertex]
export type RoofSpec={rise:number;shape:'hip'|'gable'|'cross'}
/** A continuous metre-space roof over a measured polygon. No rectangular bounding-box fill.
 * Shared tessellation along every earcut edge avoids cracks across concave building wings.
 * The distance field is an architectural interpretation, not a survey of the roof planes.
 */
export function footprintRoof(points:Point[],eave:number,spec:RoofSpec,detail=12):RoofTriangle[]{
 if(points.length<3||spec.rise<=0)return []
 const tris=T.ShapeUtils.triangulateShape(points.map(p=>new T.Vector2(...p)),[])
 if(!tris.length)return []
 const winding=Math.sign(points.reduce((v,a,i)=>{const b=points[(i+1)%points.length];return v+a[0]*b[1]-a[1]*b[0]},0))
 if(!winding)return []
 const edges=points.map((a,i)=>[a,points[(i+1)%points.length]] as [Point,Point])
 // Roof profile uses all true outline edges, including recesses. Longest edge defines the main ridge axis.
 const longest=edges.slice().sort((a,b)=>Math.hypot(b[1][0]-b[0][0],b[1][1]-b[0][1])-Math.hypot(a[1][0]-a[0][0],a[1][1]-a[0][1]))[0]
 const dx=longest[1][0]-longest[0][0],dz=longest[1][1]-longest[0][1],len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len
 const field=(p:Point)=>Math.min(...edges.map(([a,b])=>{
  const d=distSegment(p[0],p[1],a,b),ex=b[0]-a[0],ez=b[1]-a[1],l=Math.hypot(ex,ez)||1
  // Steeper end planes produce long continuous ridges while preserving the boundary eave.
  const parallel=Math.abs((ex*ux+ez*uz)/l)
  return d*(spec.shape==='gable'?1+2.6*(1-parallel):spec.shape==='cross'?1+.65*(1-parallel):1)
 }))
 const n=Math.max(2,Math.min(20,Math.round(detail))),raw:[Point,Point,Point][]=[],vertices:Point[]=[]
 for(const [i,j,k] of tris){
  const a=points[i],b=points[j],c=points[k],row=(u:number,v:number):Point=>[a[0]+(b[0]-a[0])*u/n+(c[0]-a[0])*v/n,a[1]+(b[1]-a[1])*u/n+(c[1]-a[1])*v/n]
  for(let u=0;u<n;u++)for(let v=0;v<n-u;v++){
   const p=row(u,v),q=row(u+1,v),r=row(u,v+1);raw.push([p,q,r]);vertices.push(p,q,r)
   if(u+v<n-1){const s=row(u+1,v+1);raw.push([q,s,r]);vertices.push(s)}
  }
 }
 // Stable peak between LODs: calculate normalization at the same grid even at low detail.
 let peak=0
 for(const [i,j,k] of tris){const a=points[i],b=points[j],c=points[k];for(let u=0;u<=16;u++)for(let v=0;v<=16-u;v++){const p:Point=[a[0]+(b[0]-a[0])*u/16+(c[0]-a[0])*v/16,a[1]+(b[1]-a[1])*u/16+(c[1]-a[1])*v/16];peak=Math.max(peak,field(p))}}
 const vertex=(p:Point):RoofVertex=>[p[0],eave+spec.rise*Math.min(1,field(p)/Math.max(.001,peak)),p[1]]
 return raw.map(t=>t.map(vertex) as RoofTriangle)
}

/** Find a safe inward anchor for authored roof superstructures. */
export function interiorAnchor(b:Pick<Building,'points'>,a:Point,end:Point,fraction:number,depth:number,radius=0):Point|null{
 const p=b.points,dx=end[0]-a[0],dz=end[1]-a[1],l=Math.hypot(dx,dz);if(l<.01)return null
 const sign=Math.sign(p.reduce((v,a,i)=>{const q=p[(i+1)%p.length];return v+a[0]*q[1]-a[1]*q[0]},0))
 const x=a[0]+dx*fraction,z=a[1]+dz*fraction,ix=-dz/l*sign,iz=dx/l*sign
 for(const d of [depth,depth+1,depth+2,depth+3,depth+4]){
  const q:Point=[x+ix*d,z+iz*d]
  if(inPolygon(...q,p)&&p.every((v,i)=>distSegment(q[0],q[1],v,p[(i+1)%p.length])>=radius-.015))return q
 }
 return null
}
