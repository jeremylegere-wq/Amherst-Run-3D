import {houseDesign,houseOpenings} from './house-design.ts'
import {bayPlan} from './residential-craft.ts'
import {architectureFor,footprintArea,facingEdge,facadeOpenings,type Architecture,type Opening} from './architecture.ts'
import {districtAt,type DistrictKind} from './districts.ts'
import {profileFor} from './heritage.ts'
import {footprintRoof,type RoofTriangle} from './landmark-roofs.ts'
import {center,distSegment,inPolygon,featureSeed,seeded,ground,SpatialIndex,RoadIndex,type Building,type Point,type World} from './world.ts'
import type {Lod} from './tiles.ts'

export type RoofStyle='shingle'|'metal'|'membrane'
export type TownscapePlan={architecture:Architecture;wallHeight:number;rise:number;shape:'flat'|'hip'|'gable'|'cross';basis:'inherited'|'inferred';style:RoofStyle}
export type TownscapeStudy={id:'roof'|'shop'|'works';label:string;building:string;point:Point;focus:Point;pitch:number}
/** Keep measured quadrilateral roofs. Infer a modest pitched volume only for plausible
 * complex residential footprints whose previous conversion flattened the roof. */
export function townscapePlan(b:Building,district:DistrictKind):TownscapePlan{
 let architecture=architectureFor(b)
 const area=footprintArea(b.points),complex=b.points.length>=5&&b.points.length<=16,houseTag=['house','residential','semidetached_house'].includes(b.buildingType??'')
 const plausible=complex&&b.roof==='flat'&&b.height>=4.3&&b.height<=9.5&&area>=52&&area<=255&&
  (houseTag||((b.buildingType==='yes'||!b.buildingType)&&!b.name&&!b.amenity&&district==='residential'&&architecture.kind==='generic'))
 if(plausible&&!profileFor(b)){
  const rise=Math.min(2.35,b.height*.29,Math.sqrt(area)*.19)
  if(architecture.kind!=='house')architecture={...architectureFor({...b,buildingType:'house'}),basis:'geometry'}
  architecture={...architecture,storeys:Math.max(1,Math.min(3,b.storeys??Math.round((b.height-rise)/2.85)))}
  return {architecture,wallHeight:b.height-rise,rise,shape:'cross',basis:'inferred',style:'shingle'}
 }
 // A separate compact hip inference for the simplest unclassified residential shells.
 // Explicit non-residential tags and any existing pitched roof are never altered.
 const quad=b.points.length===4&&b.points.every((p,i)=>{const q=b.points[(i+1)%4],r=b.points[(i+2)%4];const cross=(q[0]-p[0])*(r[1]-q[1])-(q[1]-p[1])*(r[0]-q[0]);const a=b.points[0],v=b.points[1],w=b.points[2];return cross*((v[0]-a[0])*(w[1]-v[1])-(v[1]-a[1])*(w[0]-v[0]))>1e-5})
 const unknown=!b.buildingType||b.buildingType==='yes'
 const simple=quad&&b.roof==='flat'&&b.height>=4.3&&b.height<=9.5&&area>=52&&area<=255&&!b.name&&!b.amenity&&!b.landmark&&!profileFor(b)&&(houseTag||unknown&&['residential','heritage'].includes(district))
 if(simple){
  const rise=Math.min(2.25,b.height*.27,Math.sqrt(area)*.18),wallHeight=b.height-rise
  if(architecture.kind!=='house')architecture={...architectureFor({...b,buildingType:'house'}),basis:'geometry'}
  architecture={...architecture,storeys:Math.max(1,Math.min(3,b.storeys??Math.round(wallHeight/2.85)))}
  return {architecture,wallHeight,rise,shape:'hip',basis:'inferred',style:'shingle'}
 }
 const pitched=b.points.length===4&&b.roofHeight>.3&&(b.roof==='gable'||b.roof==='hip')
 return {architecture,wallHeight:b.height,rise:pitched?b.roofHeight:0,shape:pitched?b.roof as 'gable'|'hip':'flat',basis:'inherited',
  style:pitched?(architecture.kind==='industrial'?'metal':'shingle'):['commercial','industrial','civic','generic'].includes(architecture.kind)?'membrane':'shingle'}
}
export function roofAxes(b:Building):{origin:Point;u:Point;v:Point}{
 const p=b.points;let a=p[0],q=p[1],len=0
 for(let i=0;i<p.length;i++){const e=p[i],f=p[(i+1)%p.length],l=Math.hypot(f[0]-e[0],f[1]-e[1]);if(l>len){a=e;q=f;len=l}}
 let ux=(q[0]-a[0])/(len||1),uz=(q[1]-a[1])/(len||1)
 if(b.ridgeAcross&&p.length===4)[ux,uz]=[-uz,ux]
 return {origin:center(p),u:[ux,uz],v:[-uz,ux]}
}
export function roofTextureUV(axes:ReturnType<typeof roofAxes>,x:number,z:number):Point{
 const dx=x-axes.origin[0],dz=z-axes.origin[1];return [(dx*axes.u[0]+dz*axes.u[1])/2,(dx*axes.v[0]+dz*axes.v[1])/2]
}
export function interpretedRoof(b:Building,plan:TownscapePlan,top:number,_lod:Lod):RoofTriangle[]{
 if(plan.basis!=='inferred')return []
 if(plan.shape==='hip'&&b.points.length===4){
  // Six triangles, ridge entirely inside the convex measured quadrilateral.
  const p=b.points,c=p.map(a=>[a[0],top,a[1]] as [number,number,number])
  if(Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1])<Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1]))c.push(c.shift()!)
  const a:[number,number,number]=[(c[0][0]+c[3][0])/2,top+plan.rise,(c[0][2]+c[3][2])/2],z:[number,number,number]=[(c[1][0]+c[2][0])/2,top+plan.rise,(c[1][2]+c[2][2])/2]
  const q:[number,number,number]=[a[0]*.76+z[0]*.24,a[1],a[2]*.76+z[2]*.24],r:[number,number,number]=[z[0]*.76+a[0]*.24,z[1],z[2]*.76+a[2]*.24]
  return [[c[0],c[1],r],[c[0],r,q],[c[2],c[3],q],[c[2],q,r],[c[3],c[0],q],[c[1],c[2],r]]
 }
 // A fixed compact surface preserves the exact roof silhouette through all detail tiers.
 // Only the facade and accessory relief change with distance.
 return footprintRoof(b.points,top,{shape:'cross',rise:plan.rise},5)
}

export type RoofStamp={kind:'coping'|'plant'|'vent'|'skylight';x:number;z:number;y:number;w:number;h:number;d:number;angle:number;color:number}
const boundary=(p:Point,poly:Point[])=>Math.min(...poly.map((q,i)=>distSegment(...p,q,poly[(i+1)%poly.length])))
/** Roof objects are illustrative; safe rectangles are strictly inside the mapped shell. */
export function roofStamps(b:Building,plan:TownscapePlan,lod:Lod):RoofStamp[]{
 const kind=plan.architecture.kind,points=b.points,area=footprintArea(points),out:RoofStamp[]=[]
 if(plan.shape!=='flat'||!['commercial','industrial','civic','generic'].includes(kind)||b.height<3.2||area<85||profileFor(b))return out
 const tagged=kind==='industrial'||kind==='commercial',sign=Math.sign(points.reduce((s,p,i)=>s+p[0]*points[(i+1)%points.length][1]-p[1]*points[(i+1)%points.length][0],0))
 // Thin inward coping along long edges; all tiers retain that silhouette.
 const color=tagged?(kind==='industrial'?0x78827f:0xb1a18a):0xa5a299,h=tagged?.31:.17
 for(let i=0;i<points.length;i++){
  const a=points[i],q=points[(i+1)%points.length],dx=q[0]-a[0],dz=q[1]-a[1],l=Math.hypot(dx,dz);if(l<1.3)continue
  const x=(a[0]+q[0])/2-dz/l*sign*.15,z=(a[1]+q[1])/2+dx/l*sign*.15
  const inset=.35,w=l-inset*2,angle=Math.atan2(-dz,dx),d=.16
  if(w<=.2)continue
  const c=Math.cos(angle),s=Math.sin(angle);if([-1,-.5,0,.5,1].every(u=>[-1,1].every(v=>inPolygon(x+c*u*w/2+s*v*d/2,z-s*u*w/2+c*v*d/2,points))))out.push({kind:'coping',x,z,y:h/2,w,h,d,angle,color})
 }
 if(lod==='far'||!tagged||area<125)return out
 const axes=roofAxes(b),{u,v,origin}=axes,angle=Math.atan2(-u[1],u[0]),rng=seeded(featureSeed(...origin,14013))
 const coords=points.map(([x,z])=>[(x-origin[0])*u[0]+(z-origin[1])*u[1],(x-origin[0])*v[0]+(z-origin[1])*v[1]])
 const minU=Math.min(...coords.map(p=>p[0])),maxU=Math.max(...coords.map(p=>p[0])),minV=Math.min(...coords.map(p=>p[1])),maxV=Math.max(...coords.map(p=>p[1]))
 const limit=Math.min(lod==='near'?7:4,Math.max(1,Math.floor(area/240))),existing:RoofStamp[]=[]
 for(let i=0;i<36&&existing.length<limit;i++){
  const a=minU+(maxU-minU)*(.12+rng()*.76),q=minV+(maxV-minV)*(.12+rng()*.76),x=origin[0]+u[0]*a+v[0]*q,z=origin[1]+u[1]*a+v[1]*q
  const type=kind==='industrial'&&rng()<.38?'skylight':rng()<.67?'plant':'vent',w=type==='plant'?1.55:type==='skylight'?2.2:.62,d=type==='plant'?1.05:type==='skylight'?1.0:.62,h=type==='plant'?.69:type==='skylight'?.20:.44,r=Math.hypot(w,d)/2+.32
  if(!inPolygon(x,z,points)||boundary([x,z],points)<r||existing.some(p=>Math.hypot(p.x-x,p.z-z)<Math.hypot(p.w,p.d)/2+r+.4))continue
  const stamp:RoofStamp={kind:type,x,z,y:h/2,w,h,d,angle,color:type==='skylight'?0x769092:0xa4a9a2};existing.push(stamp);out.push(stamp)
 }
 return out
}

export type Canopy={u:number;y:number;w:number;depth:number;drop:number;stripes:number;color:number;accent:number}
export type FacadeBlock={u:number;y:number;w:number;h:number;d:number;depth:number;color:number}
/** Front openings and relief stay within the existing wall. Projection safety is checked by
 * the renderer against its global building/road index before emitting a canopy. */
export function townscapeOpenings(a:Architecture,length:number,height:number,front:boolean,base:Opening[]):Opening[]{
 if(!front||a.kind!=='industrial'||length<14||height<3.5)return base
 const n=Math.min(5,Math.max(2,Math.floor(length/8))),slot=length/n,doors:Opening[]=Array.from({length:n},(_,i)=>{const h=Math.min(3.65,height*.66);return {kind:'garage',u:(i+.5)*slot,y:h/2+.10,w:Math.min(4.6,slot*.73),h}})
 return [...doors,...base.filter(o=>o.kind==='window'&&doors.every(d=>Math.abs(d.u-o.u)>d.w/2+o.w/2||o.y-o.h/2>d.y+d.h/2+.18))]
}
export function canopyPlan(a:Architecture,length:number,height:number,openings:Opening[],seed:number):Canopy[]{
 if(a.kind!=='commercial'||length<5)return []
 const r=seeded(seed),palette=[0x4f7265,0x8e5850,0x536c81,0x8e7955],color=palette[Math.floor(r()*palette.length)],accent=0xd9cbb1
 // Low pitched storefront marquees. Do not cross window heads, upper bays or walls.
 return openings.filter(o=>o.kind==='display').slice(0,10).flatMap(o=>{
  const w=o.w+.24,y=o.y+o.h/2+.15,upper=openings.filter(q=>q.kind==='window'&&Math.abs(q.u-o.u)<q.w/2+w/2).reduce((min,q)=>Math.min(min,q.y-q.h/2),height)
  if(o.u-w/2<.12||o.u+w/2>length-.12||y+.16>upper-.06||y<2.0)return []
  return [{u:o.u,y,w,depth:.98,drop:.23,stripes:r()<.6?6:1,color,accent}]
 })
}
export function facadeBlocks(a:Architecture,length:number,height:number,front:boolean,openings:Opening[],lod:Lod):FacadeBlock[]{
 if(lod==='far'||!front||!['commercial','industrial'].includes(a.kind))return []
 const result:FacadeBlock[]=[],add=(u:number,y:number,w:number,h:number,d:number,depth:number,color:number)=>{
  if(u-w/2>=0&&u+w/2<=length&&y-h/2>=0&&y+h/2<=height&&w>.03&&h>.03)result.push({u,y,w,h,d,depth,color})
 }
 if(a.kind==='commercial'){
  const level=height/a.storeys,band=Math.min(.40,Math.max(.19,level*.13));add(length/2,level-band/2-.025,length-.12,band,.14,.21,0x777365)
  add(length/2,level-.03,length-.10,.06,.19,.23,a.trimColor)
  if(lod==='near')for(const o of openings.filter(o=>o.kind==='display')){for(const u of [-1,1])add(o.u+u*(o.w/2+.09),o.y,.11,o.h,.24,.12,0x554f45);add(o.u,o.y-o.h/2+.13,o.w,.22,.25,.08,0x686e60)}
 }else{
  for(const o of openings.filter(o=>o.kind==='garage')){
   add(o.u,o.y,o.w+.25,o.h+.16,.09,.14,0x6d7775)
   add(o.u,o.y,o.w,o.h,.19,.11,0x979e98)
   if(lod==='near'){for(let y=o.y-o.h/2+.33;y<o.y+o.h/2-.08;y+=.33)add(o.u,y,o.w,.035,.27,.035,0x727d7d);add(o.u,o.y+o.h/2-.10,o.w*.78,.14,.26,.04,0x556562)}
   for(const s of [-1,1])add(o.u+s*(o.w/2+.10),o.y,.13,o.h+.10,.20,.22,0x596360)
  }
  add(length/2,height-.18,length-.10,.24,.08,.18,0x65716c)
 }
 return result.slice(0,150)
}

/** Safe source-building street-facing previews, not additional discovery places. */
export function planTownscapeStudies(w:World,index:SpatialIndex,roads:RoadIndex,nearTree:(x:number,z:number,r:number)=>boolean):TownscapeStudy[]{
 const candidates:{id:TownscapeStudy['id'];b:Building;score:number}[]=[]
 if(!w.districtField)return []
 for(const b of w.buildings){if(profileFor(b)||b.landmark)continue
  const mid=center(b.points),dist=Math.hypot(...mid),kind=districtAt(w.districtField,...mid),plan=townscapePlan(b,kind),area=footprintArea(b.points)
  if(dist>3400||roads.distance(...mid,100,true)>65)continue
  const id=plan.basis==='inferred'&&plan.shape==='cross'&&kind==='residential'?'roof':plan.architecture.kind==='commercial'&&area>=60&&area<1900?'shop':plan.architecture.kind==='industrial'&&area>160&&area<6500?'works':null
  if(!id)continue
  const e=facingEdge(b,roads);if(e<0)continue;const p=b.points[e],q=b.points[(e+1)%b.points.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]);if(len<(id==='works'?12:id==='shop'?6:4))continue
  const previewOpenings=townscapeOpenings(plan.architecture,len,plan.wallHeight,true,facadeOpenings(plan.architecture,len,plan.wallHeight,true,e))
  const shopScore=id==='shop'?(canopyPlan(plan.architecture,len,plan.wallHeight,previewOpenings,featureSeed(...mid,1412)).length>0?50:0)+(b.amenity==='cafe'||b.amenity==='restaurant'||b.buildingType==='retail'?40:0)+(area<550?22:0):0
  candidates.push({id,b,score:(id==='roof'?b.points.length*8:id==='shop'?(b.name?35:0)+Math.min(len,24):Math.min(len,42))+Math.min(b.height,10)*3-dist*.009+shopScore})
 }
 const results:TownscapeStudy[]=[],surface=new SpatialIndex(w.water)
 for(const id of ['roof','shop','works'] as const){
  for(const {b} of candidates.filter(p=>p.id===id).sort((a,b)=>b.score-a.score)){
   const e=facingEdge(b,roads),p=b.points[e],q=b.points[(e+1)%b.points.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz),sign=Math.sign(b.points.reduce((s,a,i)=>s+a[0]*b.points[(i+1)%b.points.length][1]-a[1]*b.points[(i+1)%b.points.length][0],0)),ux=dx/len,uz=dz/len,nx=uz*sign,nz=-ux*sign,focus:Point=[(p[0]+q[0])/2,(p[1]+q[1])/2]
   let found:TownscapeStudy|undefined
   for(const d of (id==='shop'?[12,16,21,28,35,40]:[Math.max(14,Math.min(40,len*.74+b.height*.65)),28,21,16,12])){for(const offset of [0,-4,4,-8,8]){
    const point:Point=[focus[0]+nx*d+ux*offset,focus[1]+nz*d+uz*offset],road=roads.nearest(...point,80)
    if(!road||index.blocked(...point,.8)||surface.blocked(...point,.8)||nearTree(...point,1)||roads.clearance(...point,28)<.6||!point.every(Number.isFinite)||Math.abs(ground(w.terrain,...point)-ground(w.terrain,...focus))>3.0)continue
    let visible=true;for(let t=.06;t<.96;t+=.06){const x=focus[0]+(point[0]-focus[0])*t,z=focus[1]+(point[1]-focus[1])*t;if(index.blocked(x,z,.35)||nearTree(x,z,.7)){visible=false;break}}
    if(!visible)continue
    found={id,label:(id==='roof'?'Residential roof study':id==='shop'?'Storefront study':'Industrial works study')+' · '+road,building:b.name||'Mapped footprint',point,focus,pitch:Math.min(.20,Math.atan2(Math.max(1,b.height*.44-1.72),Math.hypot(point[0]-focus[0],point[1]-focus[1])))};break
   }if(found)break}
   if(found){results.push(found);break}
  }
 }
 return results
}

/** Narrow fascia along actual sloping-roof eaves; gable ends are left open to their
 * measured triangular masonry and no roof area is added to the footprint. */
export function eaveTrim(b:Building,plan:TownscapePlan):RoofStamp[]{
 if(plan.shape==='flat'||plan.shape==='cross'||!['house','outbuilding'].includes(plan.architecture.kind))return []
 const p=b.points,axes=roofAxes(b),out:RoofStamp[]=[]
 for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length],dx=q[0]-a[0],dz=q[1]-a[1],l=Math.hypot(dx,dz)
  if(l<1||plan.shape==='gable'&&Math.abs((dx*axes.u[0]+dz*axes.u[1])/l)<.65)continue
  out.push({kind:'coping',x:(a[0]+q[0])/2,z:(a[1]+q[1])/2,y:-.095,w:l-.07,h:.17,d:.18,angle:Math.atan2(-dz,dx),color:plan.architecture.trimColor})
 }
 return out
}


/** Find a clear street-level composition of a source footprint with an authored bay.
 * The location is factual; the rendered architectural additions are illustrative. */
export type ResidentialStudy={label:string;point:Point;focus:Point;pitch:number}
export function planResidentialStudy(w:World,index:SpatialIndex,roads:RoadIndex,nearTree:(x:number,z:number,r:number)=>boolean):ResidentialStudy|null{
 const surfaces=new SpatialIndex([...w.water,...w.parks,...w.parking]),candidates=[]
 for(const b of w.buildings){
  const mid=center(b.points),dist=Math.hypot(...mid)
  if(b.landmark||profileFor(b)||dist>2400||roads.distance(...mid,50,true)>45)continue
  const kind=w.districtField?districtAt(w.districtField,...mid):'mixed',plan=townscapePlan(b,kind),house=houseDesign(b,plan.architecture,plan.wallHeight,kind)
  if(house?.family!=='victorian'||plan.shape==='flat'||plan.architecture.finish!=='siding'||plan.wallHeight>7.9||b.buildingType==='apartments')continue
  const edge=facingEdge(b,roads);if(edge<0)continue
  const a=b.points[edge],q=b.points[(edge+1)%b.points.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz),sign=Math.sign(b.points.reduce((s,p,i)=>s+p[0]*b.points[(i+1)%b.points.length][1]-p[1]*b.points[(i+1)%b.points.length][0],0)),ux=dx/len,uz=dz/len,nx=uz*sign,nz=-ux*sign
  const openings=houseOpenings(house,plan.architecture,len,plan.wallHeight,true,edge),bay=bayPlan(house,len,plan.wallHeight,openings,featureSeed(...mid,0x52a8))
  if(!bay)continue
  if(![-bay.w/2,0,bay.w/2].every(t=>{const x=a[0]+ux*(bay.u+t)+nx*(bay.depth+.18),z=a[1]+uz*(bay.u+t)+nz*(bay.depth+.18);return !index.blocked(x,z,.15)&&!surfaces.blocked(x,z,.22)&&roads.clearance(x,z,26)>1.85&&!nearTree(x,z,.57)&&Math.abs(ground(w.terrain,x,z)-ground(w.terrain,...mid))<.75}))continue
  candidates.push({a,ux,uz,nx,nz,len,b,plan,score:Math.min(len,19)*2+plan.wallHeight*3-dist*.007+(kind==='heritage'?12:0)+(b.buildingType==='house'?55:0)+(plan.shape==='cross'||plan.shape==='gable'?18:0)})
 }
 for(const {a,ux,uz,nx,nz,len,b,plan} of candidates.sort((a,b)=>b.score-a.score)){
  const focus:Point=[a[0]+ux*len*.5,a[1]+uz*len*.5]
  for(const d of [14,18,22,11,26])for(const offset of [4,-4,0,7,-7]){
   const point:Point=[focus[0]+nx*d+ux*offset,focus[1]+nz*d+uz*offset],road=roads.nearest(...point,50)
   if(!road||roads.clearance(...point,28)<.65||roads.distance(...point,35,true)>18||index.blocked(...point,.8)||surfaces.blocked(...point,.8)||nearTree(...point,1)||Math.abs(ground(w.terrain,...point)-ground(w.terrain,...focus))>2)continue
   let clear=true;for(let t=.07;t<.99;t+=.07){const x=focus[0]+(point[0]-focus[0])*t,z=focus[1]+(point[1]-focus[1])*t;if(index.blocked(x,z,.35)||nearTree(x,z,.65)){clear=false;break}}
   if(clear)return {label:'Victorian residence study · '+road,point,focus,pitch:Math.min(.18,Math.atan2(plan.wallHeight*.49-1.72,Math.hypot(d,offset)))}
  }
 }
 return null
}
