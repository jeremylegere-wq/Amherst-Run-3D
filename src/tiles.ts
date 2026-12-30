import {planResidentialBlocks} from './residential-blocks.ts'
import {planSignatureVisits} from './signature-residences.ts'
import {planTownscapeStudies,planResidentialStudy} from './townscape.ts'
import {buildDistrictField,planDistrictStops,validDistrictField} from './districts.ts'
import {center,SpatialIndex,RoadIndex,renderableTree,type World,type Overview,type Building,type Tree,type Point,type Road,type Poly,type MapMark,type ParkVisit} from './world.ts'

import {planPublicSpace,landscapedParks,type ParkPath,type ParkNode} from './public-spaces.ts'

export type Lod='near'|'mid'|'far'
export type ViewMode='walk'|'aerial'
export type Bounds=[number,number,number,number]
export type TilePayload={version:1|2;id:string;buildings:Building[];trees:Tree[];cellBounds?:Bounds;roads?:Road[];rails?:Point[][];parks?:Poly[];parking?:Poly[];water?:Poly[];marks?:MapMark[];parkPaths?:ParkPath[];parkNodes?:ParkNode[]}
export type TileDescriptor={id:string;bounds:Bounds;cellBounds?:Bounds;buildings:number;trees:number}
export type TileManifest={version:1|2;size:number;overview:Overview;tiles:TileDescriptor[];stats:{candidates:number;trees:number;buildings:number}}
export const TILE_SIZE=192

/** Partition once at build time. Assign whole features by anchor, not by clipping.
 * Bounds include feature overhangs so large footprints are loaded before their edges are reached.
 */
export function partitionWorld(w:World,size=TILE_SIZE){
 if(!Number.isFinite(size)||size<=0)throw Error('Invalid sector size')
 const [x0,z0,x1,z1]=w.bounds,nx=Math.ceil((x1-x0)/size),nz=Math.ceil((z1-z0)/size)
 const descriptors=new Map<string,TileDescriptor>(),payloads=new Map<string,TilePayload>()
 const slot=(x:number,z:number)=>{
  const i=Math.max(0,Math.min(nx-1,Math.floor((x-x0)/size))),j=Math.max(0,Math.min(nz-1,Math.floor((z-z0)/size))),id=`t${i}-${j}`
  if(!payloads.has(id)){payloads.set(id,{version:1,id,buildings:[],trees:[]});descriptors.set(id,{id,bounds:[x0+i*size,z0+j*size,Math.min(x1,x0+(i+1)*size),Math.min(z1,z0+(j+1)*size)],buildings:0,trees:0})}
  return {tile:payloads.get(id)!,desc:descriptors.get(id)!}
 }
 const expand=(d:TileDescriptor,x:number,z:number,pad=0)=>{d.bounds[0]=Math.min(d.bounds[0],x-pad);d.bounds[1]=Math.min(d.bounds[1],z-pad);d.bounds[2]=Math.max(d.bounds[2],x+pad);d.bounds[3]=Math.max(d.bounds[3],z+pad)}
 for(const b of w.buildings){const {tile,desc}=slot(...center(b.points));tile.buildings.push(b);desc.buildings++;for(const [x,z] of b.points)expand(desc,x,z,1)}
 const index=new SpatialIndex(w.buildings)
 let trees=0
 for(const t of w.trees){if(!renderableTree(t,index,w.roads))continue;const {tile,desc}=slot(t[0],t[1]);tile.trees.push(t);desc.trees++;expand(desc,t[0],t[1],t[2]*.4);trees++}
 const {trees:_,buildings:__,...rest}=w
 const overview:Overview={...rest,buildings:w.buildings.map(({points,name,height,landmark,tower,steeple,lidar})=>({points,name,height,landmark,tower,steeple,lidar}))}
 const manifest:TileManifest={version:1,size,overview,tiles:[...descriptors.values()].sort((a,b)=>a.id.localeCompare(b.id)),stats:{candidates:w.trees.length,trees,buildings:w.buildings.length}}
 return {manifest,payloads}
}

export async function loadManifest(base:URL):Promise<TileManifest>{
 const r=await fetch(new URL('world/tiles/manifest.json',base));if(!r.ok)throw Error('Sector manifest unavailable: '+r.status)
 const m:TileManifest=await r.json()
 if((m.version!==1&&m.version!==2)||m.overview?.version!==m.version||!Array.isArray(m.tiles)||!m.tiles.length||!m.stats||!Array.isArray(m.overview.buildings))throw Error('Invalid sector manifest')
 const t=m.overview.terrain,n=t.nx*t.nz
 if(m.version===2){
  const [r,w]=await Promise.all(['terrain-height.bin','woodland.bin'].map(file=>fetch(new URL('world/tiles/'+file,base))))
  if(!r.ok||!w.ok)throw Error('Regional survey unavailable')
  const [raw,wood]=await Promise.all([r.arrayBuffer(),w.arrayBuffer()])
  if(raw.byteLength!==n*2||wood.byteLength!==n)throw Error('Corrupt regional survey')
  const view=new DataView(raw),heights=new Int16Array(n);for(let i=0;i<n;i++)heights[i]=view.getInt16(i*2,true)
  t.heights=heights;t.woodland=new Uint8Array(wood)
 }else if(t.heights.length!==n)throw Error('Invalid terrain')
 if(m.overview.districtField&&!validDistrictField(m.overview.districtField))throw Error('Invalid district field')
 const ids=new Set<string>()
 for(const d of m.tiles){if(!/^t\d+-\d+$/.test(d.id)||ids.has(d.id)||d.bounds.length!==4||!d.bounds.every(Number.isFinite)||d.bounds[0]>d.bounds[2]||d.bounds[1]>d.bounds[3])throw Error('Invalid sector descriptor');ids.add(d.id)}
 return m
}
export async function fetchTile(base:URL,desc:TileDescriptor,signal:AbortSignal):Promise<TilePayload>{
 const r=await fetch(new URL(`world/tiles/${desc.id}.json`,base),{signal});if(!r.ok)throw Error(`Sector ${desc.id} unavailable: ${r.status}`)
 const tile:TilePayload=await r.json()
 if((tile.version!==1&&tile.version!==2)||tile.id!==desc.id||tile.buildings?.length!==desc.buildings||tile.trees?.length!==desc.trees)throw Error(`Invalid sector ${desc.id}`)
 return tile
}
/** True distance to feature extent rather than only its centre. */
export function distanceToBounds(b:Bounds,x:number,z:number){return Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]))}
export function desiredLod(d:TileDescriptor,x:number,z:number,altitude:number,mode:ViewMode,previous:Lod|null):Lod|null{
 const horizontal=distanceToBounds(d.bounds,x,z),distance=Math.hypot(horizontal,mode==='aerial'?altitude:0)
 // Separate enter/exit thresholds avoid repeatedly rebuilding sectors at a boundary.
 if(horizontal>(mode==='aerial'?(d.cellBounds?2200:1550):previous?900:800))return null
 if(distance<=(previous==='near'?200:150))return 'near'
 if(distance<=(previous==='near'||previous==='mid'?430:365))return 'mid'
 return 'far'
}

export const TOWN_TILE_SIZE=400
/** Terrain cells are aligned to the original 12.5 m DEM. All cells exist, even empty countryside. */
export function partitionTown(w:World,size=TOWN_TILE_SIZE){
 const [x0,z0,x1,z1]=w.bounds,nx=Math.ceil((x1-x0)/size),nz=Math.ceil((z1-z0)/size)
 if(size%w.terrain.step!==0)throw Error('Sector size must align to survey samples')
 const payloads=new Map<string,TilePayload>(),descriptors=new Map<string,TileDescriptor>()
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const id='t'+i+'-'+j,cell:Bounds=[x0+i*size,z0+j*size,Math.min(x1,x0+(i+1)*size),Math.min(z1,z0+(j+1)*size)]
  payloads.set(id,{version:2,id,cellBounds:cell,buildings:[],trees:[],roads:[],rails:[],parks:[],parking:[],water:[],marks:[],parkPaths:[],parkNodes:[]})
  descriptors.set(id,{id,bounds:[...cell],cellBounds:cell,buildings:0,trees:0})
 }
 const ix=(x:number)=>Math.max(0,Math.min(nx-1,Math.floor((x-x0)/size))),iz=(z:number)=>Math.max(0,Math.min(nz-1,Math.floor((z-z0)/size)))
 const slot=(x:number,z:number)=>{const id='t'+ix(x)+'-'+iz(z);return {tile:payloads.get(id)!,desc:descriptors.get(id)!}}
 const expand=(d:TileDescriptor,p:Point,pad=0)=>{d.bounds[0]=Math.min(d.bounds[0],p[0]-pad);d.bounds[1]=Math.min(d.bounds[1],p[1]-pad);d.bounds[2]=Math.max(d.bounds[2],p[0]+pad);d.bounds[3]=Math.max(d.bounds[3],p[1]+pad)}
 for(const b of w.buildings){const {tile,desc}=slot(...center(b.points));tile.buildings.push(b);desc.buildings++;for(const p of b.points)expand(desc,p,1)}
 const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads)
 let trees=0
 for(const t of w.trees){if(index.blocked(t[0],t[1],1.1)||roads.blocked(t[0],t[1]))continue;const {tile,desc}=slot(t[0],t[1]);tile.trees.push(t);desc.trees++;trees++;expand(desc,[t[0],t[1]],t[2]*.4)}
 // Subdivide very long source segments, then assign each continuous section by its midpoint. No gaps or duplicate strips.
 function sections(points:Point[],emit:(tile:TilePayload,line:Point[])=>void,pad:number){
  let lastId='',line:Point[]=[]
  const flush=()=>{if(line.length>1)emit(payloads.get(lastId)!,line);line=[]}
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/100))
   const at=(j:number):Point=>j===0?a:j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]
   for(let j=0;j<n;j++){
    const p=at(j),q=at(j+1),{tile,desc}=slot((p[0]+q[0])/2,(p[1]+q[1])/2)
    if(tile.id!==lastId){flush();lastId=tile.id;line=[p]}line.push(q);expand(desc,p,pad);expand(desc,q,pad)
   }
  }flush()
 }
 for(const r of w.roads)sections(r.points,(tile,points)=>tile.roads!.push({...r,points}),r.width/2+5)
 for(const r of w.rails)sections(r,(tile,points)=>tile.rails!.push(points),3)
 // Clip large park, water and parking surfaces to the cell rectangle.
 function clipPoly(points:Point[],b:Bounds){
  for(const [axis,k,sign] of [[0,b[0],1],[0,b[2],-1],[1,b[1],1],[1,b[3],-1]]){
   if(points.length<3)return []
   const out:Point[]=[]
   for(let i=0;i<points.length;i++){
    const a=points[(i+points.length-1)%points.length],c=points[i],ai=(a[axis]-k)*sign>=0,ci=(c[axis]-k)*sign>=0
    if(ai!==ci){const t=(k-a[axis])/(c[axis]-a[axis]);out.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t])}if(ci)out.push(c)
   }points=out
  }return points
 }
 for(const type of ['parks','parking','water'] as const)for(const p of w[type]){
  const xs=p.points.map(v=>v[0]),zs=p.points.map(v=>v[1])
  for(let i=ix(Math.min(...xs));i<=ix(Math.max(...xs));i++)for(let j=iz(Math.min(...zs));j<=iz(Math.max(...zs));j++){
   const tile=payloads.get('t'+i+'-'+j)!,points=clipPoly(p.points,tile.cellBounds!)
   if(points.length>=3)tile[type]!.push({...p,points})
  }
 }
 // Source point markers and inferred park details are assigned once. Expand the footprint
 // descriptor for short overhangs, not the geographic coverage or source geometry.
 for(const m of w.marks??[]){const {tile,desc}=slot(m.x,m.z);tile.marks!.push(m);expand(desc,[m.x,m.z],18)}
 const parkVisits:ParkVisit[]=[],parkPaths:ParkPath[]=[]
 for(const park of w.parks){if(!landscapedParks.includes(park.name??''))continue
  const xs=park.points.map(p=>p[0]),zs=park.points.map(p=>p[1]),localTrees:Tree[]=[]
  for(let i=ix(Math.min(...xs)-3);i<=ix(Math.max(...xs)+3);i++)for(let j=iz(Math.min(...zs)-3);j<=iz(Math.max(...zs)+3);j++)localTrees.push(...payloads.get('t'+i+'-'+j)!.trees)
  const plan=planPublicSpace(w,park,localTrees,index,roads)
  if(plan.visit)parkVisits.push(plan.visit)
  for(const p of plan.paths){parkPaths.push(p);const {tile,desc}=slot((p.a[0]+p.b[0])/2,(p.a[1]+p.b[1])/2);tile.parkPaths!.push(p);expand(desc,p.a,p.width);expand(desc,p.b,p.width)}
  for(const p of plan.nodes){const {tile,desc}=slot(p.x,p.z);tile.parkNodes!.push(p);expand(desc,[p.x,p.z],p.radius+1)}
 }
 const {trees:_,buildings:__,...rest}=w
 const districtField=buildDistrictField(w),nearTree=(x:number,z:number,r:number)=>{
  for(let i=ix(x-r);i<=ix(x+r);i++)for(let j=iz(z-r);j<=iz(z+r);j++)if(payloads.get('t'+i+'-'+j)!.trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<r+t[2]*.03))return true
  return false
 }
 const districtStops=planDistrictStops(w,districtField,index,roads,nearTree),townscapeStudies=planTownscapeStudies({...w,districtField},index,roads,nearTree)
 const signatureVisits=planSignatureVisits({...w,districtField},index,roads,nearTree)
 const blocks=planResidentialBlocks({...w,districtField,signatureVisits,districtStops},index,roads,nearTree,p=>slot(...p).tile.cellBounds!)
 const overview:Overview={...rest,residentialPlots:blocks.plots,blockVisits:blocks.visits,parkVisits,parkPaths,districtField,districtStops,townscapeStudies,signatureVisits,residentialStudy:planResidentialStudy({...w,districtField},index,roads,nearTree),buildings:w.buildings.map(({points,name,height,landmark,tower,steeple,lidar,buildingType,amenity})=>({points,name,height,landmark,tower,steeple,lidar,buildingType,amenity}))}
 const manifest:TileManifest={version:2,size,overview,tiles:[...descriptors.values()],stats:{candidates:w.trees.length,trees,buildings:w.buildings.length}}
 return {manifest,payloads}
}
