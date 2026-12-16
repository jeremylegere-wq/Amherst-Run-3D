import * as THREE from 'three'
export type Point = [number, number]
export type Poly = { points: Point[]; name?: string }
export type Road = Poly & { type: string; width: number; surface?: string; bridge?: number; lanes?: number }
export type Building = Poly & { height: number; roof: string; roofHeight: number; ridgeAcross: boolean; material: string; color?: number[]|null; roofColor?: number[]|null; landmark?: string; tower: boolean; steeple:string; storeys?:number|null; lidar:boolean }
export type Terrain = { x:number; z:number; step:number; nx:number; nz:number; heights:number[] }
export type World = { version:number; source:{ repository:string; commit:string; origin:Point; center:Point; attribution:string; elevation:string; trees:string; buildingHeights:string; licence:string }; bounds:[number,number,number,number]; spawn:Point; terrain:Terrain; roads:Road[]; buildings:Building[]; parks:Poly[]; parking:Poly[]; water:Poly[]; rails:Point[][]; trees:[number,number,number][]; landmarks:{name:string;kind:string;x:number;z:number}[] }
export function ground(t:Terrain,x:number,z:number):number {
 const fx=THREE.MathUtils.clamp((x-t.x)/t.step,0,t.nx-1), fz=THREE.MathUtils.clamp((z-t.z)/t.step,0,t.nz-1)
 const i=Math.floor(fx),j=Math.floor(fz),i1=Math.min(i+1,t.nx-1),j1=Math.min(j+1,t.nz-1)
 return THREE.MathUtils.lerp(THREE.MathUtils.lerp(t.heights[j*t.nx+i],t.heights[j*t.nx+i1],fx-i),THREE.MathUtils.lerp(t.heights[j1*t.nx+i],t.heights[j1*t.nx+i1],fx-i),fz-j)
}
export function center(p:Point[]):Point {return [p.reduce((s,v)=>s+v[0],0)/p.length,p.reduce((s,v)=>s+v[1],0)/p.length]}
export function distSegment(x:number,z:number,a:Point,b:Point){const dx=b[0]-a[0],dz=b[1]-a[1],t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)}
export function inPolygon(x:number,z:number,p:Point[]){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!=(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])yes=!yes;return yes}
export class SpatialIndex {
 private cells = new Map<string,Building[]>()
 constructor(buildings:Building[]) {
  for(const b of buildings){const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1]);for(let x=Math.floor((Math.min(...xs)-1)/32);x<=Math.floor((Math.max(...xs)+1)/32);x++)for(let z=Math.floor((Math.min(...zs)-1)/32);z<=Math.floor((Math.max(...zs)+1)/32);z++){const k=x+','+z;const a=this.cells.get(k)||[];a.push(b);this.cells.set(k,a)}}
 }
 blocked(x:number,z:number,r=.28){for(const b of this.cells.get(Math.floor(x/32)+','+Math.floor(z/32))||[]){if(inPolygon(x,z,b.points))return true;for(let j=0;j<b.points.length;j++)if(distSegment(x,z,b.points[j],b.points[(j+1)%b.points.length])<r)return true}return false}
}
export function seeded(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export async function loadWorld():Promise<World>{const r=await fetch(new URL('world/downtown.json',location.href));if(!r.ok)throw Error('World data unavailable: '+r.status);const w:World=await r.json();if(w.version!==1||w.terrain.heights.length!==w.terrain.nx*w.terrain.nz)throw Error('Invalid world data');return w}
