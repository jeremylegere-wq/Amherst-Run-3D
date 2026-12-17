import * as T from 'three'
import {ground,type Overview,type Point,type Road} from './world.ts'
import type {TilePayload,Lod} from './tiles.ts'
export type Crossing={x:number;z:number;rail:Point;road:Point;width:number;name:string;sin:number}
type Segment={a:Point;b:Point}
const cross=(a:Point,b:Point)=>a[0]*b[1]-a[1]*b[0]
const sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1]]
const unit=(a:Point):Point=>{const d=Math.hypot(...a)||1;return [a[0]/d,a[1]/d]}
const binsize=64
function cells(a:Point,b:Point){const keys:string[]=[];for(let x=Math.floor(Math.min(a[0],b[0])/binsize);x<=Math.floor(Math.max(a[0],b[0])/binsize);x++)for(let z=Math.floor(Math.min(a[1],b[1])/binsize);z<=Math.floor(Math.max(a[1],b[1])/binsize);z++)keys.push(x+','+z);return keys}
/** Intersections of measured centerlines, not a verified inventory of active level crossings. */
export function planCrossings(rails:Point[][],roads:Road[]):Crossing[]{
 const bins=new Map<string,Segment[]>(),out:Crossing[]=[]
 for(const line of rails)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],s={a,b};for(const key of cells(a,b)){const list=bins.get(key)??[];list.push(s);bins.set(key,list)}
 }
 for(const rd of roads){if(rd.bridge||!rd.name||rd.type==='lane')continue
  for(let i=1;i<rd.points.length;i++){
   const a=rd.points[i-1],b=rd.points[i],r=sub(b,a),ru=unit(r),seen=new Set<Segment>()
   for(const key of cells(a,b))for(const seg of bins.get(key)??[]){
    if(seen.has(seg))continue;seen.add(seg)
    const v=sub(seg.b,seg.a),vu=unit(v),sin=Math.abs(cross(ru,vu)),den=cross(r,v);if(sin<.40||Math.abs(den)<1e-8)continue
    const diff=sub(seg.a,a),t=cross(diff,v)/den,u=cross(diff,r)/den
    if(t<-.000001||t>1.000001||u<-.000001||u>1.000001)continue
    const x=a[0]+r[0]*t,z=a[1]+r[1]*t
    if(out.some(c=>Math.hypot(c.x-x,c.z-z)<2.5))continue
    out.push({x,z,rail:vu,road:ru,width:Math.max(3,Math.min(16,rd.width||6)),name:rd.name,sin})
   }
  }
 }
 return out.sort((a,b)=>a.x-b.x||a.z-b.z)
}
/** Keep paint and pedestrian strips out of the inferred rail bed at an eligible intersection. */
export function railClear(crossings:Crossing[],x:number,z:number,pad=1.35){
 return !crossings.some(c=>Math.hypot(x-c.x,z-c.z)<32&&Math.abs((x-c.x)*c.rail[1]-(z-c.z)*c.rail[0])<pad)
}
const cache=new WeakMap<Overview,Crossing[]>()
export function crossingsFor(w:Overview){let c=cache.get(w);if(!c){c=planCrossings(w.rails,w.roads);cache.set(w,c)}return c}
/** Cut the rail deck to the mapped road width, including skew. Each crossing is owned by its anchor cell. */
export function crossingDeck(c:Crossing):{deck:Point[];rails:Point[][]}{
 const [rx,rz]=c.rail,[ux,uz]=c.road,normal:Point=[-uz,ux]
 const den=rx*normal[0]+rz*normal[1],t=(lateral:number,side:number)=>(side*c.width*.5-lateral*(-rz*normal[0]+rx*normal[1]))/den
 const p=(lateral:number,side:number):Point=>{const along=t(lateral,side);return [c.x+rx*along-rz*lateral,c.z+rz*along+rx*lateral]}
 return {deck:[p(-1.22,-1),p(1.22,-1),p(1.22,1),p(-1.22,1)],rails:[-.74,.74].map(o=>[p(o,-1),p(o,1)])}
}
export function buildCrossings(w:Overview,tile:TilePayload,lod:Lod){
 const group=new T.Group();group.name='rail-crossing-details';const b=tile.cellBounds
 if(!b||lod==='far')return group
 const decks:number[]=[],metal:number[]=[],grooves:number[]=[],approach:number[]=[]
 const q=(list:number[],a:Point,d:Point,c:Point,e:Point,y:number)=>{for(const p of [a,d,c,a,c,e])list.push(p[0],ground(w.terrain,...p)+y,p[1])}
 for(const c of crossingsFor(w)){
  if(c.x<b[0]||c.x>=b[2]||c.z<b[1]||c.z>=b[3])continue
  const d=crossingDeck(c);q(decks,d.deck[0],d.deck[1],d.deck[2],d.deck[3],.273)
  for(const [a,e] of d.rails){
   const dx=-c.rail[1],dz=c.rail[0],strip=(list:number[],half:number,h:number)=>{const p=(v:Point,s:number):Point=>[v[0]+dx*half*s,v[1]+dz*half*s];q(list,p(a,-1),p(a,1),p(e,1),p(e,-1),h)}
   strip(grooves,.115,.283);strip(metal,.044,.30)
   // Join the raised crossing rail head to the ordinary rail over a short external approach.
   for(const [end,other] of [[a,e],[e,a]]){const tangent=unit(sub(end,other)),outer:Point=[end[0]+tangent[0]*1.4,end[1]+tangent[1]*1.4]
    const p=(v:Point,s:number):Point=>[v[0]+dx*.044*s,v[1]+dz*.044*s]
    for(const [v,h] of [[p(end,-1),.30],[p(end,1),.30],[p(outer,1),.199],[p(end,-1),.30],[p(outer,1),.199],[p(outer,-1),.199]] as [Point,number][])approach.push(v[0],ground(w.terrain,...v)+h,v[1])
   }
  }
 }
 const mesh=(data:number[],name:string,color:number,roughness:number)=>{if(!data.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide}));m.name=name;m.receiveShadow=true;group.add(m)}
 mesh(decks,'crossing-deck',0x6c6761,.9);mesh(grooves,'crossing-grooves',0x312d28,1);mesh(metal,'crossing-rails',0x9ea1a0,.42);mesh(approach,'crossing-rail-transitions',0x888c8a,.48)
 return group
}

