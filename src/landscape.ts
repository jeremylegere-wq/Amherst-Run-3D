import {ground,featureSeed,type Terrain} from './world.ts'
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(t:number)=>t*t*(3-2*t)
function noise(x:number,z:number,scale:number,salt:number){
 const i=Math.floor(x/scale),j=Math.floor(z/scale),u=smooth(x/scale-i),v=smooth(z/scale-j)
 const at=(a:number,b:number)=>featureSeed(a,b,salt)/4294967295
 return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v)
}
export function woodlandAt(t:Terrain,x:number,z:number){
 const i=Math.max(0,Math.min(t.nx-1,Math.round((x-t.x)/t.step))),j=Math.max(0,Math.min(t.nz-1,Math.round((z-t.z)/t.step)))
 return t.woodland?.[j*t.nx+i]??0
}
/** Artistic material blend. Woodland is sourced; flat low ground is a visual heuristic, not a wetland dataset. */
export function landscapeTint(t:Terrain,x:number,z:number):[number,number,number]{
 const h=ground(t,x,z),slope=Math.hypot(ground(t,x+12.5,z)-ground(t,x-12.5,z),ground(t,x,z+12.5)-ground(t,x,z-12.5))/25
 const n=noise(x,z,47,357),macro=noise(x,z,220,927),small=noise(x,z,13,63),wood=woodlandAt(t,x,z),low=clamp((13-h)/12)*clamp((.08-slope)/.08)
 // Cooler deep woodland, warm lowland grasses, and lighter open ground.
 const patch=noise(x,z,92,1551),edge=noise(x,z,26,1507),dry=(patch-.5)*.16*(1-wood)
 const brightness=.84+.18*n+.11*macro+.09*small+.09*edge
 return [brightness*mix(mix(.95,1.15,low),.61,wood)*(1+dry),brightness*mix(mix(1.02,.94,low),.82,wood)*(1-dry*.42),brightness*mix(mix(.86,.60,low),.73,wood)*(1-dry*.65)]
}

