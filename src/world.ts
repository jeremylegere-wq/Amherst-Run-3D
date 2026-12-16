import * as THREE from 'three'
export type Point = [number, number]
export type Poly = { points: Point[]; name?: string }
export type Road = Poly & { type: string; width: number; surface?: string; bridge?: number; lanes?: number }
export type Footprint = Poly & { height:number; landmark?:string; tower:boolean; steeple:string; lidar:boolean }
export type Building = Footprint & { roof: string; roofHeight: number; ridgeAcross: boolean; material: string; color?: number[]|null; roofColor?: number[]|null; storeys?:number|null }
export type Terrain = { x:number; z:number; step:number; nx:number; nz:number; heights:number[] }
export type World = { version:number; source:{ repository:string; commit:string; origin:Point; center:Point; attribution:string; elevation:string; trees:string; buildingHeights:string; licence:string }; bounds:[number,number,number,number]; spawn:Point; terrain:Terrain; roads:Road[]; buildings:Building[]; parks:Poly[]; parking:Poly[]; water:Poly[]; rails:Point[][]; trees:[number,number,number][]; landmarks:{name:string;kind:string;x:number;z:number}[] }
export type Overview = Omit<World,'buildings'|'trees'> & {buildings:Footprint[]}
export type Tree = World['trees'][number]
export function ground(t:Terrain,x:number,z:number):number {
 const fx=THREE.MathUtils.clamp((x-t.x)/t.step,0,t.nx-1), fz=THREE.MathUtils.clamp((z-t.z)/t.step,0,t.nz-1)
 const i=Math.floor(fx),j=Math.floor(fz),i1=Math.min(i+1,t.nx-1),j1=Math.min(j+1,t.nz-1)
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
 const scores=b.points.map((a,i)=>{const c=b.points[(i+1)%b.points.length],x=(a[0]+c[0])/2,z=(a[1]+c[1])/2,len=Math.hypot(c[0]-a[0],c[1]-a[1]);if(len<4)return Infinity
  return Math.min(...world.roads.filter(r=>r.name).flatMap(r=>r.points.slice(1).map((v,j)=>distSegment(x,z,r.points[j],v))))-Math.min(len,25)*.16
 })
 return scores.indexOf(Math.min(...scores))
}
export function landmarkView(b:Footprint,world:Overview,index:SpatialIndex){
 const p=b.points,area=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0),sign=area>0?1:-1,front=streetEdge(b,world)
 const edges=[front,...p.map((_,i)=>i).filter(i=>i!==front)]
 for(const i of edges){const a=p[i],c=p[(i+1)%p.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<4)continue
  const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,nx=dz/len*sign,nz=-dx/len*sign
  const silhouette=b.height+(b.tower?10:b.steeple==='twin'?7:b.steeple==='turret'?5:0)
  for(const d of [Math.max(22,Math.min(47,silhouette*1.75)),30,22,17,12,8]){
   const x=mx+nx*d,z=mz+nz*d;if(x<world.bounds[0]+2||x>world.bounds[2]-2||z<world.bounds[1]+2||z>world.bounds[3]-2)continue
   let clear=true;for(let t=1;t<=d;t+=1.5){if(index.blocked(mx+nx*t,mz+nz*t,.35)){clear=false;break}}
   if(clear&&!index.blocked(x,z))return {x,z,yaw:Math.atan2(x-mx,z-mz),pitch:Math.min(.32,Math.atan2(silhouette*.40,d))}
  }
 }
 return null
}

/** Stable per-feature randomness: LOD changes and tile load order cannot change colour. */
export function featureSeed(x:number,z:number,salt=0){return (Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)^salt)>>>0}
export function renderableTree(tree:Tree,index:SpatialIndex,roads:Road[]){const [x,z]=tree;return !index.blocked(x,z,1.1)&&!roads.some(rd=>rd.points.slice(1).some((p,i)=>distSegment(x,z,rd.points[i],p)<(rd.width||6)/2+.25))}
