import {center,SpatialIndex,renderableTree,type World,type Overview,type Building,type Tree} from './world.ts'

export type Lod='near'|'mid'|'far'
export type ViewMode='walk'|'aerial'
export type Bounds=[number,number,number,number]
export type TilePayload={version:1;id:string;buildings:Building[];trees:Tree[]}
export type TileDescriptor={id:string;bounds:Bounds;buildings:number;trees:number}
export type TileManifest={version:1;size:number;overview:Overview;tiles:TileDescriptor[];stats:{candidates:number;trees:number;buildings:number}}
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
 if(m.version!==1||m.overview?.version!==1||!Array.isArray(m.tiles)||!m.tiles.length||!m.stats||!Array.isArray(m.overview.buildings)||m.overview.terrain.heights.length!==m.overview.terrain.nx*m.overview.terrain.nz)throw Error('Invalid sector manifest')
 const ids=new Set<string>()
 for(const d of m.tiles){if(!/^t\d+-\d+$/.test(d.id)||ids.has(d.id)||d.bounds.length!==4||!d.bounds.every(Number.isFinite)||d.bounds[0]>d.bounds[2]||d.bounds[1]>d.bounds[3])throw Error('Invalid sector descriptor');ids.add(d.id)}
 return m
}
export async function fetchTile(base:URL,desc:TileDescriptor,signal:AbortSignal):Promise<TilePayload>{
 const r=await fetch(new URL(`world/tiles/${desc.id}.json`,base),{signal});if(!r.ok)throw Error(`Sector ${desc.id} unavailable: ${r.status}`)
 const tile:TilePayload=await r.json()
 if(tile.version!==1||tile.id!==desc.id||tile.buildings?.length!==desc.buildings||tile.trees?.length!==desc.trees)throw Error(`Invalid sector ${desc.id}`)
 return tile
}
/** True distance to feature extent rather than only its centre. */
export function distanceToBounds(b:Bounds,x:number,z:number){return Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]))}
export function desiredLod(d:TileDescriptor,x:number,z:number,altitude:number,mode:ViewMode,previous:Lod|null):Lod|null{
 const horizontal=distanceToBounds(d.bounds,x,z),distance=Math.hypot(horizontal,mode==='aerial'?altitude:0)
 // Separate enter/exit thresholds avoid repeatedly rebuilding sectors at a boundary.
 if(horizontal>(mode==='aerial'?1550:previous?900:800))return null
 if(distance<=(previous==='near'?200:150))return 'near'
 if(distance<=(previous==='near'||previous==='mid'?430:365))return 'mid'
 return 'far'
}
