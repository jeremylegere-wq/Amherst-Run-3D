import {center,distSegment,inPolygon,type Building,type Point,type World,ground,type RoadIndex,type SpatialIndex} from './world.ts'
import {type Opening} from './architecture.ts'
import {type HouseDesign,type PorchPlan} from './house-design.ts'

type V=[number,number,number]
type Style='queen-anne'|'second-empire'|'classical'|'maritime'
export type SignatureResidence={id:string;style:Style;street:string;anchor:Point;front:number;wall:number;trim:number;accent:number;roof:number;family:HouseDesign['family'];dormers:number[];dormerWidth:number;porchFraction:number;source:string}
export const SIGNATURE_RESIDENCES:readonly SignatureResidence[]=[
 {id:'victoria-queen',style:'queen-anne',street:'Victoria St E',anchor:[710.425,-678.925],front:3,wall:0xbab79a,trim:0xf3ead8,accent:0x8a5145,roof:0x444851,family:'victorian',dormers:[.48,.77],dormerWidth:1.76,porchFraction:.97,source:'Queen Anne Revival: Canadian Register 8257 / 15656'},
 {id:'church-mansard',style:'second-empire',street:'Church St',anchor:[879.15,590.725],front:2,wall:0xd9d4c6,trim:0xece8dd,accent:0x6f777a,roof:0x4e545f,family:'victorian',dormers:[.21,.50,.79],dormerWidth:1.35,porchFraction:.43,source:'Second Empire: Canadian Register 15306'},
 {id:'church-classical',style:'classical',street:'Church St',anchor:[696.65,477.4],front:2,wall:0xe5dfcc,trim:0xf3ebdf,accent:0x53645e,roof:0x4e5051,family:'classical',dormers:[.50],dormerWidth:2.2,porchFraction:.86,source:'Classical doorway and pedimented dormers: Canadian Register 8298 / 8255'},
 {id:'spring-maritime',style:'maritime',street:'Spring St',anchor:[1317.9,-288.875],front:1,wall:0x9daeb1,trim:0xf5eee0,accent:0x5a686a,roof:0x625a54,family:'vernacular',dormers:[.31,.69],dormerWidth:1.45,porchFraction:.77,source:'Clapboard, gabled roof and wood casings: Maritime architectural vocabulary'}
]
/** Exact centroid of a selected pinned footprint; not an address match or identification of the registered heritage property. */
export function signatureFor(b:Pick<Building,'points'|'landmark'|'name'>):SignatureResidence|undefined{
 if(b.points.length!==4||b.landmark||b.name)return
 const m=center(b.points);return SIGNATURE_RESIDENCES.find(s=>Math.hypot(m[0]-s.anchor[0],m[1]-s.anchor[1])<.015)
}
export function signatureHouse(d:HouseDesign,s:SignatureResidence):HouseDesign{
 return {...d,family:s.family,color:s.wall,trim:s.trim,roof:s.roof,porch:true,foundation:.43,sash:s.style==='classical'?1:2,door:s.style==='queen-anne'?5:2}
}
/** Keep the original footprint and total measured/inherited envelope. */
export function signatureRoof(b:Building,s:SignatureResidence,rise:number){
 const p=Array.from({length:4},(_,j)=>b.points[(s.front+j)%4]),c=center(p),at=(p:Point,y:number):V=>[p[0],y,p[1]]
 const ring=(inset:number,y:number)=>p.map(q=>at([q[0]+(c[0]-q[0])*inset,q[1]+(c[1]-q[1])*inset],y))
 const bottom=ring(0,0),roof:V[][]=[],gable:V[][]=[]
 const band=(a:V[],b:V[])=>{for(let j=0;j<4;j++){const k=(j+1)%4;roof.push([a[j],a[k],b[k]],[a[j],b[k],b[j]])}}
 if(s.style==='second-empire'||s.style==='queen-anne'){
  const mid=ring(s.style==='second-empire'?.30:.53,rise*(s.style==='second-empire'?.76:.73)),top=ring(s.style==='second-empire'?.76:.88,rise)
  band(bottom,mid);band(mid,top);roof.push([top[0],top[1],top[2]],[top[0],top[2],top[3]])
 }else{
  const mid=(a:V,b:V):V=>[(a[0]+b[0])/2,rise,(a[2]+b[2])/2],l=mid(bottom[0],bottom[3]),r=mid(bottom[1],bottom[2])
  roof.push([bottom[0],bottom[1],r],[bottom[0],r,l],[bottom[2],bottom[3],l],[bottom[2],l,r])
  gable.push([bottom[3],bottom[0],l],[bottom[1],bottom[2],r])
 }
 return {roof,gable,rise}
}
/** Ray-height sampling uses the actual triangles, never an assumed rectangular elevation. */
export function roofHeightAt(roof:V[][],x:number,z:number):number|null{
 for(const [a,b,c] of roof){
  const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2],det=dx*ez-dz*ex
  if(Math.abs(det)<1e-8)continue
  const u=((x-a[0])*ez-(z-a[2])*ex)/det,v=(dx*(z-a[2])-dz*(x-a[0]))/det
  if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])
 }
 return null
}
export function frontFrame(b:Pick<Building,'points'>,edge:number){
 const p=b.points,a=p[edge],q=p[(edge+1)%p.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz),sign=Math.sign(p.reduce((s,z,i)=>s+z[0]*p[(i+1)%p.length][1]-z[1]*p[(i+1)%p.length][0],0))||1,ux=dx/len,uz=dz/len,nx=uz*sign,nz=-ux*sign
 return {a,len,ux,uz,nx,nz,sign,at:(u:number,h:number,d:number):V=>[a[0]+ux*u+nx*d,h,a[1]+uz*u+nz*d]}
}
export type Dormer={id:string;front:V[];back:V[];ridge:V;backRidge:V;window:V[];gable:boolean;accent:number;trim:number}
export function signatureDormers(b:Building,s:SignatureResidence,roof:ReturnType<typeof signatureRoof>):Dormer[]{
 const f=frontFrame(b,s.front),out:Dormer[]=[]
 for(const [i,fraction] of s.dormers.entries()){
  const u=f.len*fraction,w=Math.min(s.dormerWidth,f.len*.24),h=Math.min(1.35,roof.rise*.48),cap=Math.min(.52,roof.rise*.18),frontD=s.style==='second-empire'?.28:.55,backD=frontD+(s.style==='second-empire'?1.18:1.85)
  const corners=[f.at(u-w/2,0,-frontD),f.at(u+w/2,0,-frontD),f.at(u-w/2,0,-backD),f.at(u+w/2,0,-backD)]
  const heights=corners.map(v=>roofHeightAt(roof.roof,v[0],v[2]))
  if(heights.some(y=>y===null))continue
  const bottom=Math.max(heights[0]!,heights[1]!)+.04,top=bottom+h,ridgeY=top+cap
  if(ridgeY>roof.rise-.04)continue
  const front=[f.at(u-w/2,bottom,-frontD),f.at(u+w/2,bottom,-frontD),f.at(u+w/2,top,-frontD),f.at(u-w/2,top,-frontD)],back=[f.at(u-w/2,heights[2]!, -backD),f.at(u+w/2,heights[3]!, -backD),f.at(u+w/2,Math.max(top,heights[3]!),-backD),f.at(u-w/2,Math.max(top,heights[2]!),-backD)],ridge=f.at(u,ridgeY,-frontD),backRidge=f.at(u,Math.max(ridgeY,heights[2]!,heights[3]!),-backD)
  if(backRidge[1]>roof.rise+1e-6)continue
  const ww=w*.64,lo=bottom+.12,hi=top-.14,window=[f.at(u-ww/2,lo,-frontD+.026),f.at(u+ww/2,lo,-frontD+.026),f.at(u+ww/2,hi,-frontD+.026),f.at(u-ww/2,hi,-frontD+.026)]
  if(hi-lo>.38)out.push({id:s.id+':'+i,front,back,ridge,backRidge,window,gable:true,accent:s.accent,trim:s.trim})
 }
 return out
}
export type Turret={base:V[];eave:V[];tip:V;windows:V[][]}
export function signatureTurret(b:Building,s:SignatureResidence,rise:number):Turret|null{
 if(s.style!=='queen-anne'||rise<2.6)return null
 const p=b.points,f=frontFrame(b,s.front),depth=distSegment(...center(p),p[s.front],p[(s.front+1)%4]),radius=Math.min(1.48,f.len*.105,depth*.31),v=f.at(radius+1.16,0,-radius-1.15),x=v[0],z=v[2]
 const ring=(y:number,r:number)=>Array.from({length:8},(_,i):V=>[x+Math.cos(i*Math.PI/4)*r,y,z+Math.sin(i*Math.PI/4)*r])
 const base=ring(rise*.11,radius),eave=ring(rise*.64,radius),tip:V=[x,rise,z]
 if(base.some(v=>!inPolygon(v[0],v[2],p)||Math.min(...p.map((a,j)=>distSegment(v[0],v[2],a,p[(j+1)%p.length])))<.10))return null
 const windows:V[][]=[]
 for(let j=0;j<8;j++){const k=(j+1)%8,a=base[j],q=base[k],point=(t:number,y:number):V=>[a[0]+(q[0]-a[0])*t+(a[0]+q[0]-2*x)*.011,y,a[2]+(q[2]-a[2])*t+(a[2]+q[2]-2*z)*.011]
  windows.push([point(.18,rise*.30),point(.82,rise*.30),point(.82,rise*.57),point(.18,rise*.57)])
 }
 return {base,eave,tip,windows}
}
export function signatureOpenings(s:SignatureResidence,openings:Opening[],height:number):Opening[]{
 // A verandah shelters the ground-floor windows; shift their heads below its ledger.
 const door=openings.find(o=>o.kind==='door');if(!door)return openings
 const threshold=door.y+door.h/2-.04,storey=height*.51
 return openings.map(o=>o.kind==='window'&&o.y<storey?{...o,y:Math.min(o.y,threshold-o.h/2)}:o)
}
export function signaturePorch(s:SignatureResidence,d:HouseDesign,len:number,height:number,openings:Opening[]):PorchPlan|null{
 const door=openings.find(o=>o.kind==='door');if(!door||len<5)return null
 const w=Math.min(len-.29,Math.max(2.6,len*s.porchFraction)),u=Math.max(w/2+.14,Math.min(len-w/2-.14,door.u)),floor=door.y-door.h/2,roof=door.y+door.h/2+.36
 const above=openings.filter(o=>o.kind==='window'&&o.y-o.h/2>door.y+door.h/2+.04&&Math.abs(o.u-u)<o.w/2+w/2).reduce((a,o)=>Math.min(a,o.y-o.h/2-.14),height)
 if(Math.abs(door.u-u)>w/2-door.w/2-.14||roof+.12>above||roof+.12>height)return null
 return {u,w,depth:s.style==='queen-anne'?1.85:1.55,floor,roof,drop:.35,covered:true,steps:Math.max(1,Math.min(4,Math.ceil(floor/.18)))}
}
/** A camera for every hand-selected footprint; a real road-adjacent clear position and sightline. */
export type SignatureVisit={id:string;label:string;point:Point;focus:Point;pitch:number}
export function planSignatureVisits(w:World,index:SpatialIndex,roads:RoadIndex,nearTree:(x:number,z:number,r:number)=>boolean):SignatureVisit[]{
 const surfaces=new Index([...w.water,...w.parking,...w.parks]),out:SignatureVisit[]=[]
 for(const s of SIGNATURE_RESIDENCES){const b=w.buildings.find(b=>signatureFor(b)?.id===s.id);if(!b)continue
  const f=frontFrame(b,s.front),focusV=f.at(f.len*.5,0,0),focus:Point=[focusV[0],focusV[2]]
  outer:for(const d of [17,21,14,25,29])for(const off of [5,-5,8,-8,0]){const q=f.at(f.len*.5+off,0,d),point:Point=[q[0],q[2]]
   if(roads.clearance(...point,28)<.65||roads.distance(...point,35,true)>18||index.blocked(...point,.8)||surfaces.blocked(...point,.8)||nearTree(...point,1)||Math.abs(ground(w.terrain,...point)-ground(w.terrain,...focus))>2)continue
   let clear=true;for(let t=.07;t<.99;t+=.07){const x=focus[0]+(point[0]-focus[0])*t,z=focus[1]+(point[1]-focus[1])*t;if(index.blocked(x,z,.35)||nearTree(x,z,.65)){clear=false;break}}
   if(!clear)continue
   const name={'queen-anne':'Queen Anne','second-empire':'Second Empire','classical':'Classical Revival','maritime':'Maritime vernacular'}[s.style]
   out.push({id:s.id,label:name+' house study · '+s.street,point,focus,pitch:Math.min(.21,Math.atan2(b.height*.55-1.72,Math.hypot(d,off)))})
   break outer
  }
 }
 return out
}
import {SpatialIndex as Index} from './world.ts'
