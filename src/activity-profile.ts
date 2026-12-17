import {DISTRICTS,districtWeights,type DistrictField,type DistrictKind} from './districts.ts'

export const VEHICLE_FORMS=['sedan','wagon','pickup','van'] as const
export const PERSON_ROLES=['commuter','shopper','worker','stroller'] as const
export type VehicleForm=typeof VEHICLE_FORMS[number]
export type PersonRole=typeof PERSON_ROLES[number]
export type ActivityPeriod='overnight'|'morning'|'daytime'|'evening'
export type ActivityProfile={cars:number;people:number;parkPeople:number;parked:number;vehicleWeights:number[];personWeights:number[];speed:number;walkSpeed:number;period:ActivityPeriod}
type LocalPattern={cars:number;people:number;parked:number;vehicles:number[];roles:number[]}
/** Artistic urban character, not traffic counts, employment or measured business hours. */
const local:Record<DistrictKind,LocalPattern>={
 heritage:{cars:12,people:19,parked:.68,vehicles:[.50,.29,.13,.08],roles:[.34,.37,.09,.20]},
 residential:{cars:9,people:12,parked:.49,vehicles:[.39,.35,.20,.06],roles:[.33,.12,.10,.45]},
 commercial:{cars:14,people:20,parked:.85,vehicles:[.42,.26,.19,.13],roles:[.23,.56,.14,.07]},
 industrial:{cars:11,people:7,parked:.64,vehicles:[.18,.14,.41,.27],roles:[.11,.07,.73,.09]},
 mixed:{cars:11,people:15,parked:.65,vehicles:[.42,.29,.19,.10],roles:[.31,.33,.21,.15]},
 country:{cars:4,people:1,parked:.15,vehicles:[.22,.23,.46,.09],roles:[.16,.04,.34,.46]},
 woodland:{cars:2,people:0,parked:.12,vehicles:[.18,.25,.45,.12],roles:[.13,.04,.18,.65]},
}
const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v))
const smooth=(v:number)=>{v=clamp(v);return v*v*(3-2*v)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
// Hour knots wrap continuously around midnight: cars, walkers, parks, parking.
const schedule:[[number,number,number,number,number],...Array<[number,number,number,number,number]>]=[
 [0,.19,.06,.00,.30],[5,.22,.06,.00,.29],[7.7,1,.55,.22,.70],[10.5,.89,.96,.80,.95],
 [13,.94,1,1,1],[16,.98,.91,.88,.91],[18,1,.69,.68,.70],[20,.55,.41,.35,.48],
 [22,.28,.12,.06,.35],[24,.19,.06,0,.30]
]
export function activityPeriod(hour:number):ActivityPeriod{const h=((hour%24)+24)%24;return h<5.5||h>=22?'overnight':h<10?'morning':h<17?'daytime':'evening'}
export function activityProfile(field:DistrictField|undefined,x:number,z:number,hour:number,wetness=0):ActivityProfile{
 const h=Number.isFinite(hour)?((hour%24)+24)%24:12,wet=clamp(Number.isFinite(wetness)?wetness:0),w=field?districtWeights(field,x,z):[0,0,0,0,1,0,0]
 let i=1;while(schedule[i][0]<h)i++
 const a=schedule[i-1],b=schedule[i],t=smooth((h-a[0])/(b[0]-a[0])),factor=(k:number)=>mix(a[k],b[k],t)
 const sum=(k:'cars'|'people'|'parked')=>DISTRICTS.reduce((s,d,j)=>s+w[j]*local[d.id][k],0)
 const roleWeights=PERSON_ROLES.map((_,k)=>DISTRICTS.reduce((s,d,j)=>s+w[j]*local[d.id].roles[k],0))
 const period=activityPeriod(h)
 // Role mix changes smoothly too. Shopping and relaxed walking are daytime biases.
 const daylight=smooth((h-6)/4)*(1-smooth((h-18)/4)),commute= Math.max(1-Math.min(1,Math.abs(h-8)/2.6),1-Math.min(1,Math.abs(h-17.5)/2.7),0)
 roleWeights[0]*=1+commute*.75;roleWeights[1]*=.35+daylight*.95;roleWeights[3]*=(.35+daylight*.85)*(1-wet*.60)
 return {cars:Math.round(clamp(sum('cars')*factor(1),0,14)),people:Math.round(clamp(sum('people')*factor(2)*(1-wet*.62),0,20)),
  parkPeople:Math.round(8*factor(3)*(1-wet*.83)),parked:clamp(sum('parked')*factor(4)),vehicleWeights:VEHICLE_FORMS.map((_,k)=>DISTRICTS.reduce((s,d,j)=>s+w[j]*local[d.id].vehicles[k],0)),
  personWeights:roleWeights,speed:1-wet*.22,walkSpeed:1-wet*.06,period}
}
export function weightedChoice<T>(values:readonly T[],weights:readonly number[],random:number):T{
 let sum=weights.reduce((s,v)=>s+Math.max(0,v),0)*clamp(random,0,.999999999)
 for(let i=0;i<values.length;i++){sum-=Math.max(0,weights[i]??0);if(sum<0)return values[i]}return values[0]
}
export const DEFAULT_ACTIVITY:ActivityProfile={cars:14,people:20,parkPeople:8,parked:.7,vehicleWeights:[.5,.23,.16,.11],personWeights:[.35,.25,.16,.24],speed:1,walkSpeed:1,period:'daytime'}
