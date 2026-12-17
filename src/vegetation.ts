import {featureSeed,seeded,type Tree} from './world.ts'
import type {Lod} from './tiles.ts'
export type TreeForm='rounded'|'spreading'|'upright'|'conifer'
type V=[number,number,number]
export type CrownPart={p:V;s:V;ry:number;color:[number,number,number];shape:'crown'|'needle';card?:boolean}
export type WoodPart={a:V;b:V;radius:number;color:[number,number,number]}
export type TreePlan={form:TreeForm;radius:number;trunkRadius:number;wood:WoodPart[];crowns:CrownPart[];cards:CrownPart[]}
export const CROWN_ENVELOPE=1.12
const palette:Record<TreeForm,[number,number,number]>={
 rounded:[.245,.43,.29],spreading:[.205,.43,.31],upright:[.265,.40,.29],conifer:[.30,.36,.235]
}
const limit=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
/** Original inferred forms. Source x/z and height are preserved; no botanical species claim. */
export function planTree(tree:Tree,woodland:boolean,lod:Lod):TreePlan{
 const [x,z,h]=tree,r=seeded(featureSeed(x,z,7843)),choice=r(),angle=r()*Math.PI*2
 const form:TreeForm=choice<(woodland?.36:.15)?'conifer':choice<(woodland?.58:.42)?'rounded':choice<.72?'spreading':'upright'
 const radius=h*(form==='spreading'?.32+r()*.065:form==='rounded'?.25+r()*.065:form==='upright'?.165+r()*.065:.16+r()*.065),trunkRadius=Math.max(.065,h*(form==='conifer'?.024:.023)),wood:WoodPart[]=[],crowns:CrownPart[]=[],cards:CrownPart[]=[]
 const [hue,sat,light]=palette[form],base:[number,number,number]=[hue+(r()-.5)*.04,sat+(r()-.5)*.14,light+(r()-.5)*.08]
 const col=(v=0):[number,number,number]=>[base[0]+(r()-.5)*.018,limit(base[1]+(r()-.5)*.08,.25,.65),limit(base[2]+v+(r()-.5)*.045,.14,.48)]
 const bark:[number,number,number]=[.095+r()*.045,.18+r()*.16,.30+r()*.13]
 const add=(a:V,b:V,rad:number)=>wood.push({a,b,radius:rad,color:bark})
 // Slight asymmetric leans without moving the rooted trunk.
 const lean=h*(form==='conifer'?.012:.035)*(r()-.15),dx=Math.cos(angle)*lean,dz=Math.sin(angle)*lean
 const trunkTip:V=[dx,h*(form==='conifer'?.85:.73),dz]
 if(lod==='near'){const fork:V=[dx*.22,h*.34,dz*.22],upper:V=[dx*.64,h*.57,dz*.64];add([0,0,0],fork,trunkRadius);add(fork,upper,trunkRadius*.67);add(upper,trunkTip,trunkRadius*.42)}
 else if(lod==='mid')add([0,0,0],trunkTip,trunkRadius)
 const crown=(px:number,py:number,pz:number,sx:number,sy:number,sz:number,ry:number,c:[number,number,number],shape:'crown'|'needle'='crown')=>{
  // Squeeze every canopy piece to the measured top; no arbitrary taller trees.
  const max=Math.max(.02,Math.min(py,h-py)/CROWN_ENVELOPE),horizontal=Math.max(.02,(h*.4-Math.hypot(px,pz))/CROWN_ENVELOPE),part:CrownPart={p:[px,py,pz],s:[Math.min(sx,horizontal),Math.min(sy,max),Math.min(sz,horizontal)],ry,color:c,shape};crowns.push(part);return part
 }
 if(form==='conifer'){
  const tiers=lod==='near'?4:lod==='mid'?2:1
  if(lod==='far')crown(0,h*.64,0,radius*.95,h*.32,radius*.95,angle,col(),'needle')
  else for(let i=0;i<tiers;i++){
   const f=i/(tiers-1),py=h*(.48+.38*f),sx=radius*(1.03-.69*f),sy=h*(.25-.075*f)
   crown(dx*f*.5,py,dz*f*.5,sx,sy,sx*(.91+r()*.12),angle+i*.73,col((f-.5)*.045),'needle')
  }
 }else if(lod==='far'){
  const py=form==='upright'?.65:.70,sy=(1-py)/CROWN_ENVELOPE
  crown(dx*.5,h*py,dz*.5,radius,sy*h,radius*(form==='spreading'?.83:.95),angle,col())
 }else{
  const top=form==='upright'?.83:.84,topHeight=h*(1-top)/CROWN_ENVELOPE
  crown(dx,h*top,dz,radius*(form==='upright'?.78:.62),topHeight,radius*.65,angle,col(.025))
  const count=lod==='mid'?2:form==='spreading'?6:form==='upright'?4:5
  const baseLift=form==='spreading'?.61:form==='upright'?.60:.64
  for(let i=0;i<count;i++){
   const a=angle+i*2.399963+r()*.35,f=(i%3)*.045,spread=radius*(lod==='mid'?.37:.38+r()*.20)*(form==='upright'?.65:1),px=dx*.65+Math.cos(a)*spread,pz=dz*.65+Math.sin(a)*spread,py=h*(baseLift+f+(r()-.5)*.09),sx=radius*(lod==='mid'?.71:.54+r()*.15),sy=h*(form==='upright'?.20:form==='spreading'?.125:.165)
   const part=crown(px,py,pz,sx,sy,sx*(.82+r()*.18),a,col((i%3-1)*.025))
   if(lod==='near'){
    const root:V=[dx*.28,h*(.34+.05*(i%3)),dz*.28];add(root,[px*.97,py-part.s[1]*.37,pz*.97],trunkRadius*(.27+r()*.12))
    // Fine outer silhouettes are only close-range and remain within the crown envelope.
    if(i<3&&h>3){const cp:V=[px+Math.cos(a)*part.s[0]*.38,py+part.s[1]*.12,pz+Math.sin(a)*part.s[0]*.38];const sh=Math.min(part.s[1]*1.38,(h-cp[1])*.90),sw=Math.min(part.s[0]*1.14,h*.4-Math.hypot(cp[0],cp[2]));if(sh>.15&&sw>.12)cards.push({p:cp,s:[sw,sh,1],ry:a+Math.PI/2,color:col(.008),shape:'crown',card:true})}
   }
  }
 }
 return {form,radius,trunkRadius,wood,crowns,cards}
}
