import {classifyBuilding,footprintArea} from './architecture.ts'
import {woodlandAt} from './landscape.ts'
import {center,distSegment,ground,SpatialIndex,RoadIndex,type World,type Point} from './world.ts'

/** Interpretive character, never surveyed zoning, ownership or current use. */
export const DISTRICTS=[
 {id:'heritage',label:'Historic townscape',color:'#b49476',tint:[1.03,.98,.92],note:'Look at the compact building fabric, individually interpreted civic façades and older street pattern.'},
 {id:'residential',label:'Residential fabric',color:'#a5bb91',tint:[1.04,1.04,.98],note:'Small footprints, varied rooflines, planted frontages and short open fences suggest the scale of a residential street.'},
 {id:'commercial',label:'Commercial fabric',color:'#d7bb8a',tint:[1.04,.97,.91],note:'Compare the wider shop façades, larger parking surfaces and illustrative planters with the compact town centre.'},
 {id:'industrial',label:'Industrial fabric',color:'#a0aeb7',tint:[.96,.97,.97],note:'Larger footprints, metal siding and illustrative service yards distinguish this landscape. No current business activity is claimed.'},
 {id:'mixed',label:'Mixed town fabric',color:'#a9a49e',tint:[1,.99,.97],note:'Different footprint sizes and building interpretations meet here.'},
 {id:'country',label:'Open countryside',color:'#bfc18a',tint:[1.07,1.02,.91],note:'Observe the transition from compact streets to open terrain, long sightlines and roadside grasses.'},
 {id:'woodland',label:'Woodland edge',color:'#547e66',tint:[.94,1,.96],note:'The inherited woodland mask and accepted tree locations shape the forest edge; scattered roadside details are illustrative.'},
] as const
export type DistrictKind=typeof DISTRICTS[number]['id']
export type DistrictField={x:number;z:number;step:number;nx:number;nz:number;cells:string}
export type DistrictStop={kind:DistrictKind;point:Point;focus:Point;board:Point;road:string}
const defs=DISTRICTS
export const districtDefinition=(kind:DistrictKind)=>defs.find(d=>d.id===kind)!
export function buildDistrictField(w:World,step=100):DistrictField{
 const [x,z,x1,z1]=w.bounds,nx=Math.ceil((x1-x)/step)+1,nz=Math.ceil((z1-z)/step)+1
 const scores=new Float32Array(nx*nz*5)
 for(const b of w.buildings){
  const [bx,bz]=center(b.points),a=footprintArea(b.points),{kind,basis}=classifyBuilding(b)
  if(kind==='outbuilding')continue
  const heritage=!!b.landmark||['Court House','Old Post Office','Dominion Building','First Baptist Church','County Museum','Station',"Dayle's Dept. Store","Trinity-St. Stephen's United Church"].includes(b.name??'')
  const k=heritage?0:kind==='house'?1:kind==='commercial'?2:kind==='industrial'?3:4
  const radius=heritage?270:235,weight=(heritage?10:kind==='house'?1.15:kind==='industrial'?Math.min(12,2+a/360):kind==='commercial'?Math.min(10,2+a/450):1.4)*(basis==='geometry'?.8:1)
  for(let j=Math.max(0,Math.floor((bz-z-radius)/step));j<=Math.min(nz-1,Math.ceil((bz-z+radius)/step));j++)for(let i=Math.max(0,Math.floor((bx-x-radius)/step));i<=Math.min(nx-1,Math.ceil((bx-x+radius)/step));i++){
   const d=Math.hypot(bx-x-i*step,bz-z-j*step);if(d<radius)scores[(j*nx+i)*5+k]+=weight*(1-d/radius)**1.35
  }
 }
 let cells=''
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const a=Array.from(scores.subarray((j*nx+i)*5,(j*nx+i+1)*5)),sum=a.reduce((s,v)=>s+v,0),max=Math.max(...a),k=a.indexOf(max)
  let wood=0;for(const dx of [-35,0,35])for(const dz of [-35,0,35])wood+=woodlandAt(w.terrain,x+i*step+dx,z+j*step+dz)
  cells+=String(sum<1.9?(wood>=4?6:5):a[0]>3.4&&a[0]>=max*.62?0:max/sum<.47?4:k)
 }
 return {x,z,step,nx,nz,cells}
}
export function validDistrictField(f:DistrictField){return Number.isFinite(f.x)&&Number.isFinite(f.z)&&Number.isFinite(f.step)&&f.step>0&&Number.isInteger(f.nx)&&Number.isInteger(f.nz)&&f.nx>1&&f.nz>1&&f.cells.length===f.nx*f.nz&&/^[0-6]+$/.test(f.cells)}
export function districtWeights(f:DistrictField,x:number,z:number){
 const fx=Math.max(0,Math.min(f.nx-1,(x-f.x)/f.step)),fz=Math.max(0,Math.min(f.nz-1,(z-f.z)/f.step)),i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,a=new Array<number>(defs.length).fill(0)
 for(const [dx,dz,w] of [[0,0,(1-u)*(1-v)],[1,0,u*(1-v)],[0,1,(1-u)*v],[1,1,u*v]])a[Number(f.cells[Math.min(f.nz-1,j+dz)*f.nx+Math.min(f.nx-1,i+dx)])]+=w
 return a
}
export function districtAt(f:DistrictField,x:number,z:number){const w=districtWeights(f,x,z);return defs[w.indexOf(Math.max(...w))].id}
export function blendDistrictTint(base:[number,number,number],f:DistrictField|undefined,x:number,z:number):[number,number,number]{
 if(!f)return base
 const weights=districtWeights(f,x,z)
 return base.map((v,i)=>v*weights.reduce((s,w,k)=>s+w*defs[k].tint[i],0)) as [number,number,number]
}
/** Choose safe, deterministic roadside vantage points on inherited named roads. */
export function planDistrictStops(w:World,f:DistrictField,index:SpatialIndex,roads:RoadIndex,nearTree:(x:number,z:number,r:number)=>boolean):DistrictStop[]{
 const best=new Map<DistrictKind,{score:number;stop:DistrictStop}>(),surface=new SpatialIndex([...w.water,...w.parking,...w.parks])
 const clear=(p:Point,r:number)=>p[0]>w.bounds[0]+5&&p[0]<w.bounds[2]-5&&p[1]>w.bounds[1]+5&&p[1]<w.bounds[3]-5&&!index.blocked(...p,r)&&!surface.blocked(...p,r)&&roads.clearance(...p,20)>r+1.5&&!nearTree(...p,r+.5)&&!w.rails.some(line=>line.slice(1).some((b,i)=>distSegment(...p,line[i],b)<r+3))
 for(const road of w.roads){if(!road.name||road.bridge||/motorway|trunk|service|track|path|link/.test(road.type))continue
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<20)continue
   const ux=dx/len,uz=dz/len
   for(let d=10;d<len-8;d+=25){
    const cx=a[0]+ux*d,cz=a[1]+uz*d,kind=districtAt(f,cx,cz),distance=Math.hypot(cx,cz)
    if(kind==='mixed'||distance>5600||((kind==='country'||kind==='woodland')&&distance<1300))continue
    const strength=districtWeights(f,cx,cz)[defs.findIndex(d=>d.id===kind)]
    if(strength<.72)continue
    for(const side of [-1,1]){
     const off=road.width/2+3.2,x=cx+uz*off*side,z=cz-ux*off*side,point:Point=[x,z],board:Point=[x+ux*4,z+uz*4],focus:Point=[cx+ux*20,cz+uz*20]
     if(districtAt(f,x,z)!==kind||!clear(point,.8)||!clear(board,1)||Math.abs(ground(w.terrain,x,z)-ground(w.terrain,...board))>.7)continue
     const score=strength*200-distance*(kind==='country'||kind==='woodland'?.012:.032)+(kind==='heritage'?Math.max(0,15-distance*.05):0)
     if(score>(best.get(kind)?.score??-Infinity))best.set(kind,{score,stop:{kind,point,focus,board,road:road.name}})
    }
   }
  }
 }
 return defs.flatMap(d=>best.get(d.id)?.stop??[])
}
