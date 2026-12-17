import {featureSeed,seeded,ground,SpatialIndex,RoadIndex,type Point,type Overview} from './world.ts'
import type {Lod,TilePayload} from './tiles.ts'
import {railClear,crossingsFor} from './railway.ts'
type V=[number,number,number]
export const roadBands=(lod:Lod)=>lod==='near'?[-.5,-.28,0,.28,.5]:lod==='mid'?[-.5,0,.5]:[-.5,.5]
export function pavementTint(x:number,z:number,across:number):[number,number,number]{
 const wheel=Math.exp(-(((Math.abs(across)-.28)/.13)**2)),edge=Math.pow(Math.min(1,Math.abs(across)*2),3),macro=.034*Math.sin(x*.033+z*.019)+.026*Math.cos(z*.059-x*.023)+.015*Math.sin((x+z)*.27),tone=.97-.115*wheel+.13*edge+macro
 return [tone,tone*.998,tone*1.014]
}
export function sidewalkUV(p:V,tx:number,tz:number):Point{return [(p[0]*-tz+p[2]*tx)/1.5,(p[0]*tx+p[2]*tz)/1.75]}
export function roadSurface(a:Point,b:Point,width:number,lod:Lod,g:(x:number,z:number)=>number){
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<.03||width<=0)return null
 const tx=(b[0]-a[0])/length,tz=(b[1]-a[1])/length,n=Math.max(1,Math.ceil(length/2.8)),bands=roadBands(lod).map(v=>v*width)
 const at=(s:number,o:number):V=>{const x=a[0]+tx*s-tz*o,z=a[1]+tz*s+tx*o;return [x,g(x,z)+.25,z]}
 const rows=Array.from({length:n+1},(_,i)=>bands.map(o=>at(i*length/n,o)))
 const height=(along:number,offset:number)=>{const q=Math.max(0,Math.min(n,along/length*n)),row=Math.min(n-1,Math.floor(q)),u=q-row;let k=0;while(k<bands.length-2&&offset>bands[k+1])k++;const v=Math.max(0,Math.min(1,(offset-bands[k])/(bands[k+1]-bands[k]))),p=rows[row],r=rows[row+1];return v>=u?p[k][1]*(1-v)+p[k+1][1]*(v-u)+r[k+1][1]*u:p[k][1]*(1-u)+r[k+1][1]*v+r[k][1]*(u-v)}
 return {length,tx,tz,bands,n,rows,at,height}
}
export const MAX_STREET_WEAR=72
export type StreetWear={kind:'patch'|'cover';a:Point;b:Point;width:number;along:number;offset:number;halfLength:number;halfWidth:number;road:string;point:Point;seed:number}
export function planStreetWear(w:Overview,tile:TilePayload,index:SpatialIndex,roads:RoadIndex):StreetWear[]{
 const b=tile.cellBounds;if(!b)return [];const out:StreetWear[]=[],crossings=crossingsFor(w),water=new SpatialIndex(w.water)
 for(const road of tile.roads??[]){if(!road.name||road.bridge||road.type==='lane'||road.surface==='gravel'||road.width<4.5)continue
  for(let i=1;i<road.points.length;i++){const a=road.points[i-1],q=road.points[i],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<15)continue;const tx=(q[0]-a[0])/l,tz=(q[1]-a[1])/l
   for(let s=7;s<l-6;s+=29){const r=seeded(featureSeed(a[0]+tx*s,a[1]+tz*s,15061)),kind=r()<.35?'cover':'patch',halfLength=kind==='cover'?.31:.65+r()*.64,halfWidth=kind==='cover'?.31:.38+r()*.36,offset=(r()<.5?-1:1)*road.width*.24,along=s+(r()-.5)*2.8,point:Point=[a[0]+tx*along-tz*offset,a[1]+tz*along+tx*offset]
    if(Math.abs(offset)+halfWidth>road.width/2-.5||Math.abs(offset)-halfWidth<.34)continue
    const samples:Point[]=[];for(const u of [-1,0,1])for(const v of [-1,0,1])samples.push([point[0]+tx*u*halfLength-tz*v*halfWidth,point[1]+tz*u*halfLength+tx*v*halfWidth])
    if(samples.some(p=>p[0]<b[0]+.1||p[0]>b[2]-.1||p[1]<b[1]+.1||p[1]>b[3]-.1||index.blocked(...p,.18)||water.blocked(...p,.2)||!railClear(crossings,...p,3)||roads.clearance(...p,12)>-.3||roads.project(...p,12)?.road.name!==road.name))continue
    if((w.marks??[]).some(m=>Math.hypot(m.x-point[0],m.z-point[1])<9)||out.some(o=>Math.hypot(o.point[0]-point[0],o.point[1]-point[1])<8))continue
    const heights=samples.map(p=>ground(w.terrain,...p));if(Math.max(...heights)-Math.min(...heights)>.32)continue
    out.push({kind,a,b:q,width:road.width,along,offset,halfLength,halfWidth,road:road.name,point,seed:featureSeed(...point,151)});if(out.length>=MAX_STREET_WEAR)return out
   }
  }
 }
 return out
}
export function streetWearTriangles(w:StreetWear,lod:Lod,g:(x:number,z:number)=>number,conformed=false):{vertices:[V,V,V];tone:number}[]{
 if(lod==='far'||lod==='mid'&&w.kind==='cover')return []
 const s=roadSurface(w.a,w.b,w.width,lod,g);if(!s)return []
 const at=(u:number,v:number):V=>{const p=s.at(w.along+u,w.offset+v);p[1]=(conformed?g(p[0],p[2])+.25:s.height(w.along+u,w.offset+v))+.022;return p}
 const out:{vertices:[V,V,V];tone:number}[]=[],emit=(a:V,b:V,c:V,tone:number)=>out.push({vertices:[a,b,c],tone})
 if(w.kind==='cover'){for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+1)*Math.PI/6,rad=(a:number,r:number)=>at(Math.cos(a)*r,Math.sin(a)*r);emit(rad(a,.30),rad(b,.30),rad(b,.23),.57);emit(rad(a,.30),rad(b,.23),rad(a,.23),.57);emit(at(0,0),rad(a,.23),rad(b,.23),i%2?.37:.42)}}
 else {const shade=.61+seeded(w.seed)()*.12;for(let i=0;i<4;i++)for(let j=0;j<3;j++){const a=w.halfLength*(i/2-1),b=w.halfLength*((i+1)/2-1),c=w.halfWidth*(j*2/3-1),d=w.halfWidth*((j+1)*2/3-1),p=at(a,c),q=at(a,d),r=at(b,d),t=at(b,c);emit(p,q,r,shade);emit(p,r,t,shade)}}
 return out
}
