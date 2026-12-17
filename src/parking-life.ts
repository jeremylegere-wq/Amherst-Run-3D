import {center,distSegment,featureSeed,ground,inPolygon,seeded,SpatialIndex,RoadIndex,type Overview,type Point} from './world.ts'
import {actorBlocks,actorOverlap,type Pose} from './mobility.ts'
import {VEHICLE_FORMS,weightedChoice,activityProfile,type ActivityProfile,type VehicleForm} from './activity-profile.ts'

export const MAX_PARKED_CARS=12
const RANGE=170
export type ParkingCandidate={id:number;lot:number;pose:Pose;color:number;vehicle:VehicleForm;threshold:number}
export type ParkedVehicle=ParkingCandidate&{kind:'parked'}
/** Nine samples cover the body envelope, with a modest margin beyond tyres and bumpers. */
export function parkingFootprint(p:Pose):Point[]{
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),out:Point[]=[]
 for(const u of [-1.08,0,1.08])for(const v of [-2.35,0,2.35])out.push([p.x+c*u+s*v,p.z-s*u+c*v])
 return out
}
export function planParking(w:Overview,index:SpatialIndex,roads:RoadIndex):ParkingCandidate[]{
 const water=new SpatialIndex(w.water),out:ParkingCandidate[]=[]
 for(const [lot,polygon] of w.parking.entries()){
  const points=polygon.points;if(points.length<3)continue
  const [cx,cz]=center(points)
  let len=0,theta=0
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>len){len=d;theta=Math.atan2(b[1]-a[1],b[0]-a[0])}}
  if(len<4)continue
  // Rows follow the dominant boundary direction, not surveyed stalls or actual parking rules.
  const c=Math.cos(theta),s=Math.sin(theta),us=points.map(p=>(p[0]-cx)*c+(p[1]-cz)*s),vs=points.map(p=>-(p[0]-cx)*s+(p[1]-cz)*c),u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs),lotSlots:ParkingCandidate[]=[]
  for(let v=(v1-v0<10?(v1+v0)/2:v0+3.1);v<=v1-2.35;v+=11.2)for(let u=u0+1.35;u<=u1-1.35;u+=2.75){
   const x=cx+c*u-s*v,z=cz+s*u+c*v,id=featureSeed(x,z,48310),r=seeded(id),pose={x,z,yaw:-theta+(r()<.5?0:Math.PI)},samples=parkingFootprint(pose)
   const y=ground(w.terrain,x,z)
   if(!samples.every(([a,b])=>inPolygon(a,b,points)&&!index.blocked(a,b,.22)&&!water.blocked(a,b,.3)&&roads.clearance(a,b,18)>.55&&Math.abs(ground(w.terrain,a,b)-y)<.55&&a>w.bounds[0]+2&&a<w.bounds[2]-2&&b>w.bounds[1]+2&&b<w.bounds[3]-2))continue
   if(w.rails.some(line=>line.slice(1).some((b,i)=>distSegment(x,z,line[i],b)<4.8)))continue
   if(out.some(v=>actorOverlap(v.pose,'car',pose,'car',.35))||lotSlots.some(v=>actorOverlap(v.pose,'car',pose,'car',.35)))continue
   const p=activityProfile(w.districtField,x,z,13,0)
   lotSlots.push({id,lot,pose,color:Math.floor(r()*8),vehicle:weightedChoice(VEHICLE_FORMS,p.vehicleWeights,r()),threshold:r()})
  }
  // Independently choose capped slots so occupancy threshold is not biased low in large lots.
  out.push(...lotSlots.sort((a,b)=>seeded(a.id^0x531f8b)()-seeded(b.id^0x531f8b)()||a.id-b.id).slice(0,40))
 }
 return out
}
/** Stable, non-live occupancy. Cars are never introduced in the player's immediate vicinity. */
export class ParkingLife{
 readonly cars:ParkedVehicle[]=[]
 private refill=0
 private last:Pose|null=null
 readonly candidates:ParkingCandidate[];constructor(candidates:ParkingCandidate[]){this.candidates=candidates}
 clear(){const changed=this.cars.length>0;this.cars.length=0;this.refill=0;this.last=null;return changed}
 blocked(x:number,z:number,r=.30){return this.cars.some(a=>actorBlocks(a.pose,'car',x,z,r))}
 update(dt:number,focus:Pose,enabled:boolean,profile:ActivityProfile,clear:(p:Pose)=>boolean,spawnClear:(p:Pose)=>boolean){
  if(!enabled)return this.clear()
  const d=(p:Pose)=>Math.hypot(p.x-focus.x,p.z-focus.z)
  let changed=false
  if(!this.last||d(this.last)>18){this.last={...focus};this.refill=0}
  this.refill-=Math.min(.25,Math.max(0,dt));if(this.refill>0)return false
  this.refill=.65
  for(let i=this.cars.length-1;i>=0;i--){const a=this.cars[i];if(d(a.pose)>RANGE+30||!clear(a.pose)||d(a.pose)>27&&a.threshold>profile.parked+.09){this.cars.splice(i,1);changed=true}}
  const occupied=new Set(this.cars.map(a=>a.id))
  const eligible=this.candidates.filter(a=>a.threshold<=profile.parked&&!occupied.has(a.id)&&d(a.pose)>10&&d(a.pose)<RANGE).sort((a,b)=>d(a.pose)-d(b.pose)||a.id-b.id)
  for(const a of eligible){if(this.cars.length>=MAX_PARKED_CARS)break;if(!clear(a.pose)||!spawnClear(a.pose)||this.cars.some(b=>actorOverlap(a.pose,'car',b.pose,'car',.25)))continue;this.cars.push({...a,kind:'parked'});changed=true}
  return changed
 }
}

export type ParkingStudy={point:Point;focus:Point;road:string;lot:number}
/** Locate a roadside viewpoint where a group of inferred stalls is visible; no extra map geometry. */
export function parkingStudy(w:Overview,candidates:ParkingCandidate[],index:SpatialIndex,roads:RoadIndex):ParkingStudy|null{
 const surfaces=new SpatialIndex([...w.parking,...w.water,...w.parks]),groups=new Map<number,ParkingCandidate[]>()
 for(const a of candidates){const l=groups.get(a.lot)??[];l.push(a);groups.set(a.lot,l)}
 let best=-Infinity,result:ParkingStudy|null=null
 for(const a of candidates){
  const q=roads.project(a.pose.x,a.pose.z,52);if(!q)continue
  const [ux,uz]=q.tangent,off=q.road.width*.5+1.8
  for(const d of [-6,0,6])for(const side of [-1,1]){
   const x=q.point[0]+ux*d-uz*off*side,z=q.point[1]+uz*d+ux*off*side,dist=Math.hypot(a.pose.x-x,a.pose.z-z)
   if(dist<15||dist>52||index.blocked(x,z,.9)||surfaces.blocked(x,z,.7)||roads.clearance(x,z,20)<.9||Math.abs(ground(w.terrain,x,z)-ground(w.terrain,a.pose.x,a.pose.z))>2.4)continue
   if(w.rails.some(l=>l.slice(1).some((b,i)=>distSegment(x,z,l[i],b)<3)))continue
   const noon=activityProfile(w.districtField,x,z,12),visible=(groups.get(a.lot)??[]).filter(b=>b.threshold<=noon.parked&&Math.hypot(b.pose.x-x,b.pose.z-z)<48&&Math.abs(Math.atan2(Math.sin(Math.atan2(b.pose.x-x,b.pose.z-z)-Math.atan2(a.pose.x-x,a.pose.z-z)),Math.cos(Math.atan2(b.pose.x-x,b.pose.z-z)-Math.atan2(a.pose.x-x,a.pose.z-z))))<.44)
   if(visible.length<3)continue
   let sight=true;for(let f=1.5;f<dist;f+=1.5){if(index.blocked(x+(a.pose.x-x)*f/dist,z+(a.pose.z-z)*f/dist,.25)){sight=false;break}}
   if(!sight)continue
   const score=Math.min(10,visible.length)*9-dist*.6+noon.parked*12-Math.hypot(x,z)*.002
   if(score>best){best=score;result={point:[x,z],focus:[a.pose.x,a.pose.z],road:q.road.name!,lot:a.lot}}
  }
 }
 return result
}
