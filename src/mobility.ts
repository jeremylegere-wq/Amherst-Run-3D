import {type Point,type Road,seeded} from './world.ts'
import {DEFAULT_ACTIVITY,PERSON_ROLES,VEHICLE_FORMS,weightedChoice,type ActivityProfile,type PersonRole,type VehicleForm} from './activity-profile.ts'

export type Pose={x:number;z:number;yaw:number}
export type Track={id:number;road:Road;length:number;ends:number[]}
type Segment={track:Track;i:number;a:Point;b:Point;s:number;length:number}
export type Projection={track:Track;s:number;distance:number}
export type AgentKind='car'|'person'
export type TurnPlan={track:Track;dir:1|-1;s:number;samples:Pose[];distances:number[];length:number}
export type Actor={id:number;kind:AgentKind;track:Track;s:number;dir:1|-1;speed:number;desired:number;pose:Pose;color:number;phase:number;wait:number;turn?:TurnPlan;turnDistance?:number;junctionRetry?:number;vehicle?:VehicleForm;role?:PersonRole;pause?:number;untilPause?:number}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const d2=(a:Pose,b:Pose)=>Math.hypot(a.x-b.x,a.z-b.z)
const normAngle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const CELL=64
const footprintSamples=(p:Pose,kind:AgentKind):Point[]=>kind==='car'?[-1.4,0,1.4].map(n=>[p.x+Math.sin(p.yaw)*n,p.z+Math.cos(p.yaw)*n]):[[p.x,p.z]]
/** Capsule-like samples distinguish traffic in opposing lanes from a car following too closely. */
export function actorOverlap(a:Pose,ak:AgentKind,b:Pose,bk:AgentKind,pad=.35){
 const radius=(ak==='car'?.92:.35)+(bk==='car'?.92:.35)+pad
 if(d2(a,b)>radius+(ak==='car'?1.4:0)+(bk==='car'?1.4:0))return false
 const samples=footprintSamples(b,bk),r2=radius*radius
 return footprintSamples(a,ak).some(p=>samples.some(q=>(p[0]-q[0])**2+(p[1]-q[1])**2<r2))
}
export function actorBlocks(p:Pose,kind:AgentKind,x:number,z:number,r=.30){
 return footprintSamples(p,kind).some(q=>Math.hypot(x-q[0],z-q[1])<(kind==='car'?.92:.35)+r)
}
/** Immutable index of source road polylines. The small simulation does not alter the map. */
export class RoadNetwork {
 readonly tracks:Track[]=[]
 private bins=new Map<string,Segment[]>()
 private ends=new Map<string,{track:Track;dir:1|-1;point:Point}[]>()
 constructor(roads:Road[]){
  for(const road of roads){
   if(!road.name||road.type==='lane'||road.surface==='gravel'||road.width<4.4||road.points.length<2)continue
   const ends=[0];for(let i=1;i<road.points.length;i++)ends.push(ends[i-1]+Math.hypot(road.points[i][0]-road.points[i-1][0],road.points[i][1]-road.points[i-1][1]))
   const length=ends.at(-1)!;if(length<3)continue
   const track={id:this.tracks.length,road,length,ends};this.tracks.push(track)
   for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],length=ends[i]-ends[i-1];if(length<.0001)continue
    const segment={track,i,a,b,length,s:ends[i-1]}
    for(let x=Math.floor(Math.min(a[0],b[0])/CELL);x<=Math.floor(Math.max(a[0],b[0])/CELL);x++)for(let z=Math.floor(Math.min(a[1],b[1])/CELL);z<=Math.floor(Math.max(a[1],b[1])/CELL);z++){
     const key=x+','+z,bin=this.bins.get(key)??[];bin.push(segment);this.bins.set(key,bin)
    }
   }
   for(const dir of [1,-1] as const){const point=dir===1?road.points[0]:road.points.at(-1)!,key=Math.floor(point[0]/3)+','+Math.floor(point[1]/3),list=this.ends.get(key)??[];list.push({track,dir,point});this.ends.set(key,list)}
  }
 }
 nearby(x:number,z:number,radius:number):Projection[]{
  const seen=new Set<Segment>(),best=new Map<number,Projection>()
  for(let i=Math.floor((x-radius)/CELL);i<=Math.floor((x+radius)/CELL);i++)for(let j=Math.floor((z-radius)/CELL);j<=Math.floor((z+radius)/CELL);j++)for(const s of this.bins.get(i+','+j)??[]){
   if(seen.has(s))continue;seen.add(s)
   const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],f=clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/(s.length*s.length),0,1),distance=Math.hypot(x-s.a[0]-dx*f,z-s.a[1]-dz*f)
   if(distance<=radius&&distance<(best.get(s.track.id)?.distance??Infinity))best.set(s.track.id,{track:s.track,s:s.s+s.length*f,distance})
  }
  return [...best.values()].sort((a,b)=>a.distance-b.distance||a.track.id-b.track.id)
 }
 /** Connect mapped road endpoints to eligible nearby centre lines. No inferred bridge crossings. */
 junction(track:Track,s:number,dir:1|-1,clear:Clearance,seed=0):TurnPlan|null{
  if(track.road.bridge)return null
  const remaining=dir===1?track.length-s:s;if(remaining>7||remaining<.1)return null
  const endpoint=dir===1?track.road.points.at(-1)!:track.road.points[0],start=sampleTrack(track,s,dir,'car')
  const candidates:{plan:TurnPlan;score:number}[]=[]
  for(const q of this.nearby(endpoint[0],endpoint[1],1.65)){
   if(q.track===track||q.track.road.bridge)continue
   for(const nextDir of [1,-1] as const){
    const available=nextDir===1?q.track.length-q.s:q.s;if(available<8)continue
    const nextS=q.s+nextDir*5,target=sampleTrack(q.track,nextS,nextDir,'car')
    const turn=Math.abs(normAngle(target.yaw-start.yaw));if(turn>1.94||remaining<2&&turn>.35)continue
    const plan=connector(start,target,q.track,nextDir,nextS,clear);if(!plan)continue
    const different=q.track.road.name!==track.road.name
    candidates.push({plan,score:turn*2+q.distance+(different?(seed%3===0?-3:1):0)+plan.length*.035})
   }
  }
  return candidates.sort((a,b)=>a.score-b.score||a.plan.track.id-b.plan.track.id)[0]?.plan??null
 }
 continuation(track:Track,dir:1|-1,kind:AgentKind):{track:Track;dir:1|-1;s:number}|null{
  const point=dir===1?track.road.points.at(-1)!:track.road.points[0],old=sampleTrack(track,dir===1?track.length:0,dir,kind)
  let best:number=Infinity,result:null|{track:Track;dir:1|-1;s:number}=null
  const x=Math.floor(point[0]/3),z=Math.floor(point[1]/3)
  for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++)for(const end of this.ends.get(i+','+j)??[]){
   if(end.track===track||end.track.road.name!==track.road.name||Math.hypot(end.point[0]-point[0],end.point[1]-point[1])>1.8)continue
   if(kind==='person'&&end.track.road.bridge)continue
   const s=end.dir===1?0:end.track.length,p=sampleTrack(end.track,s,end.dir,kind),turn=Math.abs(normAngle(p.yaw-old.yaw)),gap=d2(p,old)
   if(turn>.65||gap>2.5)continue
   const score=gap+turn*3;if(score<best){best=score;result={track:end.track,dir:end.dir,s}}
  }
  return result
 }
}
function centerAt(t:Track,d:number):Point{
 const s=clamp(d,0,t.length),p=t.road.points
 let lo=1,hi=t.ends.length-1
 while(lo<hi){const mid=(lo+hi)>>1;if(t.ends[mid]<s)lo=mid+1;else hi=mid}
 const f=(s-t.ends[lo-1])/(t.ends[lo]-t.ends[lo-1]||1)
 return [p[lo-1][0]+(p[lo][0]-p[lo-1][0])*f,p[lo-1][1]+(p[lo][1]-p[lo-1][1])*f]
}
/** Right-hand travel, with the pedestrian line on the corresponding approximate verge. */
export function sampleTrack(t:Track,s:number,dir:1|-1,kind:AgentKind):Pose{
 const a=centerAt(t,s-2),b=centerAt(t,s+2),p=centerAt(t,s),length=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=(b[0]-a[0])/length*dir,dz=(b[1]-a[1])/length*dir
 const offset=kind==='car'?Math.min(2.45,t.road.width*.24):t.road.width*.5+.78
 return {x:p[0]-dz*offset,z:p[1]+dx*offset,yaw:Math.atan2(-dx,-dz)}
}
 /** Sample a short tangent-aligned curve, checking every step for road/obstacle clearance. */
function connector(a:Pose,b:Pose,track:Track,dir:1|-1,s:number,clear:Clearance):TurnPlan|null{
 const gap=d2(a,b);if(gap<.2||gap>17)return null
 const c=clamp(gap*.38,1.3,4.7),p0=[a.x,a.z],p1=[a.x-Math.sin(a.yaw)*c,a.z-Math.cos(a.yaw)*c],p2=[b.x+Math.sin(b.yaw)*c,b.z+Math.cos(b.yaw)*c],p3=[b.x,b.z]
 const samples:Pose[]=[],distances:number[]=[];let length=0
 const count=Math.max(18,Math.ceil(gap/.25))
 for(let i=0;i<=count;i++){
  const t=i/count,u=1-t,x=u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],z=u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]
  const dx=3*u*u*(p1[0]-p0[0])+6*u*t*(p2[0]-p1[0])+3*t*t*(p3[0]-p2[0]),dz=3*u*u*(p1[1]-p0[1])+6*u*t*(p2[1]-p1[1])+3*t*t*(p3[1]-p2[1])
  const p=i===0?a:i===count?b:{x,z,yaw:Math.atan2(-dx,-dz)}
  if(!clear(p,'car')||Math.hypot(dx,dz)<.01)return null
  if(i){const prev=samples[i-1],step=d2(prev,p);if(Math.abs(normAngle(p.yaw-prev.yaw))>step*.55+.025)return null;length+=step}
  samples.push(p);distances.push(length)
 }
 return {track,dir,s,samples,distances,length}
}
export function sampleTurn(plan:TurnPlan,distance:number):Pose{
 const d=clamp(distance,0,plan.length);if(d<=0)return plan.samples[0];if(d>=plan.length)return plan.samples.at(-1)!
 let i=1;while(plan.distances[i]<d)i++
 const a=plan.samples[i-1],b=plan.samples[i],t=(d-plan.distances[i-1])/(plan.distances[i]-plan.distances[i-1])
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:normAngle(a.yaw+normAngle(b.yaw-a.yaw)*t)}
}
export const MAX_CARS=14,MAX_PEDESTRIANS=20,ACTIVITY_RANGE=220
export type Clearance=(p:Pose,kind:AgentKind)=>boolean
export class LocalActivity {
 readonly agents:Actor[]=[]
 distanceTravelled=0
 private rng:()=>number
 private serial=0
 private refill=0
 private tickRemainder=0
 private network:RoadNetwork
 constructor(network:RoadNetwork,seed=87021){this.network=network;this.rng=seeded(seed)}
 clear(){const changed=this.agents.length>0;this.agents.length=0;this.refill=0;this.tickRemainder=0;return changed}
 get countCars(){return this.agents.filter(a=>a.kind==='car').length}
 get countPeople(){return this.agents.length-this.countCars}
 private occupied(p:Pose,kind:AgentKind,focus:Pose,playerRadius:number,ignore?:Actor){
  if(actorOverlap(p,kind,focus,playerRadius>1?'car':'person',.55))return true
  return this.agents.some(a=>a!==ignore&&actorOverlap(p,kind,a.pose,a.kind,.40))
 }
 private spawn(kind:AgentKind,focus:Pose,clear:Clearance,playerRadius:number,candidates:Projection[],profile:ActivityProfile){
  for(let tries=0;tries<70;tries++){
   if(!candidates.length)return false
   const c=candidates[Math.floor(this.rng()*candidates.length)],track=c.track
   if(kind==='person'&&(track.road.bridge||/motorway|trunk/.test(track.road.type)))continue
   const dir=this.rng()<.5?1:-1,s=clamp(c.s+(this.rng()-.5)*340,3,track.length-3)
   if(track.length<24||(dir===1?track.length-s:s)<17)continue
   const pose=sampleTrack(track,s,dir,kind),d=d2(pose,focus)
   if(d<18||d>ACTIVITY_RANGE-20||!clear(pose,kind)||this.occupied(pose,kind,focus,playerRadius))continue
   // Validate a short forward stretch so traffic does not spawn against a wall or verge gap.
   if(![2,5,9].every(n=>clear(sampleTrack(track,s+dir*n,dir,kind),kind)))continue
   const id=this.serial++,vehicle=kind==='car'?weightedChoice(VEHICLE_FORMS,profile.vehicleWeights,this.rng()):undefined,role=kind==='person'?weightedChoice(PERSON_ROLES,profile.personWeights,this.rng()):undefined
   const desired=kind==='car'?((track.road.type==='main'?8.6:6.4)+this.rng()*2.8)*(vehicle==='van'||vehicle==='pickup'?.86:1):({commuter:1.3,shopper:1.04,worker:1.18,stroller:.80}[role!]+this.rng()*.24)
   this.agents.push({id,kind,track,s,dir,speed:0,desired,pose,color:Math.floor(this.rng()*8),phase:this.rng()*Math.PI*2,wait:0,vehicle,role,untilPause:9+this.rng()*16});return true
  }
  return false
 }
 /** Fixed 20 Hz motion and bounded refill. Stops have no crash or harm mechanics. */
 update(dt:number,focus:Pose,enabled:boolean,animate:boolean,clear:Clearance,playerRadius=.35,profile:ActivityProfile=DEFAULT_ACTIVITY){
  if(!enabled)return this.clear()
  let changed=false
  for(let i=this.agents.length-1;i>=0;i--){const a=this.agents[i];if(d2(a.pose,focus)>ACTIVITY_RANGE+45||a.wait>8&&d2(a.pose,focus)>45){this.agents.splice(i,1);changed=true}}
  this.refill-=Math.min(.25,Math.max(0,dt))
  if(this.refill<=0){
   const cars=clamp(Math.round(profile.cars),0,MAX_CARS),people=clamp(Math.round(profile.people),0,MAX_PEDESTRIANS)
   // Reduce surplus gradually and only away from the visitor; never teleport a nearby actor.
   for(const kind of ['car','person'] as const){const count=kind==='car'?this.countCars:this.countPeople,target=kind==='car'?cars:people;if(count>target){const far=this.agents.filter(a=>a.kind===kind&&d2(a.pose,focus)>42&&!a.turn).sort((a,b)=>d2(b.pose,focus)-d2(a.pose,focus))[0];if(far){this.agents.splice(this.agents.indexOf(far),1);changed=true}}}
   const roads=this.network.nearby(focus.x,focus.z,ACTIVITY_RANGE),budget=this.agents.length===0?cars+people:5
   for(let i=0;i<budget;i++){const nc=this.countCars,np=this.countPeople,kind:AgentKind=nc<cars&&(np>=people||nc/Math.max(1,cars)<=np/Math.max(1,people))?'car':'person'
    if(nc>=cars&&np>=people)break
    if(!this.spawn(kind,focus,clear,playerRadius,roads,profile)){const other=kind==='car'?'person':'car';if((other==='car'?nc<cars:np<people)&&this.spawn(other,focus,clear,playerRadius,roads,profile))changed=true;else break}else changed=true
   }
   this.refill=.6
  }
  if(!animate){this.tickRemainder=0;return changed}
  this.tickRemainder+=Math.min(.15,Math.max(0,dt))
  while(this.tickRemainder>=.05){this.tickRemainder-=.05
   for(const a of this.agents){
    const remaining=a.dir===1?a.track.length-a.s:a.s
    if(a.kind==='person'&&(a.role==='shopper'||a.role==='stroller')){
     if((a.pause??0)>0){a.pause=Math.max(0,a.pause!-.05);a.speed=0;continue}
     a.untilPause=(a.untilPause??15)-.05
     // Brief pauses are bounded and never introduced at a road endpoint.
     if(a.untilPause<=0&&remaining>9&&a.s>9&&a.track.length-a.s>9){
      a.untilPause=12+this.rng()*22
      if(!this.agents.some(v=>v!==a&&d2(v.pose,a.pose)<3)){a.pause=1.1+this.rng()*2.1;a.speed=0;changed=true;continue}
     }
    }
    if(a.kind==='car'){
     a.junctionRetry=Math.max(0,(a.junctionRetry??0)-.05)
     if(!a.turn&&remaining<=7&&a.junctionRetry===0){
      a.junctionRetry=.7
      // One active connector in the immediate junction; nearby occupants are checked on every step.
      if(!this.agents.some(v=>v!==a&&v.turn&&d2(v.pose,a.pose)<15)){
       const plan=this.network.junction(a.track,a.s,a.dir,clear,a.id)
       if(plan){a.turn=plan;a.turnDistance=0}
      }
     }
     if(a.turn){
      const plan=a.turn,d=a.turnDistance??0,probe=sampleTurn(plan,d+Math.max(.8,a.speed*.9))
      const free=clear(probe,'car')&&!this.occupied(probe,'car',focus,playerRadius,a)
      a.speed=clamp(a.speed+clamp((free?4*profile.speed:0)-a.speed,-7*.05,2.8*.05),0,4)
      const next=Math.min(plan.length,d+a.speed*.05),p=sampleTurn(plan,next)
      if(next>d&&clear(p,'car')&&!this.occupied(p,'car',focus,playerRadius,a)){
       this.distanceTravelled+=next-d;a.pose=p;a.turnDistance=next;a.wait=0;changed=true
       if(next>=plan.length){a.track=plan.track;a.dir=plan.dir;a.s=plan.s;delete a.turn;delete a.turnDistance}
      }else{a.speed=0;a.wait+=.05}
      continue
     }
    }
    const look=Math.max(.7,a.speed*(a.kind==='car'?1.1:.65))
    const probe=sampleTrack(a.track,a.s+a.dir*Math.min(remaining,look),a.dir,a.kind)
    const free=clear(probe,a.kind)&&!this.occupied(probe,a.kind,focus,playerRadius,a)
    const continuation=remaining<4&&(a.kind==='person'||a.track.road.bridge)?this.network.continuation(a.track,a.dir,a.kind):null
    const desired=a.desired*(a.kind==='car'?profile.speed:profile.walkSpeed)
    const target=free?Math.min(desired,continuation?desired:Math.max(0,(remaining-.15)*1.6)):0
    a.speed=clamp(a.speed+clamp(target-a.speed,-6*.05,2.8*.05),0,a.desired)
    let advance=Math.min(remaining,a.speed*.05),candidate=sampleTrack(a.track,a.s+a.dir*advance,a.dir,a.kind)
    if(advance>0&&clear(candidate,a.kind)&&!this.occupied(candidate,a.kind,focus,playerRadius,a)){
     a.s+=a.dir*advance;this.distanceTravelled+=advance;a.pose=candidate;a.phase=(a.phase+advance*5.5)%(2*Math.PI);a.wait=0;changed=true
    }else{a.speed=0;a.wait+=.05}
    if(remaining<=.25&&continuation){
     const p=sampleTrack(continuation.track,continuation.s,continuation.dir,a.kind)
     if(clear(p,a.kind)&&!this.occupied(p,a.kind,focus,playerRadius,a)){a.track=continuation.track;a.s=continuation.s;a.dir=continuation.dir;a.pose=p;a.wait=0;changed=true}
    }
   }
  }
  return changed
 }
 blocked(x:number,z:number,r=.30,includePeople=true){return this.agents.some(a=>(includePeople||a.kind==='car')&&actorBlocks(a.pose,a.kind,x,z,r))}
}
export type Driving={x:number;z:number;yaw:number;speed:number;steer:number}
export type DriveInput={throttle:number;steer:number;brake:boolean}
export const vehicleFootprint=(p:Pose):Point[]=>{
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),points:Point[]=[]
 for(const z of [-1.45,0,1.45])for(const x of [-.56,.56])points.push([p.x+c*x+s*z,p.z-s*x+c*z])
 return points
}
export function simulatedGrip(onPavement:boolean,wetness:number){return (onPavement?1:.72)*(1-.24*clamp(Number.isFinite(wetness)?wetness:0,0,1))}
export function driveStep(state:Driving,input:DriveInput,dt:number,clear:(pose:Pose)=>boolean,onPavement:boolean,wetness=0,grade=0):Driving{
 let p={...state};const grip=simulatedGrip(onPavement,wetness),slope=clamp(Number.isFinite(grade)?grade:0,-.3,.3);const n=Math.max(1,Math.ceil(Math.min(.2,Math.max(0,dt))/.025)),step=Math.min(.2,Math.max(0,dt))/n
 for(let i=0;i<n;i++){
  const max=(onPavement?16:6.5)*(1-.13*clamp(Number.isFinite(wetness)?wetness:0,0,1)),thr=clamp(input.throttle,-1,1)
  const target=input.brake?0:thr>0?max*thr:thr<0?4*thr:0,rate=input.brake?13:thr===0?2.8:Math.sign(target)!==Math.sign(p.speed)&&Math.abs(p.speed)>.01?9:4.2
  p.speed+=clamp(target-p.speed,-rate*grip*step,rate*grip*step);if(thr!==0&&!input.brake&&Math.abs(p.speed)>.12)p.speed=clamp(p.speed-slope*3.1*step,-4,max)
  p.steer+=clamp(clamp(input.steer,-1,1)*.52-p.steer,-2.8*step,2.8*step)
  const yaw=normAngle(p.yaw-p.speed/2.55*Math.tan(p.steer)*grip*step/(1+Math.abs(p.speed)*.065))
  const candidate={x:p.x-Math.sin(yaw)*p.speed*step,z:p.z-Math.cos(yaw)*p.speed*step,yaw}
  if(clear(candidate)){p.x=candidate.x;p.z=candidate.z;p.yaw=yaw}else{p.speed=0;break}
 }
 return p
}
export function findVehicleSpawn(network:RoadNetwork,focus:Pose,clear:(p:Pose)=>boolean,radius=60):Driving|null{
 let best=Infinity,result:Driving|null=null
 for(const r of network.nearby(focus.x,focus.z,radius).slice(0,20))for(const delta of [0,5,-5,12,-12,22,-22])for(const dir of [1,-1] as const){
  const s=clamp(r.s+delta,3,r.track.length-3);if(r.track.length<8)continue
  const p=sampleTrack(r.track,s,dir,'car'),d=d2(p,focus),score=d+Math.abs(normAngle(p.yaw-focus.yaw))*2
  if(d>radius||score>=best||!clear(p))continue
  best=score;result={...p,speed:0,steer:0}
 }
 return result
}

