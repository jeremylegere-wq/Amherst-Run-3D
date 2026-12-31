import type {Architecture,Opening} from './architecture.ts'
import type {Lod} from './tiles.ts'

/** Reuse the previously empty 24 cells of the existing 8x8 domestic glazing atlas. */
export const COMMERCIAL_CELL_START=40
export const COMMERCIAL_CELL_COUNT=24
export const commercialCellStyle=(cell:number)=>(cell-COMMERCIAL_CELL_START)%12
export const commercialCellLit=(cell:number)=>cell>=COMMERCIAL_CELL_START+12
export const commercialAtlasEligible=(a:Architecture)=>['commercial','civic','generic'].includes(a.kind)
export function commercialWindowCell(a:Architecture,seed:number){
 const style=a.finish==='brick'?4+(seed%4):a.finish==='sandstone'?seed%4:8+seed%4
 return COMMERCIAL_CELL_START+style+(Math.floor(seed/11)%5===0?12:0)
}
export function commercialArchTop(style:number,x:number){
 const segmental=style>=4&&style<8
 return segmental?28-13*Math.sqrt(Math.max(0,1-((x-64)/46)**2)):22
}
export function commercialPaneReflectivity(cell:number,x:number,y:number){
 if(cell<COMMERCIAL_CELL_START||cell>=COMMERCIAL_CELL_START+COMMERCIAL_CELL_COUNT)return 0
 const style=commercialCellStyle(cell),variant=style%4
 if(x<18||x>=110||y<commercialArchTop(style,x)||y>=111)return 0
 if(y>=61&&y<67||x>=62&&x<66||variant===1&&(x>=40&&x<44||x>=84&&x<88)||variant===2&&y>=39&&y<43)return 0
 return variant===3&&y<72?.45:.88
}
export type CommercialWindowPlan={cell:number;w:number;h:number;depth:number;sill:boolean;lintel:boolean}
/** Preserve every original opening centre; expanded trim remains inside the mapped facade.
 * The road-facing close tier carries real projecting relief; side/rear and mid are atlas-only. */
export function commercialWindowPlan(a:Architecture,o:Opening,length:number,height:number,front:boolean,lod:Lod,seed:number):CommercialWindowPlan|null{
 if(!commercialAtlasEligible(a)||o.kind!=='window'||lod==='far')return null
 const w=Math.min(o.w+.26,2*Math.min(o.u,length-o.u)-.035),h=Math.min(o.h+.30,2*Math.min(o.y,height-o.y)-.035)
 if(w<o.w||h<o.h||w<.35||h<.38)return null
 const cell=commercialWindowCell(a,seed)
 return {cell,w,h,depth:.072,sill:lod==='near'&&front&&o.y-h/2>.10,lintel:lod==='near'&&front&&(a.finish==='sandstone'||a.finish==='brick')&&o.y+h/2+.08<height}
}
