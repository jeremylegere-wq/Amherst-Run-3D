import * as T from 'three'
import {QUALITY,type RenderQuality} from './quality.ts'
export type ShadowFrame={center:T.Vector3;position:T.Vector3;extent:number;far:number;texel:number;radius:number;normalBias:number;enabled:boolean}
/** A view-local, light-space snapped directional shadow frustum. Stable in small camera movements. */
export function shadowFrame(focus:T.Vector3,direction:T.Vector3,quality:RenderQuality,altitude=0,aerial=false):ShadowFrame{
 const d=direction.clone().normalize(),up=new T.Vector3(0,1,0),right=new T.Vector3().crossVectors(up,d).normalize()
 if(right.lengthSq()<.00001)right.set(1,0,0)
 const vertical=new T.Vector3().crossVectors(d,right).normalize()
 const nearExtent=quality==='ultra'?104:quality==='high'?96:quality==='balanced'?84:74,extent=aerial?Math.round(Math.min(240,nearExtent+Math.max(0,altitude)*.27)/8)*8:nearExtent
 const texel=2*extent/QUALITY[quality].shadows,step=texel*Math.max(16,Math.ceil(5/texel)),center=focus.clone()
 for(const axis of [right,vertical]){const p=focus.dot(axis);center.addScaledVector(axis,Math.round(p/step)*step-p)}
 const distance=Math.max(182,extent*1.95),position=center.clone().addScaledVector(d,distance)
 return {center,position,extent,far:distance+extent*2,texel,radius:quality==='ultra'?2.1:quality==='high'?1.65:quality==='balanced'?1.45:1.2,normalBias:Math.min(.16,Math.max(.055,texel*.88)),enabled:!aerial||altitude<390}
}
