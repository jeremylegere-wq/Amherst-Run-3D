import type {ResidentialPlot,BlockVisit} from './residential-blocks.ts'
import type {SignatureVisit} from './signature-residences.ts'
import type {TownscapeStudy,ResidentialStudy} from './townscape.ts'
import type {DistrictField,DistrictStop} from './districts.ts'
import * as THREE from 'three'
export type Point = [number, number]
export type Poly = { points: Point[]; name?: string }
export type Road = Poly & { type: string; width: number; surface?: string; bridge?: number; lanes?: number }
export type Footprint = Poly & { height:number; landmark?:string; tower:boolean; steeple:string; lidar:boolean; buildingType?:string; amenity?:string }
export type Building = Footprint & { roof: string; roofHeight: number; ridgeAcross: boolean; material: string; color?: number[]|null; roofColor?: number[]|null; storeys?:number|null; sourceMaterial?:string }
export type Terrain = { x:number; z:number; step:number; nx:number; nz:number; heights:ArrayLike<number>; unit?:number; woodland?:ArrayLike<number> }
export type World = { version:number; source:{ repository:string; commit:string; origin:Point; center:Point; attribution:string; elevation:string; trees:string; buildingHeights:string; licence:string }; bounds:[number,number,number,number]; spawn:Point; terrain:Terrain; roads:Road[]; buildings:Building[]; parks:Poly[]; parking:Poly[]; water:Poly[]; rails:Point[][]; trees:[number,number,number][]; landmarks:{name:string;kind:string;x:number;z:number;h?:number;blade?:number;phase?:number;heading?:number}[];marks?:MapMark[];parkVisits?:ParkVisit[];districtField?:DistrictField;districtStops?:DistrictStop[];townscapeStudies?:TownscapeStudy[];residentialStudy?:ResidentialStudy|null;signatureVisits?:SignatureVisit[];residentialPlots?:ResidentialPlot[];blockVisits?:BlockVisit[];parkPaths?:{park:string;a:Point;b:Point;width:number;surface:'paved'|'gravel'}[] }
export type Overview = Omit<World,'buildings'|'trees'> & {buildings:Footprint[]}
export type Tree = World['trees'][number]
export type MapMark={kind:'crossing'|'stop'|'signal'|'rail_crossing';x:number;z:number;style?:string}
export type ParkVisit={name:string;point:Point;focus:Point}
export function ground(t:Terrain,x:number,z:number):number {
 const fx=THREE.MathUtils.clamp((x-t.x)/t.step,0,t.nx-1), fz=THREE.MathUtils.clamp((z-t.z)/t.step,0,t.nz-1)
 const i=Math.floor(fx),j=Math.floor(fz),i1=Math.min(i+1,t.nx-1),j1=Math.min(j+1,t.nz-1)
 if(t.unit!==undefined){const u=fx-i,v=fz-j,a=t.heights[j*t.nx+i],b=t.heights[j*t.nx+i1],c=t.heights[j1*t.nx+i],d=t.heights[j1*t.nx+i1];return t.unit*(u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v))}
 return THREE.MathUtils.lerp(THREE.MathUtils.lerp(t.heights[j*t.nx+i],t.heights[j*t.nx+i1],fx-i),THREE.MathUtils.lerp(t.heights[j1*t.nx+i],t.heights[j1*t.nx+i1],fx-i),fz-j)
}
export function center(p:Point[]):Point {return [p.reduce((s,v)=>s+v[0],0)/p.length,p.reduce((s,v)=>s+v[1],0)/p.length]}
export function distSegment(x:number,z:number,a:Point,b:Point){const dx=b[0]-a[0],dz=b[1]-a[1],t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)}
export function inPolygon(x:number,z:number,p:Point[]){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!=(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])yes=!yes;return yes}
export class SpatialIndex {
 private cells = new Map<string,Poly[]>()
 constructor(buildings:Poly[]) {
  for(const b of buildings){const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1]);for(let x=Math.floor((Math.min(...xs)-1)/32);x<=Math.floor((Math.max(...xs)+1)/32);x++)for(let z=Math.floor((Math.min(...zs)-1)/32);z<=Math.floor((Math.max(...zs)+1)/32);z++){const k=x+','+z;const a=this.cells.get(k)||[];a.push(b);this.cells.set(k,a)}}
 }
 blocked(x:number,z:number,r=.28){for(const b of this.cells.get(Math.floor(x/32)+','+Math.floor(z/32))||[]){if(inPolygon(x,z,b.points))return true;for(let j=0;j<b.points.length;j++)if(distSegment(x,z,b.points[j],b.points[(j+1)%b.points.length])<r)return true}return false}
}
export function seeded(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export async function loadWorld():Promise<World>{const r=await fetch(new URL('world/downtown.json',location.href));if(!r.ok)throw Error('World data unavailable: '+r.status);const w:World=await r.json();if(w.version!==1||w.terrain.heights.length!==w.terrain.nx*w.terrain.nz)throw Error('Invalid world data');return w}

/** Estimate the street-facing edge from named roads and the measured footprint. */
export function streetEdge(b:Footprint,world:Pick<World,'roads'>):number{
 const target=b.name==='County Museum'?'Church St':b.name==='Armoury'?'Acadia St':b.name==="Dayle's Dept. Store"?'Victoria St E':undefined
 const preferred=target&&world.roads.some(r=>r.name===target)?target:undefined
 const scores=b.points.map((a,i)=>{const c=b.points[(i+1)%b.points.length],x=(a[0]+c[0])/2,z=(a[1]+c[1])/2,len=Math.hypot(c[0]-a[0],c[1]-a[1]);if(len<4)return Infinity
  let nearest=Infinity;for(const r of world.roads){if(!r.name||preferred&&r.name!==preferred)continue;for(let j=1;j<r.points.length;j++)nearest=Math.min(nearest,distSegment(x,z,r.points[j-1],r.points[j]))}return nearest-Math.min(len,25)*.16
 })
 return scores.indexOf(Math.min(...scores))
}
export function landmarkView(b:Footprint,world:Overview,index:SpatialIndex){
 const p=b.points,area=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0),sign=area>0?1:-1,front=streetEdge(b,world)
 const edges=[front,...p.map((_,i)=>i).filter(i=>i!==front)]
 for(const i of edges){const a=p[i],c=p[(i+1)%p.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<4)continue
  const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,nx=dz/len*sign,nz=-dx/len*sign
  const silhouette=b.height+(b.tower?10:b.steeple==='twin'?7:b.steeple==='turret'?5:0)
  for(const d of [Math.max(22,Math.min(58,Math.max(silhouette*1.8,len*.69))),38,30,22,17,12,8]){
   const x=mx+nx*d,z=mz+nz*d;if(x<world.bounds[0]+2||x>world.bounds[2]-2||z<world.bounds[1]+2||z>world.bounds[3]-2)continue
   let clear=true;for(let t=1;t<=d;t+=1.5){if(index.blocked(mx+nx*t,mz+nz*t,.35)){clear=false;break}}
   if(clear&&!index.blocked(x,z))return {x,z,yaw:Math.atan2(x-mx,z-mz),pitch:Math.min(.32,Math.atan2(Math.max(2,silhouette*.40-1.7),d))}
  }
 }
 return null
}

/** Stable per-feature randomness: LOD changes and tile load order cannot change colour. */
export function featureSeed(x:number,z:number,salt=0){return (Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)^salt)>>>0}
export function renderableTree(tree:Tree,index:SpatialIndex,roads:Road[]){const [x,z]=tree;return !index.blocked(x,z,1.1)&&!roads.some(rd=>rd.points.slice(1).some((p,i)=>distSegment(x,z,rd.points[i],p)<(rd.width||6)/2+.25))}

// Spatial bins use subdivided segment bounds, so rural surveys never require a scan of every road per tree.
export class RoadIndex {
 private cells=new Map<string,{a:Point;b:Point;road:Road}[]>()
 constructor(roads:Road[]){
  for(const road of roads)for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i],pad=(road.width||6)/2+.25
   const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/48))
   for(let j=0;j<n;j++){
    const p:Point=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n],q:Point=[a[0]+(b[0]-a[0])*(j+1)/n,a[1]+(b[1]-a[1])*(j+1)/n]
    for(let x=Math.floor((Math.min(p[0],q[0])-pad)/64);x<=Math.floor((Math.max(p[0],q[0])+pad)/64);x++)for(let z=Math.floor((Math.min(p[1],q[1])-pad)/64);z<=Math.floor((Math.max(p[1],q[1])+pad)/64);z++){
     const k=x+','+z,cell=this.cells.get(k)||[];cell.push({a:p,b:q,road});this.cells.set(k,cell)
    }
   }
  }
 }
 blocked(x:number,z:number){return (this.cells.get(Math.floor(x/64)+','+Math.floor(z/64))||[]).some(s=>distSegment(x,z,s.a,s.b)<(s.road.width||6)/2+.25)}
 private *nearby(x:number,z:number,radius:number){for(let i=Math.floor((x-radius)/64);i<=Math.floor((x+radius)/64);i++)for(let j=Math.floor((z-radius)/64);j<=Math.floor((z+radius)/64);j++)yield* this.cells.get(i+','+j)||[]}
 nearest(x:number,z:number,radius=110){let distance=radius,name='';for(const s of this.nearby(x,z,radius)){if(!s.road.name)continue;const d=distSegment(x,z,s.a,s.b);if(d<distance){distance=d;name=s.road.name}}return name}
 distance(x:number,z:number,radius=100,namedOnly=false){let d=radius;for(const s of this.nearby(x,z,radius)){if(namedOnly&&!s.road.name)continue;d=Math.min(d,distSegment(x,z,s.a,s.b))}return d}
 /** Project onto the nearest named, paved non-bridge road section. */
 project(x:number,z:number,radius=24){
  let best:{road:Road;point:Point;tangent:Point;distance:number}|null=null
  for(const s of this.nearby(x,z,radius)){
   if(!s.road.name||s.road.bridge||s.road.type==='lane'||s.road.surface==='gravel')continue
   const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l=Math.hypot(dx,dz);if(l<.001)continue
   const f=THREE.MathUtils.clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/(l*l),0,1),q:Point=[s.a[0]+f*dx,s.a[1]+f*dz],d=Math.hypot(x-q[0],z-q[1])
   if(d<=radius&&(!best||d<best.distance))best={road:s.road,point:q,tangent:[dx/l,dz/l],distance:d}
  }
  return best
 }
 clearance(x:number,z:number,radius=20){let d=radius;for(const s of this.nearby(x,z,radius))d=Math.min(d,distSegment(x,z,s.a,s.b)-(s.road.width||6)/2);return d}
}
