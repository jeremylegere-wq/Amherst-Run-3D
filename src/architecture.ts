import {center,featureSeed,seeded,type Building,type Footprint,type Point,RoadIndex} from './world.ts'
export type BuildingKind='house'|'outbuilding'|'industrial'|'commercial'|'civic'|'generic'
export type WallFinish='siding'|'brick'|'sandstone'|'stucco'|'metalSiding'
export type FacadePattern='regular'|'paired'|'wide'|'sparse'
export type Architecture={finish:WallFinish;pattern:FacadePattern;kind:BuildingKind;basis:'source-tag'|'source-name'|'geometry';variant:'clapboard'|'traditional'|'cottage'|'metal'|'storefront'|'plain';wallColor:number;roofColor:number;trimColor:number;storeys:number;shutters:boolean;porch:boolean;chimney:boolean}
export function footprintArea(p:Point[]){return Math.abs(p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0))/2}
export function classifyBuilding(b:Building):{kind:BuildingKind;basis:Architecture['basis']}{
 const type=b.buildingType||'yes',a=footprintArea(b.points),tag=(kind:BuildingKind)=>({kind,basis:'source-tag' as const})
 if(b.landmark||['church','school','hospital','government_office','train_station','stadium','military'].includes(type)||['school','place_of_worship','hospital','townhall','library'].includes(b.amenity||''))return tag('civic')
 if(['shed','garage','roof','service'].includes(type))return tag('outbuilding')
 if(['industrial','warehouse'].includes(type))return tag('industrial')
 if(['commercial','retail'].includes(type)||['restaurant','cafe','fast_food','bank','pub','fuel'].includes(b.amenity||''))return tag('commercial')
 if(['house','residential','apartments','semidetached_house','static_caravan'].includes(type))return tag('house')
 // A small explicit list of names from the pinned map, not current occupancy or inferred zoning.
 if(["Dayle's Dept. Store",'Amherst Shopping Centre','Amherst Town Square','Centennial Plaza'].includes(b.name??''))return {basis:'source-name',kind:'commercial'}
 if(['Four Fathers Memorial Library','County Museum','Amherst Fire Department','Spring Street Academy','E.B. Chandler Junior High School'].includes(b.name??''))return {basis:'source-name',kind:'civic'}
 return {basis:'geometry',kind:a<32&&b.height<5?'outbuilding':a<420&&b.height<10.8&&b.roof!=='flat'?'house':'generic'}
}
const pick=<A>(a:A[],r:()=>number)=>a[Math.floor(r()*a.length)]
/** Coordinates and source tags control the design. No LOD or traversal-order dependencies. */
export function architectureFor(b:Building):Architecture{
 const {kind,basis}=classifyBuilding(b),r=seeded(featureSeed(...center(b.points),62408)),area=footprintArea(b.points)
 const house=kind==='house',storeys=Math.max(1,Math.min(5,b.storeys||Math.round(b.height/(house?2.9:3.35))))
 const variant:Architecture['variant']=house?(storeys===1&&area<105?'cottage':r()<.47?'traditional':'clapboard'):kind==='industrial'?'metal':kind==='commercial'?'storefront':'plain'
 let wallColor=pick(house?[0xdad4c6,0xadbcc0,0xd0ba91,0xd4d9d2,0x9ba895,0xc7b5a7,0xb3b8c5,0x9e5750,0xe4dfce,0x718991]:kind==='industrial'?[0xa8aba6,0x84949b,0xc2c3b8,0xa6b0ae]:kind==='commercial'?[0xcab8a2,0x9c8a78,0xadb8b6,0xd0c4ad]:kind==='outbuilding'?[0xa5a195,0x9eaaa2,0xb9b5a8,0x816a54,0xb29a88]:[0xd1c5ae,0xb5b5aa,0xb7c5c6,0xd3cfc2],r)
 const roofColor=pick([0x424b50,0x555956,0x66564c,0x64656b,0x4a5558],r),trimColor=pick([0xe8e5d9,0xd0cabc,0xf1eee4,0xbec8c3],r)
 // Explicit source materials win. Other finishes are artistic interpretations, not a land-use claim.
 const source=b.sourceMaterial||(['brick','sandstone','clapboard'].includes(b.material)?b.material:'')
 const finish:WallFinish=source==='brick'?'brick':source==='sandstone'?'sandstone':source==='clapboard'?'siding':kind==='industrial'?'metalSiding':house||kind==='outbuilding'?'siding':pick<WallFinish>(['stucco','stucco','siding','brick'],r)
 if(finish==='brick')wallColor=pick([0x9d6354,0x9b7968,0xb18a73,0xa76d5e,0xb7a28b],r)
 if(finish==='sandstone')wallColor=pick([0xc4ad85,0xbfa689,0xb6a393,0xd1bc9c],r)
 if(finish==='stucco')wallColor=pick([0xd3c9b4,0xccccbc,0xaebbb7,0xb8b19d,0xb5b8c1,0xc4ae96],r)
 const pattern:FacadePattern=kind==='house'?variant==='cottage'?'wide':pick(['regular','paired','wide'],r):kind==='generic'?pick(['regular','paired','wide','sparse'],r):kind==='commercial'?'wide':'regular'
 return {kind,basis,variant,finish,pattern,wallColor,roofColor,trimColor,storeys,shutters:house&&variant==='traditional'&&r()<.72,porch:house&&area>70&&r()<.52,chimney:house&&b.roof!=='flat'&&r()<.58}
}
/** Prefer a sufficiently wide, outward-facing facade with a named road nearby. */
export function facingEdge(b:Footprint,roads:RoadIndex){
 const p=b.points,sign=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0)>0?1:-1
 let best=Infinity,index=-1
 for(let i=0;i<p.length;i++){const a=p[i],c=p[(i+1)%p.length],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz);if(l<3.0)continue
  const x=(a[0]+c[0])/2,z=(a[1]+c[1])/2,near=roads.distance(x,z,120,true),outside=roads.distance(x+dz/l*sign*4,z-dx/l*sign*4,120,true),score=near-.19*Math.min(l,20)+(outside>near?.9*(outside-near):0)
  if(score<best){best=score;index=i}
 }
 return index
}
export type Opening={kind:'window'|'door'|'garage'|'display';u:number;y:number;w:number;h:number}
/** Stable facade composition per edge. All sizes stay within the measured wall. */
export function facadeOpenings(a:Architecture,length:number,height:number,front:boolean,edge:number):Opening[]{
 if(length<2||height<2)return []
 const out:Opening[]=[],s=a.storeys,level=height/s
 if(a.kind==='outbuilding'){if(front&&length>2.8)out.push({kind:'garage',u:length*.5,y:Math.min(1.15,height*.39),w:Math.min(2.9,length*.68),h:Math.min(2.3,height*.78)});return out}
 if(a.kind==='industrial'){if(front&&length>5)out.push({kind:'garage',u:length*.32,y:Math.min(2,height*.37),w:Math.min(4.6,length*.45),h:Math.min(4,height*.74)})
  if(length>5)for(let i=0,n=Math.min(10,Math.floor(length/5));i<n;i++)out.push({kind:'window',u:(i+.5)*length/n,y:height*.8,w:Math.min(2,length/n*.52),h:Math.min(.9,height*.13)})
  return out}
 const spacing=a.pattern==='wide'?3.65:a.pattern==='sparse'?4.8:3.0
 const n=Math.max(1,Math.min(12,Math.floor(length/spacing)))
 const doorSlot=front?Math.floor((n-1)/2):-1
 for(let i=0;i<n;i++)for(let f=0;f<s;f++){
  const slot=length/n,paired=a.pattern==='paired'&&n>=3?(i%2===0?.105:-.105):0,u=(i+.5+paired)*slot,entry=f===0&&i===doorSlot
  if(entry&&height>=2.45&&level>=1.8){const h=Math.min(2.15,level*.82);out.push({kind:'door',u,y:h/2+.16,w:Math.min(1.0,length/n*.55),h});continue}
  if(f===0&&front&&a.kind==='commercial'){out.push({kind:'display',u,y:level*.52,w:Math.min(2.65,length/n*.8),h:Math.min(2.25,level*.78)});continue}
  const width=Math.min(a.pattern==='wide'?a.kind==='house'?1.48:2.05:a.kind==='house'?1.03:1.45,slot*(a.pattern==='wide'?.65:.50)),h=Math.min(a.pattern==='wide'&&a.kind==='house'?1.18:a.kind==='house'?1.48:1.65,level*.57)
  out.push({kind:'window',u,y:(f+.55)*level,w:width,h})
 }
 return out
}

/** Inferred path: stop at a nearby road verge, reject any obstructed route.
 * Paths never claim to be surveyed driveways or legal property boundaries.
 */
export function entrancePath(start:Point,normal:Point,clearance:(x:number,z:number)=>number,blocked:(x:number,z:number)=>boolean,max=24):Point[]|null{
 const first=clearance(...start);if(first<1.4||first>max+1.4)return null
 for(let d=.5;d<=max;d+=.5){
  const p:Point=[start[0]+normal[0]*d,start[1]+normal[1]*d]
  if(blocked(...p))return null
  const c=clearance(...p)
  if(c<=1.45&&c>=.65)return [start,p]
  if(c<.65||d>4&&c>first+1)return null
 }
 return null
}

/** Bounded illustrative service apron. Check the entire strip at half-metre intervals,
 * never cross the road, and reject a route that turns away from a nearby verge.
 * A shorter local hardstand is allowed when the road is out of reach.
 */
export function serviceApproach(start:Point,normal:Point,width:number,clearance:(x:number,z:number)=>number,blocked:(x:number,z:number)=>boolean,max=18):Point[]|null{
 const tangent:Point=[-normal[1],normal[0]],n=Math.max(2,Math.ceil(width/.5))
 const row=(d:number)=>Array.from({length:n+1},(_,i):Point=>{const u=width*(i/n-.5);return [start[0]+normal[0]*d+tangent[0]*u,start[1]+normal[1]*d+tangent[1]*u]})
 const first=clearance(...start);if(first<.9)return null
 let accepted=0
 for(let d=0;d<=max;d+=.5){
  const points=row(d)
  if(points.some(p=>blocked(...p)||clearance(...p)<.85))break
  accepted=d
  const c=clearance(start[0]+normal[0]*d,start[1]+normal[1]*d)
  if(c<1.7||d>=4.5&&c>=first-.3)break
 }
 if(accepted<1.5)return null
 // If unable to reach a verge, do not invent a long driveway.
 const end:Point=[start[0]+normal[0]*accepted,start[1]+normal[1]*accepted]
 const length=clearance(...end)<2.5?accepted:Math.min(accepted,4.5)
 return [start,[start[0]+normal[0]*length,start[1]+normal[1]*length]]
}
