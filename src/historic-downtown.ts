import type {Footprint} from './world.ts'
import type {Lod} from './tiles.ts'
export type V=[number,number,number]
export type HistoricSurface={kind:'brick'|'sandstone'|'roof';vertices:V[]}
export const ARMOURY_ENTRY_FRACTION=.155
/** The pinned rectangle is interpreted as a low brick drill hall and a stone entrance block.
 * Bilinear interpolation uses all four source corners, avoiding a bounding rectangle approximation. */
export function armouryMass(b:Pick<Footprint,'points'|'height'>,front:number){
 if(b.points.length!==4||front<0)return null
 const p=Array.from({length:4},(_,i)=>b.points[(front+i)%4]),h=b.height,
  eave=h*.64,entry=h*.90,tower=h*1.16,rise=h-eave,split=ARMOURY_ENTRY_FRACTION
 const at=(u:number,v:number,y:number):V=>[(1-v)*(p[0][0]+(p[1][0]-p[0][0])*u)+v*(p[3][0]+(p[2][0]-p[3][0])*u),y,(1-v)*(p[0][1]+(p[1][1]-p[0][1])*u)+v*(p[3][1]+(p[2][1]-p[3][1])*u)]
 const surfaces:HistoricSurface[]=[],add=(kind:HistoricSurface['kind'],...vertices:V[])=>{
  const unique=vertices.filter((v,i)=>!vertices.slice(0,i).some(q=>q.every((n,j)=>Math.abs(n-v[j])<1e-8)))
  if(unique.length>=3)surfaces.push({kind,vertices:unique})
 }
 const wall=(u:number,v:number,U:number,Vv:number,lo:number,hi:number,kind:HistoricSurface['kind'])=>add(kind,at(u,v,lo),at(U,Vv,lo),at(U,Vv,hi),at(u,v,hi))
 const cap=(u:number,v:number,U:number,Vv:number,y:number,kind:HistoricSurface['kind'])=>add(kind,at(u,v,y),at(U,v,y),at(U,Vv,y),at(u,Vv,y))
 wall(0,0,1,0,0,entry,'sandstone')
 for(const u of [0,1]){wall(u,0,u,split,0,entry,'sandstone');wall(u,split,u,1,0,eave,'brick')}
 wall(0,1,1,1,0,eave,'brick');cap(0,0,1,split,entry,'roof')
 // Four sloping planes, front and rear closed by masonry. The hall ridge fits the source height.
 const cross=[[0,eave],[.19,eave+rise*.71],[.50,h],[.81,eave+rise*.71],[1,eave]]
 for(let i=0;i<cross.length-1;i++){const [u,y]=cross[i],[U,Y]=cross[i+1];add('roof',at(u,split,y),at(U,split,Y),at(U,1,Y),at(u,1,y))
  add('brick',at(u,1,eave),at(U,1,eave),at(U,1,Y),at(u,1,y))
  // Only the portion of the front gable above the entry roof is exposed.
  if(Math.max(y,Y)>entry){const lo=y>=entry?u:u+(U-u)*(entry-y)/(Y-y),hi=Y>=entry?U:u+(U-u)*(entry-y)/(Y-y)
   add('sandstone',at(lo,split,entry),at(hi,split,entry),at(hi,split,Math.max(Y,entry)),at(lo,split,Math.max(y,entry)))
  }
 }
 // Close the stone entrance rear where it stands above the hall's eave. Roof passes through this wall only internally.
 wall(0,split,1,split,eave,entry,'sandstone')
 const towers=([[.035,.205],[.795,.965]] as const).map(([u,U])=>({u,U,v:0,Vv:split*.60}))
 for(const t of towers){
  const {u,U,v,Vv}=t
  wall(u,v,U,v,entry,tower,'sandstone');wall(U,v,U,Vv,entry,tower,'sandstone');wall(U,Vv,u,Vv,entry,tower,'sandstone');wall(u,Vv,u,v,entry,tower,'sandstone');cap(u,v,U,Vv,tower,'roof')
 }
 return {surfaces,at,eave,entry,tower,split,towers}
}
export type MarketBay={u:number;width:number;entry:boolean;cell:number}
export function marketBays(length:number,height:number,lod:Lod):MarketBay[]{
 if(length<6||height<6||lod==='far')return []
 const n=Math.max(4,Math.min(12,Math.round(length/3.35))),space=length/n
 return Array.from({length:n},(_,i)=>({u:(i+.5)*space,width:Math.min(3.6,space*.88),entry:i===Math.floor(n/2)||i===0,cell:i%2+2}))
}
export function historicOpeningCell(seed:number,level:number){return 44+(seed+level)%4+((seed+level*3)%7===0?12:0)}
