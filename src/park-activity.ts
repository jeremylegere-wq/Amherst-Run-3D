import {type Point,seeded,distSegment} from './world.ts'
import type {ParkPath} from './public-spaces.ts'
import {DEFAULT_ACTIVITY,PERSON_ROLES,weightedChoice,type ActivityProfile,type PersonRole} from './activity-profile.ts'
import {actorBlocks,actorOverlap,type Pose} from './mobility.ts'

export const MAX_PARK_PEOPLE=8
const RANGE=135
type Edge={id:number;park:string;a:Point;b:Point;length:number;keys:[string,string]}
export type ParkWalker={kind:'person';id:number;edge:number;s:number;dir:1|-1;speed:number;desired:number;pose:Pose;phase:number;color:number;wait:number;park:string;groundOffset:number;rest:number;role?:PersonRole}
const key=(park:string,p:Point)=>park+':'+Math.round(p[0]*100)+','+Math.round(p[1]*100)
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export function pathPose(edge:Pick<Edge,'a'|'b'|'length'>,s:number,dir:1|-1):Pose {
 const f=clamp(s/edge.length,0,1),dx=edge.b[0]-edge.a[0],dz=edge.b[1]-edge.a[1]
 return {x:edge.a[0]+dx*f,z:edge.a[1]+dz*f,yaw:Math.atan2(-dx*dir,-dz*dir)}
}
/** Shared path endpoints create a small local graph. No inferred links across grass or roads. */
export class ParkActivity{
 readonly walkers:ParkWalker[]=[]
 readonly edges:Edge[]=[]
 distanceTravelled=0
 private nodes=new Map<string,number[]>()
 private rng:()=>number
 private serial=10000
 private restock=0
 private remainder=0
 private lastFocus:Point|null=null
 constructor(paths:ParkPath[],seed=77219){
  this.rng=seeded(seed)
  for(const p of paths){const length=Math.hypot(p.b[0]-p.a[0],p.b[1]-p.a[1]);if(!Number.isFinite(length)||length<.15)continue
   const keys:[string,string]=[key(p.park,p.a),key(p.park,p.b)],edge={id:this.edges.length,park:p.park,a:p.a,b:p.b,length,keys};this.edges.push(edge)
   for(const k of keys){const items=this.nodes.get(k)??[];items.push(edge.id);this.nodes.set(k,items)}
  }
 }
 clear(){const had=this.walkers.length>0;this.walkers.length=0;this.remainder=0;this.restock=0;this.lastFocus=null;return had}
 blocked(x:number,z:number,r=.30){return this.walkers.some(a=>actorBlocks(a.pose,'person',x,z,r))}
 private free(p:Pose,focus:Pose,playerRadius:number,clear:(p:Pose)=>boolean,ignore?:ParkWalker){
  return clear(p)&&!actorOverlap(p,'person',focus,playerRadius>1?'car':'person',.25)&&!this.walkers.some(a=>a!==ignore&&actorOverlap(p,'person',a.pose,'person',.20))
 }
 private spawn(focus:Pose,clear:(p:Pose)=>boolean,playerRadius:number,profile:ActivityProfile){
  const edges=this.edges.filter(e=>distSegment(focus.x,focus.z,e.a,e.b)<RANGE-16&&e.length>=3)
  for(let i=0;i<48&&edges.length;i++){
   const e=edges[Math.floor(this.rng()*edges.length)]
   if(this.walkers.filter(a=>a.park===e.park).length>=5)continue
   const dir=this.rng()<.5?1:-1,s=e.length*(.14+.72*this.rng()),pose=pathPose(e,s,dir),d=Math.hypot(pose.x-focus.x,pose.z-focus.z)
   if(d<7||d>(i<18?48:RANGE-12)||!this.free(pose,focus,playerRadius,clear)||!this.free(pathPose(e,s+dir*1.3,dir),focus,playerRadius,clear))continue
   this.walkers.push({kind:'person',id:this.serial++,edge:e.id,s,dir,speed:0,desired:.75+this.rng()*.5,pose,phase:this.rng()*Math.PI*2,color:Math.floor(this.rng()*8),wait:0,park:e.park,groundOffset:.16,rest:0,role:weightedChoice(PERSON_ROLES,profile.personWeights.map((v,i)=>v*(i===3?1.3:.3)+(i===3?.64:0)),this.rng())});return true
  }
  return false
 }
 update(dt:number,focus:Pose,enabled:boolean,animate:boolean,clear:(p:Pose)=>boolean,playerRadius=.35,profile:ActivityProfile=DEFAULT_ACTIVITY){
  if(!enabled)return this.clear()
  let changed=false
  if(!this.lastFocus||Math.hypot(focus.x-this.lastFocus[0],focus.z-this.lastFocus[1])>RANGE*.5){this.lastFocus=[focus.x,focus.z];this.restock=0}
  for(let i=this.walkers.length-1;i>=0;i--){const a=this.walkers[i];if(Math.hypot(a.pose.x-focus.x,a.pose.z-focus.z)>RANGE+35){this.walkers.splice(i,1);changed=true}}
  const time=clamp(dt,0,.15);this.restock-=time
  if(this.restock<=0){const target=clamp(Math.round(profile.parkPeople),0,MAX_PARK_PEOPLE);if(this.walkers.length>target){const far=this.walkers.filter(a=>Math.hypot(a.pose.x-focus.x,a.pose.z-focus.z)>13).sort((a,b)=>Math.hypot(b.pose.x-focus.x,b.pose.z-focus.z)-Math.hypot(a.pose.x-focus.x,a.pose.z-focus.z))[0];if(far){this.walkers.splice(this.walkers.indexOf(far),1);changed=true}}const budget=this.walkers.length?2:target;for(let i=0;i<budget&&this.walkers.length<target;i++){if(!this.spawn(focus,clear,playerRadius,profile))break;changed=true}this.restock=.8}
  if(!animate){this.remainder=0;return changed}
  this.remainder+=time
  while(this.remainder>=.05){this.remainder-=.05
   for(const a of this.walkers){
    if(a.rest>0){a.rest-=.05;continue}
    const e=this.edges[a.edge],remain=a.dir===1?e.length-a.s:a.s
    if(remain<.035){
     const k=e.keys[a.dir===1?1:0],choices=(this.nodes.get(k)??[]).filter(id=>id!==e.id)
     const next=choices.length?this.edges[choices[Math.floor(this.rng()*choices.length)]]:e
     const dir=next.keys[0]===k?1:-1,s=dir===1?0:next.length,p=pathPose(next,s,dir)
     if(this.free(pathPose(next,s+dir*.4,dir),focus,playerRadius,clear,a)){
      a.edge=next.id;a.dir=dir;a.s=s;a.pose=p;a.speed=0;a.wait=0;a.rest=a.role==='stroller'&&this.rng()<.4?1.2+this.rng()*2.5:choices.length?.18:.65;changed=true
     }else{a.dir=a.dir===1?-1:1;a.pose=pathPose(e,a.s,a.dir);a.speed=0;a.rest=.5;changed=true}
     continue
    }
    const look=pathPose(e,a.s+a.dir*Math.min(remain,Math.max(.45,a.speed*.6)),a.dir),free=this.free(look,focus,playerRadius,clear,a)
    const speed=clamp(a.speed+clamp((free?a.desired*profile.walkSpeed:0)-a.speed,-.16,.11),0,a.desired),step=Math.min(remain,.05*speed),p=pathPose(e,a.s+a.dir*step,a.dir)
    if(step>0&&this.free(p,focus,playerRadius,clear,a)){
     a.speed=speed;a.pose=p;a.s+=a.dir*step;a.phase=(a.phase+step*5.5)%(2*Math.PI);a.wait=0;this.distanceTravelled+=step;changed=true
    }else{a.speed=0;a.wait+=.05;if(a.wait>1.7){a.dir=a.dir===1?-1:1;a.pose=pathPose(e,a.s,a.dir);a.rest=.35;a.wait=0;changed=true}}
   }
  }
  return changed
 }
}

