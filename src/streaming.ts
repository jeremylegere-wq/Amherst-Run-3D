import {desiredLod,distanceToBounds,type TileDescriptor,type TilePayload,type Lod,type ViewMode} from './tiles.ts'

type State<Mesh>={desc:TileDescriptor;target:Lod|null;lod:Lod|null;payload?:TilePayload;mesh?:Mesh;controller?:AbortController;failures:number;retryAt:number}
type Ops<Mesh>={
 fetch:(desc:TileDescriptor,signal:AbortSignal)=>Promise<TilePayload>
 build:(payload:TilePayload,lod:Lod)=>Mesh
 attach:(mesh:Mesh)=>void
 dispose:(mesh:Mesh)=>void
}
export type StreamStats={wanted:number;loaded:number;near:number;mid:number;far:number;nearWanted:number;nearReady:number;pending:number;errors:number;fetches:number;builds:number;evictions:number}
const rank=(lod:Lod|null)=>lod==='near'?0:lod==='mid'?1:2
/** Renderer-independent streaming scheduler. Only complete replacement groups are attached.
 * A previous LOD stays visible until its replacement is built. Out-of-range data and GPU objects
 * are released; an AbortController prevents late responses resurrecting evicted tiles.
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
 constructor(descriptors:TileDescriptor[],ops:Ops<Mesh>,maxFetch=4,maxBuild=2){this.ops=ops;this.maxFetch=maxFetch;this.maxBuild=maxBuild;this.states=descriptors.map(desc=>({desc,target:null,lod:null,failures:0,retryAt:0}))}
 update(x:number,z:number,altitude:number,mode:ViewMode,now=performance.now()):boolean{
  if(this.closed)return false
  let changed=false
  for(const s of this.states){
   // Hysteresis is tied to the current intended tier; an unfinished request doesn't oscillate.
   s.target=desiredLod(s.desc,x,z,altitude,mode,s.target)
   if(s.target!==null)continue
   if(s.controller){s.controller.abort();s.controller=undefined}
   if(s.mesh!==undefined){this.ops.dispose(s.mesh);s.mesh=undefined;s.lod=null;this.evictions++;changed=true}
   s.payload=undefined;s.failures=0;s.retryAt=0
  }
  const ordered=this.states.filter(s=>s.target!==null).sort((a,b)=>rank(a.target)-rank(b.target)||distanceToBounds(a.desc.bounds,x,z)-distanceToBounds(b.desc.bounds,x,z))
  // Fetch nearest/detail sectors first, with a fixed concurrency limit. Retry transient failures.
  for(const s of ordered){
   if(this.inflight>=this.maxFetch)break
   if(s.payload||s.controller||now<s.retryAt)continue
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
  const out:StreamStats={wanted:0,loaded:0,near:0,mid:0,far:0,nearWanted:0,nearReady:0,pending:0,errors:0,fetches:this.fetches,builds:this.builds,evictions:this.evictions}
  for(const s of this.states){if(s.target===null)continue;out.wanted++;if(s.target==='near'){out.nearWanted++;if(s.lod==='near')out.nearReady++}if(s.lod){out.loaded++;out[s.lod]++}if(s.lod!==s.target)out.pending++;if(s.failures)out.errors++}
  return out
 }
 dispose(){this.closed=true;for(const s of this.states){s.controller?.abort();s.controller=undefined;if(s.mesh!==undefined)this.ops.dispose(s.mesh);s.mesh=undefined;s.payload=undefined;s.lod=null;s.target=null}}
}
