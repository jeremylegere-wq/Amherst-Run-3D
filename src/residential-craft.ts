import {porchPlan,type HouseDesign} from './house-design.ts'
import type {Opening} from './architecture.ts'
import {seeded} from './world.ts'

/** Small, authored architectural vocabulary. All dimensions are visual interpretations. */
export type BayPlan={window:Opening;u:number;w:number;face:number;depth:number;bottom:number;top:number;cap:number}
export type LocalRect={u:number;d:number;w:number;depth:number}
export function bayPlan(house:HouseDesign,length:number,height:number,openings:Opening[],seed:number):BayPlan|null{
 if(house.family!=='victorian'||length<5.8||height<4.8||seed%5===0)return null
 const windows=openings.filter(o=>o.kind==='window'&&o.y<3.2).sort((a,b)=>a.y-b.y||a.u-b.u)
 for(const o of windows){
  const w=Math.min(2.52,o.w+.79,length*.42),face=w*.58,depth=.62+(seed%4)*.10,bottom=o.y-o.h/2-.29,top=o.y+o.h/2+.23,cap=top+.23
  if(o.u-w/2<.24||o.u+w/2>length-.24||bottom<house.foundation+.08||cap>height-.12)continue
  const porch=porchPlan(house,length,height,openings)
  if(porch&&Math.abs(porch.u-o.u)<(porch.w+w)/2+.15)continue
  if(openings.some(p=>p!==o&&Math.abs(p.u-o.u)<(w+p.w)/2+.12&&p.y+p.h/2>bottom&&p.y-p.h/2<cap+.12))continue
  return {window:o,u:o.u,w,face,depth,bottom,top,cap}
 }
 return null
}
/** Inferred planting islands, not surveyed lot lines. Leave entrances, bay windows and exits open. */
export function gardenPlan(house:HouseDesign,length:number,openings:Opening[],seed:number,clear:(u:number,d:number)=>boolean,bay?:BayPlan|null):LocalRect[]{
 if(house.family==='simple'||length<4.5)return []
 const r=seeded(seed),door=openings.find(o=>o.kind==='door')
 if(!door)return []
 const occupied=[{u:door.u,w:house.porch?3.6:2.25},...(bay?[{u:bay.u,w:bay.w+.25}]:[])]
 const out:LocalRect[]=[]
 for(const u of [length*.22,length*.77,length*.49]){
  const w=Math.min(3.1,Math.max(1.4,length*.23)),depth=.88+r()*.22,d=1.38+r()*.28
  if(u-w/2<.18||u+w/2>length-.18||occupied.some(o=>Math.abs(o.u-u)<(o.w+w)/2+.28)||out.some(o=>Math.abs(o.u-u)<(o.w+w)/2+.32))continue
  let safe=true
  for(let i=0;i<=Math.ceil(w/.4);i++)for(let j=0;j<=3;j++)if(!clear(u-w/2+i*w/Math.ceil(w/.4),d-depth/2+j*depth/3))safe=false
  if(safe)out.push({u,d,w,depth})
  if(out.length>=2)break
 }
 return out
}
