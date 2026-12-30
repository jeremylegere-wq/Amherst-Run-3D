import {center,distSegment,featureSeed,ground,seeded,SpatialIndex,RoadIndex,type World,type Overview,type Point,type Building} from './world.ts'
import {facingEdge,footprintArea} from './architecture.ts'
import {districtAt} from './districts.ts'
import {townscapePlan,townscapeOpenings} from './townscape.ts'
import {houseDesign,houseOpenings} from './house-design.ts'
import {frontFrame,signatureFor,signatureHouse,signatureOpenings} from './signature-residences.ts'

/** Selected source-road corridors, not parcel polygons or address matches. */
export const RESIDENTIAL_CORRIDORS=[
 {id:'spring',street:'Spring St',anchor:[1318,-289] as Point,radius:190},
 {id:'church',street:'Church St',anchor:[813,522] as Point,radius:235},
 {id:'victoria',street:'Victoria St E',anchor:[748,-681] as Point,radius:180}
] as const
export type YardKind='walk'|'asphalt'|'gravel'|'concrete'|'bed'|'picket'|'hedge'|'lawn'
export type YardFeature={kind:YardKind;a:Point;b:Point;width:number;seed:number}
export type ResidentialPlot={anchor:Point;street:string;features:YardFeature[]}
export type BlockVisit={id:string;label:string;point:Point;focus:Point;pitch:number}
export const isDrive=(k:YardKind)=>k==='asphalt'||k==='gravel'||k==='concrete'
export const isHardscape=(k:YardKind)=>k==='walk'||isDrive(k)
export const featureLength=(f:YardFeature)=>Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1])
export function featurePoint(f:YardFeature,t:number,u:number):Point{
 const l=featureLength(f)||1,dx=(f.b[0]-f.a[0])/l,dz=(f.b[1]-f.a[1])/l
 return [f.a[0]+dx*l*t-dz*u,f.a[1]+dz*l*t+dx*u]
}
export const featurePolygon=(f:YardFeature):Point[]=>[featurePoint(f,0,-f.width/2),featurePoint(f,1,-f.width/2),featurePoint(f,1,f.width/2),featurePoint(f,0,f.width/2)]
export function featureSamples(f:YardFeature,spacing=.6):Point[]{
 const n=Math.max(1,Math.ceil(featureLength(f)/spacing)),m=Math.max(1,Math.ceil(f.width/spacing)),out:Point[]=[]
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)out.push(featurePoint(f,i/n,f.width*(j/m-.5)))
 return out
}
export function plotFor(w:Overview,b:Pick<Building,'points'>){const p=center(b.points);return w.residentialPlots?.find(q=>Math.hypot(q.anchor[0]-p[0],q.anchor[1]-p[1])<.015)}
export function plotSurfaceIndex(w:Overview,lawns=false){return new SpatialIndex((w.residentialPlots??[]).flatMap(p=>p.features.filter(f=>lawns?f.kind==='lawn':isHardscape(f.kind)||f.kind==='bed'||f.kind==='hedge').map(f=>({points:featurePolygon(f)}))))}
export function planResidentialBlocks(w:World,index:SpatialIndex,roads:RoadIndex,nearTree:(x:number,z:number,r:number)=>boolean,cellFor:(p:Point)=>[number,number,number,number]){
 const surfaces=new SpatialIndex([...w.water,...w.parks,...w.parking]),plots:ResidentialPlot[]=[],placed:YardFeature[]=[],visits:BlockVisit[]=[]
  const has=(q:Point,gap:number)=>placed.some(g=>distSegment(...q,g.a,g.b)<g.width/2+gap)
 const candidates=w.buildings.map(b=>({b,p:center(b.points)})).filter(({b,p})=>!b.landmark&&!b.name&&footprintArea(b.points)>=48&&RESIDENTIAL_CORRIDORS.some(c=>Math.hypot(p[0]-c.anchor[0],p[1]-c.anchor[1])<=c.radius))
 .sort((a,b)=>a.p[0]-b.p[0]||a.p[1]-b.p[1])
 const rail=(p:Point)=>w.rails.some(l=>l.slice(1).some((q,i)=>distSegment(...p,l[i],q)<3.1))
 for(const {b,p} of candidates){
  const corridor=RESIDENTIAL_CORRIDORS.find(c=>Math.hypot(p[0]-c.anchor[0],p[1]-c.anchor[1])<=c.radius&&roads.nearest(...p,65)===c.street);if(!corridor)continue
  const district=w.districtField?districtAt(w.districtField,...p):'residential',plan=townscapePlan(b,district),arch=plan.architecture,design=houseDesign(b,arch,plan.wallHeight,district);if(!design||arch.kind!=='house')continue
  const s=signatureFor(b),edge=s?.front??facingEdge(b,roads);if(edge<0)continue
  const f=frontFrame(b,edge);if(f.len<5)continue
  const house=s?signatureHouse(design,s):design,base=houseOpenings(house,s?{...arch,storeys:2}:arch,f.len,plan.wallHeight,true,edge),open=townscapeOpenings(arch,f.len,plan.wallHeight,true,s?signatureOpenings(s,base,plan.wallHeight):base)
  const door=open.find(o=>o.kind==='door');if(!door)continue
  const at=(u:number,d:number):Point=>{const q=f.at(u,0,d);return [q[0],q[2]]}
  let entryReserve:Point[]|null=null
  const bounds=cellFor(p),seed=featureSeed(...p,28001),r=seeded(seed),features:YardFeature[]=[]
  const clear=(q:Point,gap:number,minRoad:number)=>q[0]>bounds[0]+.65&&q[0]<bounds[2]-.65&&q[1]>bounds[1]+.65&&q[1]<bounds[3]-.65&&!index.blocked(...q,gap)&&!surfaces.blocked(...q,gap)&&!nearTree(...q,gap+.38)&&!rail(q)&&!(w.marks??[]).some(m=>Math.hypot(m.x-q[0],m.z-q[1])<gap+1.25)&&roads.clearance(...q,32)>=minRoad&&!has(q,gap)
  const accept=(kind:YardKind,a:Point,b:Point,width:number,minRoad:number,gap=.28)=>{
   const g={kind,a,b,width,seed:featureSeed(...a,seed)},l=featureLength(g);if(l<.6)return false
   const samples=featureSamples(g),heights=samples.map(q=>ground(w.terrain,...q));if(['picket','hedge','bed'].includes(kind)&&samples.some(q=>[...(w.signatureVisits??[]),...(w.districtStops??[])].some(v=>Math.hypot(q[0]-v.point[0],q[1]-v.point[1])<1.4)))return false
   if(Math.max(...heights)-Math.min(...heights)>Math.min(2.5,.30+l*.18)||samples.some(q=>!clear(q,gap,minRoad)||kind!=='walk'&&entryReserve&&distSegment(...q,entryReserve[0],entryReserve[1])<.72+gap))return false
   features.push(g);placed.push(g);return true
  }
  // Walk from the actual authored entry, beyond the porch/steps, to the sidewalk back.
  const start=at(door.u,s?2.40:1.9),roadEnd=(a:Point,setback:number):Point|null=>{
   const project=roads.project(...a,50);if(!project||project.road.name!==corridor.street||project.distance<project.road.width/2+setback+.3)return null
   const d=project.distance,dx=(a[0]-project.point[0])/d,dz=(a[1]-project.point[1])/d
   if(dx*f.nx+dz*f.nz>-.48)return null
   return [project.point[0]+dx*(project.road.width/2+setback),project.point[1]+dz*(project.road.width/2+setback)]
  }
  const end=roadEnd(start,1.38);if(end)entryReserve=[start,end];if(end&&Math.hypot(end[0]-start[0],end[1]-start[1])<29)accept('walk',start,end,1.05,1.02)
  // A straight, bounded single-car driveway from the yard to the road edge, never a through route.
  const driveKind:YardKind=r()<.44?'asphalt':r()<.55?'gravel':'concrete'
  for(const u of (door.u<f.len/2?[f.len+1.8,-1.8,f.len*.83]:[-1.8,f.len+1.8,f.len*.17])){
   const a=at(u,3.2),q=roadEnd(a,.28);if(!q||Math.hypot(q[0]-a[0],q[1]-a[1])>30||Math.hypot(q[0]-a[0],q[1]-a[1])<5.2)continue
   if(accept(driveKind,a,q,2.85,.09,.40))break
  }
  // Detached, low beds; prevent intersections with the verandah, path and drive.
  for(const u of [f.len*.23,f.len*.76,f.len*.5]){
   const width=Math.min(1.30,f.len*.16),length=Math.min(3.5,f.len*.27),d=s?3.65:2.9
   if(Math.abs(u-door.u)<length/2+1.35||u-length/2<.35||u+length/2>f.len-.35)continue
   if(accept('bed',at(u-length/2,d),at(u+length/2,d),width,2.1,.34)&&features.filter(v=>v.kind==='bed').length>=2)break
  }
  // Low fence or clipped hedge sections near the sidewalk, with open access gaps.
  for(const frac of [.22,.76]){
   const mid=at(f.len*frac,2.8),target=roadEnd(mid,2.40);if(!target)continue
   const pr=roads.project(...target,16);if(!pr)continue
   const [tx,tz]=pr.tangent,l=Math.min(5.0,Math.max(2.2,f.len*.29)),kind=r()<.64?'picket':'hedge',width=kind==='picket'?.24:.86
   const a:Point=[target[0]-tx*l/2,target[1]-tz*l/2],q:Point=[target[0]+tx*l/2,target[1]+tz*l/2]
   accept(kind,a,q,width,1.9,.44)
  }
  // A restrained mown lawn panel; never a parcel boundary.
  for(const u of [f.len*.55,f.len*.24,f.len*.77]){
   const a=at(u,5.5),q=roadEnd(a,3.6);if(!q||Math.hypot(q[0]-a[0],q[1]-a[1])<3||Math.hypot(q[0]-a[0],q[1]-a[1])>16)continue
   if(accept('lawn',a,q,Math.min(4.0,f.len*.35),2.8,.3))break
  }
  if(features.length)plots.push({anchor:p,street:corridor.street,features})
 }
 // Road-adjacent clear viewpoints across the completed stretches, facing along rather than only at a house.
 for(const c of RESIDENTIAL_CORRIDORS){
  const local=plots.filter(p=>p.street===c.street);if(!local.length)continue
  const first=roads.project(...c.anchor,60);if(!first)continue
  outer:for(const distance of [28,-28,44,-44,16,-16])for(const side of [1,-1]){
   const q:Point=[first.point[0]+first.tangent[0]*distance,first.point[1]+first.tangent[1]*distance],pr=roads.project(...q,12);if(!pr||pr.road.name!==c.street)continue
   const [tx,tz]=pr.tangent,offset=pr.road.width/2+.9,point:Point=[pr.point[0]-tz*offset*side,pr.point[1]+tx*offset*side]
   if(index.blocked(...point,.9)||surfaces.blocked(...point,.9)||nearTree(...point,1.1)||roads.clearance(...point,12)<.55||has(point,.8))continue
   const direction=distance>0?-1:1,focus:Point=[point[0]+tx*30*direction+tz*side*3,point[1]+tz*30*direction-tx*side*3]
   visits.push({id:c.id,label:'Residential block study · '+c.street,point,focus,pitch:.02});break outer
  }
 }
 return {plots,visits}
}

/** Assign each complete plan by the same cell as its building. */
export function plotsInCell(w:Overview,bounds?:[number,number,number,number]){
 if(!bounds)return []
 return (w.residentialPlots??[]).filter(p=>p.anchor[0]>=bounds[0]&&p.anchor[0]<bounds[2]&&p.anchor[1]>=bounds[1]&&p.anchor[1]<bounds[3])
}
export function yardObstacle(f:YardFeature){
 const [x,z]=featurePoint(f,.5,0)
 return {x,z,halfX:featureLength(f)/2,halfZ:f.width/2,angle:Math.atan2(f.a[1]-f.b[1],f.b[0]-f.a[0])}
}
export function drivewayMouth(w:Overview,x:number,z:number,street?:string){
 return (w.residentialPlots??[]).some(p=>(!street||street===p.street)&&p.features.some(f=>isDrive(f.kind)&&Math.hypot(x-f.b[0],z-f.b[1])<f.width/2+.95))
}
const surfaceIndexes=new WeakMap<Overview,SpatialIndex>()
export function yardPlacementIndex(w:Overview){
 let index=surfaceIndexes.get(w)
 if(!index){index=new SpatialIndex((w.residentialPlots??[]).flatMap(p=>p.features.map(f=>({points:featurePolygon(f)}))));surfaceIndexes.set(w,index)}
 return index
}
