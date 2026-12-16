import {type Architecture,type Opening} from './architecture.ts'
export type FacadePart={u:number;y:number;d:number;w:number;h:number;depth:number;color:number}
/** Close-range relief pieces for ordinary streets, not extra building footprint or parcel data. */
export function facadeCraft(a:Architecture,length:number,height:number,front:boolean,openings:Opening[]):FacadePart[]{
 if(!Number.isFinite(length)||!Number.isFinite(height)||length<3||height<2.5)return []
 const parts:FacadePart[]=[],trim=a.trimColor
 const put=(u:number,y:number,d:number,w:number,h:number,depth:number,color:number)=>{
  if(w>.02&&h>.02&&depth>.01&&u-w/2>=-.015&&u+w/2<=length+.015&&y-h/2>=0&&y+h/2<=height+.015&&d+depth*.5<=.42)parts.push({u,y,d,w,h,depth,color})
 }
 if(a.kind==='commercial'&&front){
  const level=height/a.storeys,h=Math.min(.28,level*.13),y=level-.20
  put(length*.5,y,.16,length-.08,h,.31,0x7c7666)
  put(length*.5,y+h*.7,.20,length-.06,.075,.30,trim)
 }
 if(front&&a.kind==='house'&&a.variant==='traditional'&&height>4.7){
  const level=height/a.storeys;for(let y=level;y<height-.4;y+=level)put(length*.5,y,.067,length-.08,.115,.16,trim)
 }
 if(front&&['civic','generic','commercial'].includes(a.kind)&&a.finish!=='metalSiding'&&height>4.3){
  put(length*.5,height-.32,.14,length-.09,.19,.25,trim)
  if(a.storeys>1)for(let y=height/a.storeys;y<height-.6;y+=height/a.storeys)put(length*.5,y,.065,length-.08,.09,.14,trim)
 }
 for(const o of openings){
  const {u,y,w,h}=o,top=y+h/2,bottom=y-h/2
  if(o.kind==='display'&&front&&a.kind==='commercial'){
   const sill=Math.max(.16,bottom-.10);put(u,sill,.20,w+.14,.17,.32,0x777a6d)
   put(u,bottom+.17,.225,w,.32,.08,0x5a645b);put(u,top-h*.24,.218,w,.055,.035,trim)
   for(const x of [-.33,.33])put(u+w*x,y,.219,.055,h,.047,trim)
   for(const side of [-1,1]){put(u+side*(w/2+.10),y,.17,.10,h+.17,.29,trim);put(u+side*(w/2+.10),top+.07,.20,.21,.14,.30,trim)}
  }else if(o.kind==='door'){
   if(a.kind==='house'){put(u,top+.075,.20,w+.26,.15,.28,trim);put(u,y+h*.27,.21,w*.63,h*.18,.045,0x547074);put(u,y-h*.21,.23,w*.56,h*.30,.035,a.variant==='traditional'?0x8a6c50:0x64645b)}
   else if(a.kind==='commercial'&&front){put(u,top-.25,.22,w,.075,.055,trim);put(u,top-.14,.222,w*.73,.14,.050,0x5b7478)}
  }else if(o.kind==='window'){
   if(a.kind==='house'){
    put(u,top+.075,.17,w+.24,.13,.27,trim)
    if(a.variant==='traditional'){put(u,bottom-.11,.22,w+.35,.09,.28,trim);for(const side of [-1,1])put(u+side*w*.24,y+h*.21,.228,.035,h*.42,.032,trim)}
   }else if((a.kind==='commercial'||a.kind==='civic'||a.kind==='generic')&&front){
    put(u,top+.07,.17,w+.24,.13,.30,trim);if(a.storeys>1)put(u,top+.17,.15,w*.60,.08,.18,trim)
   }
  }
 }
 return parts.slice(0,160)
}
