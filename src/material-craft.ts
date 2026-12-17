import type {Lod} from './tiles.ts'
export type WallBand={y:number;tone:number}
/** A subtle wall-base weathering gradient and upper facade exposure, without modifying wall
 * vertices at the measured silhouette. Tone multiplies the existing linear source colour. */
export function wallBands(bottom:number,base:number,top:number,lod:Lod,seed:number):WallBand[]{
 if(lod==='far'||top-base<1.5||top-bottom<1.7)return [{y:bottom,tone:1},{y:top,tone:1}]
 const h=top-base,variation=((seed%101)/100-.5)*.07
 const points=[{y:bottom,tone:.70+variation},{y:Math.min(top-.5,base+.27),tone:.81+variation},{y:Math.min(top-.22,base+Math.min(1.15,h*.27)),tone:.96+variation},{y:top,tone:1.01+variation}]
 return points.filter((p,i)=>i===0||p.y>points[i-1].y+.02)
}
