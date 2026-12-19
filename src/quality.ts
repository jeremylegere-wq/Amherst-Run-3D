export type RenderQuality='ultra'|'high'|'balanced'|'economy'
export const renderQuality=(value:unknown):RenderQuality=>value==='ultra'||value==='economy'||value==='balanced'||value==='high'?value:'high'
export const QUALITY={
 ultra:{pixelRatio:2,scale:1,shadows:4096,msaa:8},
 high:{pixelRatio:1.6,scale:1,shadows:2048,msaa:4},
 balanced:{pixelRatio:1.25,scale:.85,shadows:1536,msaa:2},
 economy:{pixelRatio:1,scale:.7,shadows:1024,msaa:0}
} as const
export function qualityPixelRatio(device:number,q:RenderQuality){
 const ratio=Number.isFinite(device)&&device>0?device:1
 return Math.min(ratio,QUALITY[q].pixelRatio)*QUALITY[q].scale
}
/** Never allocate multisampling not advertised by both the chosen color and depth formats. */
export function chooseSamples(supported:number[],q:RenderQuality){
 return Math.max(0,...supported.filter(n=>Number.isFinite(n)&&n<=QUALITY[q].msaa&&n>=0))
}

