import {type Architecture,type Opening,footprintArea} from './architecture.ts'
import {type Building,center,featureSeed,seeded} from './world.ts'
import type {DistrictKind} from './districts.ts'
import type {Lod} from './tiles.ts'

/** Original design families, not building-level survey claims. The geographic shell remains authoritative. */
export type HouseFamily='vernacular'|'classical'|'victorian'|'bungalow'|'simple'
export type HouseDesign={family:HouseFamily;color:number;roof:number;trim:number;foundation:number;sash:number;door:number;porch:boolean}
export function houseDesign(b:Building,a:Architecture,wallHeight:number,district:DistrictKind):HouseDesign|null{
 if(a.kind!=='house'||b.landmark)return null
 const r=seeded(featureSeed(...center(b.points),0x527da)),area=footprintArea(b.points),roll=r(),historic=district==='heritage'
 const family:HouseFamily=b.buildingType==='static_caravan'?'simple':wallHeight<3.7?(roll<.70?'bungalow':'simple'):wallHeight>5.0&&area>110&&roll<(historic?.57:.24)?'victorian':roll<.47?'classical':'vernacular'
 const pale=[0xe9e7df,0xece9df,0xdce2df,0xc5c9c4,0xe0d6c1,0xd6dcd7,0xb8c9c8,0xc6c9d0,0xd8d1bc,0xe5ddd0],accent=[0x9faaa0,0x9b6051,0x7f959d,0xb1b7a4,0xc1af8d]
 const colors=family==='victorian'?[...pale.slice(4),...accent]:[...pale,...pale.slice(0,5),...accent.slice(0,3)]
 const pick=(v:number[])=>v[Math.floor(r()*v.length)]
 const color=a.finish==='siding'?pick(colors):a.wallColor
 return {family,color,roof:pick([0x4e5051,0x505555,0x555957,0x4b5155,0x5d5b56,0x67635d]),trim:pick([0xf1eee4,0xf5f3ed,0xe7e7df]),foundation:pick([.32,.39,.46,.53]),sash:Math.floor(r()*4),door:Math.floor(r()*8),porch:family!=='simple'&&area>55&&wallHeight>2.7&&r()<(family==='victorian'?.88:family==='bungalow'?.46:.67)}
}
/** Stable upper and lower openings, bounded within actual wall, independently of LOD. */
export function houseOpenings(d:HouseDesign,a:Architecture,length:number,height:number,front:boolean,edge:number):Opening[]{
 if(length<1.9||height<2.1)return []
 const floors=Math.max(1,Math.min(a.storeys,Math.floor((height-d.foundation)/2.05))),level=(height-d.foundation)/floors
 const out:Opening[]=[],spacing=d.family==='bungalow'?3.8:d.family==='victorian'?2.65:3.15
 const n=Math.max(1,Math.min(9,Math.floor(length/spacing+.28))),slot=length/n
 const doorSlot=front?(d.family==='classical'?Math.floor(n/2):d.family==='victorian'&&n>=3?n-1:0):-1
 for(let f=0;f<floors;f++)for(let i=0;i<n;i++){
  const u=(i+.5)*slot,low=d.foundation+f*level
  if(f===0&&i===doorSlot&&level>=2.02){
   const h=Math.min(2.08,level-.13),w=Math.min(.97,slot*.61)
   out.push({kind:'door',u,y:low+h/2,w,h});continue
  }
  const wide=d.family==='bungalow'||(d.family==='victorian'&&front&&i===0&&f===0)
  const w=Math.min(slot*.60,wide?1.65:d.family==='classical'?.99:1.12),h=Math.min(level*.66,wide?1.22:1.55),y=low+level*.57
  if(u-w/2>.13&&u+w/2<length-.13&&y+h/2<height-.06)out.push({kind:'window',u,y,w,h})
 }
 return out
}
/** 16 day cells, 16 night cells and 8 doors, 40 total. */
export function windowCell(d:HouseDesign,seed:number,wide:boolean){
 const sash=wide?3:d.family==='victorian'?2:d.family==='classical'?1:0
 return (seed%100<23?16:0)+sash*4+(Math.floor(seed/100)+d.sash)%4
}
export const doorCell=(d:HouseDesign)=>32+d.door
export type PorchPlan={u:number;w:number;depth:number;floor:number;roof:number;drop:number;covered:boolean;steps:number}
/** Respect façade bounds and upstairs openings. External clearance is tested in the renderer. */
export function porchPlan(d:HouseDesign,length:number,height:number,openings:Opening[]):PorchPlan|null{
 const door=openings.find(o=>o.kind==='door');if(!door)return null
 const w=Math.min(length-.34,d.porch?d.family==='victorian'?4.2:3.2:1.42),u=Math.max(w/2+.15,Math.min(length-w/2-.15,door.u)),floor=door.y-door.h/2
 if(w<1.2||Math.abs(u-door.u)>w/2-door.w/2-.08)return null
 const roof=door.y+door.h/2+.28,above=openings.filter(o=>o.kind==='window'&&o.y>door.y&&Math.abs(o.u-u)<o.w/2+w/2).reduce((y,o)=>Math.min(y,o.y-o.h/2-.10),height)
 const covered=d.porch&&roof+.12<=above&&roof+.12<=height
 return {u,w,depth:covered?1.36:.85,floor,roof,drop:.26,covered,steps:Math.max(1,Math.min(4,Math.ceil(floor/.18)))}
}
/** Bounds on the horizontal gable triangle at the proposed attic sash. */
export function atticWindow(d:HouseDesign,width:number,rise:number,lod:Lod){
 if(lod==='far'||rise<1.38||width<3.0||d.family==='simple'||d.family==='bungalow')return null
 const h=Math.min(.78,rise*.38),y=Math.max(h/2+.12,rise*.40),w=Math.min(.88,width*(1-(y+h/2)/rise)*.64)
 return w>=.4&&y+h/2<rise-.10?{w,h,y}:null
}
