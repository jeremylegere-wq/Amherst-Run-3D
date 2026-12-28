import {desiredLod,distanceToBounds,type TileDescriptor,type TilePayload,type Lod,type ViewMode} from './tiles.ts'

type State<Mesh>={desc:TileDescriptor;target:Lod|null;lod:Lod|null;payload?:TilePayload;mesh?:Mesh;controller?:AbortController;failures:number;retryAt:number}
type Ops<Mesh>={
 fetch:(desc:TileDescriptor,signal:AbortSignal)=>Promise<TilePayload>
 build:(payload:TilePayload,lod:Lod)=>Mesh
 attach:(mesh:Mesh)=>void
 dispose:(mesh:Mesh)=>void
}
export type StreamStats={wanted:number;loaded:number;near:number;mid:number;far:number;nearWanted:number;nearReady:number;pending:number;errors:number;fetches:number;builds:number;evictions:number;cached:number;cacheHits:number}
const rank=(lod:Lod|null)=>lod==='near'?0:lod==='mid'?1:2
/** Renderer-independent streaming scheduler. Only complete replacement groups are attached.
 * A previous LOD stays visible until its replacement is built. Out-of-range GPU objects
 * are released; a bounded optional decoded-payload cache helps short revisits. An AbortController prevents late responses resurrecting evicted tiles.
 */
export class ChunkManager<Mesh>{
 private states:State<Mesh>[]
 private inflight=0
 private fetches=0
 private builds=0
 private evictions=0
 private closed=false
 private ops:Ops<Mesh>
 private maxFetch:number
 private maxBuild:number
 private cache=new Map<string,{payload:TilePayload;weight:number}>()
 private cacheHits=0
 private cacheWeight=0
 private cacheLimit:number
 private cacheBudget:number
 private view?:{x:number;z:number;altitude:number;mode:ViewMode}
 private ordered:State<Mesh>[]=[]
 private selectLod:typeof desiredLod
 constructor(descriptors:TileDescriptor[],ops:Ops<Mesh>,maxFetch=4,maxBuild=2,cacheLimit=0,cacheBudget=180000,selectLod=desiredLod){this.selectLod=selectLod;this.cacheLimit=cacheLimit;this.cacheBudget=cacheBudget;this.ops=ops;this.maxFetch=maxFetch;this.maxBuild=maxBuild;this.states=descriptors.map(desc=>({desc,target:null,lod:null,failures:0,retryAt:0}))}
 private remember(p:TilePayload){
  if(this.cacheLimit<=0)return
  const weight=p.trees.length*3+p.buildings.reduce((n,b)=>n+b.points.length*2+14,0)+(p.roads??[]).reduce((n,r)=>n+r.points.length*2+8,0)+[...(p.parks??[]),...(p.parking??[]),...(p.water??[])].reduce((n,r)=>n+r.points.length*2+4,0)+(p.rails??[]).reduce((n,l)=>n+l.length*2,0)+(p.parkPaths?.length??0)*10+(p.parkNodes?.length??0)*8+(p.marks?.length??0)*6+100
  if(weight>this.cacheBudget)return
  const previous=this.cache.get(p.id);if(previous){this.cacheWeight-=previous.weight;this.cache.delete(p.id)}
  this.cache.set(p.id,{payload:p,weight});this.cacheWeight+=weight
  while(this.cache.size>this.cacheLimit||this.cacheWeight>this.cacheBudget){
   const id=this.cache.keys().next().value!;this.cacheWeight-=this.cache.get(id)!.weight;this.cache.delete(id)
  }
 }
 private recall(id:string){const item=this.cache.get(id);if(!item)return undefined
  this.cache.delete(id);this.cacheWeight-=item.weight;this.cacheHits++;return item.payload
 }
 update(x:number,z:number,altitude:number,mode:ViewMode,now=performance.now()):boolean{
  if(this.closed)return false
  let changed=false
  // Reuse the active working set while stationary; pending requests and retries still progress.
  if(!this.view||this.view.x!==x||this.view.z!==z||this.view.altitude!==altitude||this.view.mode!==mode){
  this.view={x,z,altitude,mode}
  // Resolve targets and recall returning payloads before remembering newly evicted ones.
  // Otherwise a small full cache can discard exactly the sector the player is revisiting.
  const leaving:State<Mesh>[]=[]
  for(const s of this.states){
   s.target=this.selectLod(s.desc,x,z,altitude,mode,s.target)
   if(s.target!==null){if(!s.payload&&!s.controller){const cached=this.recall(s.desc.id);if(cached)s.payload=cached}continue}
   if(s.payload||s.mesh!==undefined||s.controller||s.failures)leaving.push(s)
  }
  // Distant scenery is cached first so a large jump retains the recently detailed neighbourhood.
  leaving.sort((a,b)=>rank(b.lod)-rank(a.lod))
  for(const s of leaving){
   if(s.controller){s.controller.abort();s.controller=undefined}
   if(s.mesh!==undefined){this.ops.dispose(s.mesh);s.mesh=undefined;s.lod=null;this.evictions++;changed=true}
   if(s.payload)this.remember(s.payload);s.payload=undefined;s.failures=0;s.retryAt=0
  }
  this.ordered=this.states.filter(s=>s.target!==null).sort((a,b)=>rank(a.target)-rank(b.target)||distanceToBounds(a.desc.bounds,x,z)-distanceToBounds(b.desc.bounds,x,z))
  }
  const ordered=this.ordered
  // Fetch nearest/detail sectors first, with a fixed concurrency limit. Retry transient failures.
  for(const s of ordered){
   if(s.payload||s.controller||now<s.retryAt)continue
   if(this.inflight>=this.maxFetch)continue
   const c=new AbortController();s.controller=c;this.inflight++;this.fetches++
   void this.ops.fetch(s.desc,c.signal).then(payload=>{if(!this.closed&&s.controller===c&&!c.signal.aborted){s.payload=payload;s.failures=0;s.retryAt=0}})
    .catch(()=>{if(!this.closed&&s.controller===c&&!c.signal.aborted){s.failures++;s.retryAt=performance.now()+Math.min(15000,750*2**Math.min(s.failures,4))}})
    .finally(()=>{if(s.controller===c)s.controller=undefined;this.inflight--})
  }
  let budget=this.maxBuild
  for(const s of ordered){
   if(budget===0)break
   if(!s.payload||s.lod===s.target||now<s.retryAt)continue
   try {
    const next=this.ops.build(s.payload,s.target!)
    this.ops.attach(next)
    if(s.mesh!==undefined)this.ops.dispose(s.mesh)
    s.mesh=next;s.lod=s.target;s.failures=0;s.retryAt=0;this.builds++;changed=true
   }catch(e){console.warn('Sector build failed',s.desc.id,e);s.failures++;s.retryAt=now+Math.min(15000,750*2**Math.min(s.failures,4))}
   budget--
  }
  return changed
 }
 stats():StreamStats{
  const out:StreamStats={wanted:0,loaded:0,near:0,mid:0,far:0,nearWanted:0,nearReady:0,pending:0,errors:0,fetches:this.fetches,builds:this.builds,evictions:this.evictions,cached:this.cache.size,cacheHits:this.cacheHits}
  for(const s of this.ordered){if(s.target===null)continue;out.wanted++;if(s.target==='near'){out.nearWanted++;if(s.lod==='near')out.nearReady++}if(s.lod){out.loaded++;out[s.lod]++}if(s.lod!==s.target)out.pending++;if(s.failures)out.errors++}
  return out
 }
 dispose(){this.closed=true;this.ordered=[];this.view=undefined;this.cache.clear();this.cacheWeight=0;for(const s of this.states){s.controller?.abort();s.controller=undefined;if(s.mesh!==undefined)this.ops.dispose(s.mesh);s.mesh=undefined;s.payload=undefined;s.lod=null;s.target=null}}
}
