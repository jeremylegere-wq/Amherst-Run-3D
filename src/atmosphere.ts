import * as T from 'three'

export type Weather='clear'|'overcast'|'fog'|'rain'
export type Climate={cloud:number;haze:number;near:number;far:number;wind:number;rain:number;wet:number;sun:number}
export const climates:Record<Weather,Climate>={
 clear:{cloud:.36,haze:.05,near:145,far:900,wind:.27,rain:0,wet:0,sun:1},
 overcast:{cloud:.88,haze:.56,near:95,far:630,wind:.62,rain:0,wet:0,sun:.32},
 fog:{cloud:.76,haze:.88,near:24,far:230,wind:.12,rain:0,wet:.14,sun:.14},
 rain:{cloud:.98,haze:.72,near:48,far:430,wind:.92,rain:1,wet:1,sun:.16}
}
export const weatherNames:Record<Weather,string>={clear:'Clear',overcast:'Overcast',fog:'Maritime fog',rain:'Rain'}
export const wrapHour=(hour:number)=>((hour%24)+24)%24
export function formatHour(hour:number){const m=Math.floor(wrapHour(hour)*60+1e-6)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
/** A complete simulated solar day in four real minutes. Time does not follow the user's clock. */
export function advanceHour(hour:number,seconds:number){return wrapHour(hour+Math.max(0,seconds)*.1)}
/** Local solar hour, fixed illustrative late-summer declination; x east, y up, z south. */
export function solarDirection(hour:number,latitude:number,declination=16):T.Vector3{
 const lat=T.MathUtils.degToRad(latitude),dec=T.MathUtils.degToRad(declination),h=(wrapHour(hour)-12)*Math.PI/12
 return new T.Vector3(-Math.cos(dec)*Math.sin(h),Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(h),Math.sin(lat)*Math.cos(dec)*Math.cos(h)-Math.cos(lat)*Math.sin(dec)).normalize()
}
const smooth=(v:number,a:number,b:number)=>T.MathUtils.smoothstep(v,a,b)
export function blendClimate(from:Climate,to:Climate,t:number):Climate{
 const k=T.MathUtils.clamp(t,0,1),out={...from};for(const name of Object.keys(out) as (keyof Climate)[])out[name]=T.MathUtils.lerp(from[name],to[name],k)
 return out
}
export type AtmosphereSample={direction:T.Vector3;lightDirection:T.Vector3;sky:T.Color;horizon:T.Color;fog:T.Color;sunColor:T.Color;hemiSky:T.Color;hemiGround:T.Color;intensity:number;moonIntensity:number;ambient:number;environment:number;night:number;twilight:number;sunGlow:number;stars:number;climate:Climate}
export function sampleAtmosphere(hour:number,latitude:number,climate:Climate):AtmosphereSample{
 const direction=solarDirection(hour,latitude),elev=direction.y,day=smooth(elev,-.12,.24),sunrise=smooth(elev,-.10,.07)*(1-smooth(elev,.13,.48)),night=1-smooth(elev,-.13,.09),star=1-smooth(elev,-.28,-.06)
 const sky=new T.Color(0x101b38).lerp(new T.Color(0x5590bf),day),horizon=new T.Color(0x35465f).lerp(new T.Color(0xc8dee8),day).lerp(new T.Color(0xf4ad77),sunrise*.85)
 sky.lerp(new T.Color(0x748baf),sunrise*.40)
 const graySky=new T.Color(0x364250).lerp(new T.Color(0x9eabb1),day),grayHorizon=new T.Color(0x465063).lerp(new T.Color(0xc0c7c4),day)
 sky.lerp(graySky,climate.haze*.82);horizon.lerp(grayHorizon,climate.haze*.95);sky.multiplyScalar(1-climate.rain*.26);horizon.multiplyScalar(1-climate.rain*.19)
 const fog=horizon.clone().lerp(grayHorizon,climate.haze*.45)
 const sunColor=new T.Color(0x9cb8ef).lerp(new T.Color(0xfff0da),day).lerp(new T.Color(0xffb775),sunrise*.9)
 // Use a soft blue moon key at night, rather than a below-ground directional light.
 const lightDirection=direction.clone();lightDirection.y=Math.max(.12,lightDirection.y);lightDirection.normalize()
 return {direction,lightDirection,sky,horizon,fog,sunColor,hemiSky:new T.Color(0x687ea9).lerp(new T.Color(0xc5d8ea),day),hemiGround:new T.Color(0x343d48).lerp(new T.Color(0x847961),day),intensity:(3.0*smooth(elev,-.035,.40)+1.08*sunrise*smooth(elev,-.025,.10))*climate.sun,moonIntensity:.25*night*(.5+.5*climate.sun),ambient:T.MathUtils.lerp(.40,1.13,day)*(1-climate.rain*.16)+climate.haze*.54*day,environment:T.MathUtils.lerp(.10,.25,day),night,twilight:sunrise,sunGlow:smooth(elev,-.08,.08)*climate.sun,stars:star*(1-climate.haze*.85),climate}
}
export function fogRange(climate:Climate,altitude:number,aerial:boolean){return {near:climate.near+(aerial?Math.max(0,altitude)*.85:0),far:aerial?climate.far+Math.max(0,altitude)*1.25:Math.min(climate.far,780)}}

