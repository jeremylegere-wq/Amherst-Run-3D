import type {Point} from './world.ts'

export type Obstacle={x:number;z:number;r:number}|{x:number;z:number;halfX:number;halfZ:number;angle:number}
const size=8
const extent=(o:Obstacle)=>'r' in o?o.r:Math.hypot(o.halfX,o.halfZ)
export function overlaps(o:Obstacle,x:number,z:number,r=.30){
 const dx=x-o.x,dz=z-o.z
 if('r' in o)return Math.hypot(dx,dz)<o.r+r
 const c=Math.cos(o.angle),s=Math.sin(o.angle),u=c*dx-s*dz,v=s*dx+c*dz
 return Math.hypot(Math.max(0,Math.abs(u)-o.halfX),Math.max(0,Math.abs(v)-o.halfZ))<r
}
/** Stream-owned collider bins. Remove by owner, never by position (LOD replacements can overlap). */
export class ObstacleIndex {
 private bins=new Map<string,Set<Obstacle>>()
 private owners=new Map<object,Obstacle[]>()
 private keys(o:Obstacle){
  const e=extent(o)+.8,keys:string[]=[]
  for(let i=Math.floor((o.x-e)/size);i<=Math.floor((o.x+e)/size);i++)for(let j=Math.floor((o.z-e)/size);j<=Math.floor((o.z+e)/size);j++)keys.push(i+','+j)
  return keys
 }
 set(owner:object,obstacles:Obstacle[]){
  this.remove(owner)
  const valid=obstacles.filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.z)&&Number.isFinite(extent(o))&&extent(o)>0).map(o=>({...o}))
  this.owners.set(owner,valid)
  for(const o of valid)for(const key of this.keys(o)){let cell=this.bins.get(key);if(!cell){cell=new Set();this.bins.set(key,cell)}cell.add(o)}
 }
 remove(owner:object){
  const old=this.owners.get(owner);if(!old)return
  for(const o of old)for(const key of this.keys(o)){const cell=this.bins.get(key);cell?.delete(o);if(!cell?.size)this.bins.delete(key)}
  this.owners.delete(owner)
 }
 blocked(x:number,z:number,r=.30){return [...(this.bins.get(Math.floor(x/size)+','+Math.floor(z/size))??[])].some(o=>overlaps(o,x,z,r))}
 get count(){let n=0;for(const a of this.owners.values())n+=a.length;return n}
}
/** Radius-limited substeps and axis sliding keep fast steps from tunnelling through thin props. */
export function walkStep(start:Point,delta:Point,blocked:(x:number,z:number)=>boolean):Point{
 let [x,z]=start
 const n=Math.max(1,Math.ceil(Math.hypot(...delta)/.16)),dx=delta[0]/n,dz=delta[1]/n
 for(let i=0;i<n;i++){
  if(!blocked(x+dx,z+dz)){x+=dx;z+=dz;continue}
  if(dx&&!blocked(x+dx,z))x+=dx
  if(dz&&!blocked(x,z+dz))z+=dz
 }
 return [x,z]
}
/** Landing or newly streamed geometry may overlap the player; find a nearby safe spot first. */
export function findClear(p:Point,blocked:(x:number,z:number)=>boolean,max=30):Point|null{
 if(!blocked(...p))return p
 for(let d=.4;d<=max+.00001;d+=.4){
  const n=Math.max(12,Math.ceil(d*5))
  for(let i=0;i<n;i++){const a=i/n*2*Math.PI,q:Point=[p[0]+Math.cos(a)*d,p[1]+Math.sin(a)*d];if(!blocked(...q))return q}
 }
 return null
}
