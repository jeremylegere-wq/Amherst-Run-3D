import {featureSeed,center,seeded,type Building,type Point} from './world.ts'
import {type Architecture,type Opening} from './architecture.ts'
import type {Lod} from './tiles.ts'

/** Art direction for the mapped exterior. Labels describe the source tag or a generic facade,
 * never an inferred business name, logo, shop inventory, hours or current occupancy. */
export const SHOP_STYLES=[
 {id:'classic',label:'SHOPFRONT',frame:0x435950,sign:'#38564b',ink:'#ebdfbc',accent:'#a68959'},
 {id:'retail',label:'RETAIL',frame:0x685047,sign:'#725049',ink:'#f4dfb9',accent:'#c5a480'},
 {id:'contemporary',label:'STOREFRONT',frame:0x445a66,sign:'#3d5667',ink:'#e9e3cf',accent:'#aac5c3'},
 {id:'cafe',label:'CAFÉ',frame:0x665343,sign:'#514237',ink:'#f2dfb3',accent:'#c4945d'},
 {id:'dining',label:'DINING',frame:0x6d5046,sign:'#744f45',ink:'#f7e5bf',accent:'#d3b580'},
 {id:'service',label:'SERVICES',frame:0x52656b,sign:'#536970',ink:'#f0e9d4',accent:'#b8c9c1'}
] as const
export type ShopStyle=typeof SHOP_STYLES[number]
export const SHOP_GLASS_ATLAS={columns:4,rows:4,cellWidth:256,cellHeight:256,gutter:8} as const
export const SHOP_SIGN_ATLAS={columns:2,rows:4,cellWidth:512,cellHeight:128,gutter:8} as const
type Atlas={columns:number;rows:number;cellWidth:number;cellHeight:number;gutter:number}
export type ShopPanel={u:number;y:number;w:number;h:number;d:number;cell:number;kind:'glass'|'sign'}
export type ShopRelief={u:number;y:number;w:number;h:number;d:number;depth:number;color:number}
export type ShopPlan={style:ShopStyle;styleIndex:number;panels:ShopPanel[];relief:ShopRelief[];sign:ShopPanel|null}
export function storefrontStyle(b:Building):number{
 if(b.amenity==='cafe')return 3
 if(['restaurant','fast_food','pub'].includes(b.amenity??''))return 4
 if(['bank','fuel'].includes(b.amenity??''))return 5
 // Tags and deterministic coordinates guide art direction — not the specific goods sold.
 if(b.buildingType==='retail')return 1
 return [0,2][featureSeed(...center(b.points),19051)%2]
}
/** Reserve space for layered fascia and transom while remaining inside the existing measured wall.
 * Door openings and upper-floor geometry are unchanged. */
export function shopOpenings(a:Architecture,length:number,height:number,front:boolean,base:Opening[]):Opening[]{
 if(!front||a.kind!=='commercial'||length<5)return base
 const level=height/a.storeys
 if(level<2.7)return base
 return base.map(o=>{
  if(o.kind!=='display')return o
  const bottom=Math.max(.44,o.y-o.h/2),top=Math.min(o.y+o.h/2,level-.68,2.55)
  return top-bottom>=1.05?{...o,y:(top+bottom)/2,h:top-bottom}:o
 })
}
/** A ground-floor composition derived from the actual facade openings; no added building mass.
 * Mid retains the original atlas panels but removes most fine relief. */
export function shopPlan(b:Building,a:Architecture,length:number,height:number,openings:Opening[],lod:Lod):ShopPlan|null{
 if(lod==='far'||a.kind!=='commercial'||length<5||height<2.7)return null
 const displays=openings.filter(o=>o.kind==='display').slice(0,10)
 if(!displays.length)return null
 const styleIndex=storefrontStyle(b),style=SHOP_STYLES[styleIndex],r=seeded(featureSeed(...center(b.points),18729)),panels:ShopPanel[]=[],relief:ShopRelief[]=[]
 const put=(u:number,y:number,w:number,h:number,d:number,depth:number,color:number)=>{
  if(w>.015&&h>.015&&u-w/2>=0&&u+w/2<=length&&y-h/2>=0&&y+h/2<=height&&d+depth*.5<=.37)relief.push({u,y,w,h,d,depth,color})
 }
 for(const o of displays){
  const {u,y,w,h}=o,top=y+h/2,bot=y-h/2,cell=styleIndex*2+Math.floor(r()*2)
  panels.push({kind:'glass',u,y,w,h,d:.245,cell})
  // A shallow outer frame, base kickboard and an upper transom. The display art is a flat plane.
  const frame=style.frame,accent=a.trimColor
  for(const side of [-1,1])put(u+side*(w/2+.045),y,.09,h+.14,.254,.12,frame)
  put(u,top+.04,w+.15,.085,.254,.12,frame)
  put(u,bot-.055,w+.15,.11,.254,.14,frame)
  const sill=Math.max(.08,bot-.20);put(u,sill,w+.13,Math.min(.26,bot*.65),.245,.105,frame)
  if(lod==='near'){
   put(u,top-h*.24,w,.052,.265,.045,accent)
   put(u,y,.055,h,.262,.045,frame)
   for(const side of [-1,1])put(u+side*(w/2+.045),Math.max(.07,bot-.19),.14,.15,.255,.12,accent)
  }
 }
 const door=openings.find(o=>o.kind==='door'&&o.y-o.h/2<.4),groundTop=Math.max(...displays.map(o=>o.y+o.h/2),door?door.y+door.h/2:0),level=height/a.storeys
 const topLimit=Math.min(height-.14,level+.20,...openings.filter(o=>o.kind==='window'&&o.y>groundTop).map(o=>o.y-o.h/2-.15))
 // A sign remains above the pitched canopy head and any ground-floor window or entrance.
 const lower=Math.max(groundTop+.34,door?door.y+door.h/2+.16:0),sh=Math.min(.66,topLimit-lower)
 let sign:ShopPanel|null=null
 if(sh>=.30){
  const sw=Math.min(length-.5,sh*5.7,5.4),u=Math.max(sw/2+.20,Math.min(length-sw/2-.20,door?.u??length/2)),y=lower+sh/2
  sign={kind:'sign',u,y,w:sw,h:sh,d:.275,cell:styleIndex};panels.push(sign)
  put(u,y,sw+.12,sh+.10,.202,.11,style.frame)
  if(lod==='near'){put(u,y+sh*.5+.06,sw+.24,.045,.273,.10,a.trimColor);put(u,y-sh*.5-.052,sw+.24,.04,.273,.10,a.trimColor)}
 }
 return {style,styleIndex,panels,relief:relief.slice(0,lod==='near'?100:60),sign}
}
/** Canvas atlas quads respect polygon winding: text is readable from the outside in both cases. */
export function atlasUV(cell:number,atlas:Atlas,winding:number):Point[]{
 const c=cell%atlas.columns,r=Math.floor(cell/atlas.columns),x=atlas.cellWidth*atlas.columns,y=atlas.cellHeight*atlas.rows
 // Half a texel inside the padded artwork; mip gutters limit neighbouring cell bleed.
 const left=(c*atlas.cellWidth+atlas.gutter+.5)/x,right=((c+1)*atlas.cellWidth-atlas.gutter-.5)/x
 const low=1-((r+1)*atlas.cellHeight-atlas.gutter-.5)/y,high=1-(r*atlas.cellHeight+atlas.gutter+.5)/y
 return winding>0?[[right,low],[left,low],[left,high],[right,high]]:[[left,low],[right,low],[right,high],[left,high]]
}
