import type {Point,Road} from './world.ts'
import type {Place} from './guide.ts'
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const lerp=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n))
type Edge={id:number;a:number;b:number;length:number;name:string;road:number}
type Arc={to:number;edge:Edge;length:number}
type Snap={edge:Edge;point:Point;t:number;distance:number}
export type RouteLeg={a:Point;b:Point;name:string;length:number;start:number;end:number;road:number}
export type ExplorerRoute={legs:RouteLeg[];points:Point[];length:number;start:Point;end:Point;startGap:number;endGap:number}
const CELL=96,MAX_SNAP=150,MAX_PROJECTIONS=6
function project(p:Point,a:Point,b:Point){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1),point=lerp(a,b,t);return {t,point,distance:distance(p,point)}}
class MinHeap {
 private a:{node:number;cost:number}[]=[]
 push(node:number,cost:number){const a=this.a;let i=a.length;a.push({node,cost});while(i){const p=(i-1)>>1;if(a[p].cost<=cost)break;a[i]=a[p];i=p}a[i]={node,cost}}
 pop(){const a=this.a;if(!a.length)return;const first=a[0],tail=a.pop()!;if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].cost<a[c].cost)c++;if(a[c].cost>=tail.cost)break;a[i]=a[c];i=c}a[i]=tail}return first}
}
/** Graph over mapped centreline segments. Untagged at-grade geometric intersections and small endpoint gaps are inferred junctions; tagged bridges never intersect interior surface roads. */
export class RouteNetwork {
 readonly nodes:Point[]=[];readonly edges:Edge[]=[]
 private adjacency:Arc[][]=[];private bins=new Map<string,Edge[]>()
 constructor(roads:Road[]){
  const keys=new Map<string,number>(),node=(p:Point,layer:string)=>{const k=p[0].toFixed(3)+','+p[1].toFixed(3)+layer;let i=keys.get(k);if(i===undefined){i=this.nodes.length;keys.set(k,i);this.nodes.push(p);this.adjacency.push([])}return i}
  type Raw={a:Point;b:Point;ri:number;name:string;bridge:boolean;first:boolean;last:boolean;cuts:{t:number;node:number}[]}
  const raw:Raw[]=[],cells=new Map<string,number[]>(),links:{a:number;b:number;name:string}[]=[]
  const addEdge=(a:number,b:number,name:string,road:number)=>{const p=this.nodes[a],q=this.nodes[b],length=distance(p,q);if(a===b||length<.001)return
   const e={id:this.edges.length,a,b,length,name,road};this.edges.push(e);this.adjacency[a].push({to:b,edge:e,length});this.adjacency[b].push({to:a,edge:e,length})
   for(let x=Math.floor(Math.min(p[0],q[0])/CELL);x<=Math.floor(Math.max(p[0],q[0])/CELL);x++)for(let z=Math.floor(Math.min(p[1],q[1])/CELL);z<=Math.floor(Math.max(p[1],q[1])/CELL);z++){const k=x+','+z,bin=this.bins.get(k)??[];bin.push(e);this.bins.set(k,bin)}
  }
  for(const [ri,road] of roads.entries()){
   if(!road.name||road.width<3.5||road.points.length<2)continue
   const vs=road.points.map((p,i)=>node(p,road.bridge&&i>0&&i<road.points.length-1?'bridge:'+ri:''))
   for(let i=1;i<vs.length;i++){const a=road.points[i-1],b=road.points[i];if(distance(a,b)<.001)continue
    const seg:Raw={a,b,ri,name:road.name,bridge:!!road.bridge,first:i===1,last:i===vs.length-1,cuts:[{t:0,node:vs[i-1]},{t:1,node:vs[i]}]},id=raw.length;raw.push(seg)
    for(let x=Math.floor((Math.min(a[0],b[0])-1.65)/CELL);x<=Math.floor((Math.max(a[0],b[0])+1.65)/CELL);x++)for(let z=Math.floor((Math.min(a[1],b[1])-1.65)/CELL);z<=Math.floor((Math.max(a[1],b[1])+1.65)/CELL);z++){const k=x+','+z,bin=cells.get(k)??[];bin.push(id);cells.set(k,bin)}
   }
  }
  const cross=(a:Point,b:Point)=>a[0]*b[1]-a[1]*b[0],sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1]],pairs=new Set<string>()
  const cut=(s:Raw,t:number,p:Point)=>{const existing=s.cuts.find(c=>Math.abs(c.t-t)*distance(s.a,s.b)<.001);if(existing)return existing.node;const n=node(p,'');s.cuts.push({t,node:n});return n}
  const connect=(a:number,b:number,name:string)=>{if(a!==b&&distance(this.nodes[a],this.nodes[b])>.0001&&distance(this.nodes[a],this.nodes[b])<=1.65)links.push({a,b,name})}
  for(const bin of cells.values())for(let i=0;i<bin.length;i++)for(let j=i+1;j<bin.length;j++){
   const key=bin[i]+','+bin[j];if(pairs.has(key))continue;pairs.add(key);const p=raw[bin[i]],q=raw[bin[j]];if(p.ri===q.ri||p.bridge||q.bridge)continue
   const r=sub(p.b,p.a),s=sub(q.b,q.a),u=sub(q.a,p.a),den=cross(r,s),angle=Math.abs(den)/(Math.hypot(...r)*Math.hypot(...s))
   if(Math.abs(den)>1e-8){const t=cross(u,s)/den,v=cross(u,r)/den;if(t>=0&&t<=1&&v>=0&&v<=1){const pt=lerp(p.a,p.b,t);connect(cut(p,t,pt),cut(q,v,pt),q.name);continue}}
   // Reconcile small source digitisation gaps only at actual road endpoints.
   for(const [a,b] of [[p,q],[q,p]])for(const t of [0,1]){if(t===0?!a.first:!a.last)continue;const pt=t===0?a.a:a.b,v=project(pt,b.a,b.b);if(v.distance>1.65)continue
    const nearEnd=(v.t<.001&&b.first)||(v.t>.999&&b.last)
    if(angle<.22&&!nearEnd&&a.name!==b.name)continue
    connect(cut(a,t,pt),cut(b,v.t,v.point),b.name)
   }
  }
  for(const s of raw){s.cuts.sort((a,b)=>a.t-b.t);for(let i=1;i<s.cuts.length;i++)addEdge(s.cuts[i-1].node,s.cuts[i].node,s.name,s.ri)}
  const linked=new Set<string>();for(const l of links){const k=[l.a,l.b].sort((a,b)=>a-b).join(',');if(!linked.has(k)){linked.add(k);addEdge(l.a,l.b,l.name,-1)}}
 }
 private snaps(p:Point,radius=MAX_SNAP){const out:Snap[]=[],seen=new Set<number>()
  for(let i=Math.floor((p[0]-radius)/CELL);i<=Math.floor((p[0]+radius)/CELL);i++)for(let j=Math.floor((p[1]-radius)/CELL);j<=Math.floor((p[1]+radius)/CELL);j++)for(const e of this.bins.get(i+','+j)??[]){if(seen.has(e.id)||e.road<0)continue;seen.add(e.id);const q=project(p,this.nodes[e.a],this.nodes[e.b]);if(q.distance<=radius)out.push({edge:e,...q})}
  const sorted=out.sort((a,b)=>a.distance-b.distance||a.edge.id-b.edge.id)
  // Keep nearby alternate street approaches, not arbitrary routes to distant parallel roads.
  return sorted.filter(s=>s.distance<=sorted[0].distance+18).slice(0,MAX_PROJECTIONS)
 }
 route(from:Point,to:Point,radius=MAX_SNAP):ExplorerRoute|null{
  const starts=this.snaps(from,radius),ends=this.snaps(to,radius);if(!starts.length||!ends.length)return null
  const n=this.nodes.length,cost=new Float64Array(n).fill(Infinity),parent=new Int32Array(n).fill(-1),via=new Int32Array(n).fill(-1),origin=new Int32Array(n).fill(-1),heap=new MinHeap(),penalty=4
  const seed=(i:number,s:Snap,v:number,part:number)=>{const c=s.distance*penalty+part;if(c<cost[v]){cost[v]=c;origin[v]=i;heap.push(v,c)}}
  for(const [i,s] of starts.entries()){seed(i,s,s.edge.a,s.t*s.edge.length);seed(i,s,s.edge.b,(1-s.t)*s.edge.length)}
  const targets=new Map<number,{snap:Snap;part:number}[]>()
  for(const s of ends)for(const [v,part] of [[s.edge.a,s.t*s.edge.length],[s.edge.b,(1-s.t)*s.edge.length]]){const a=targets.get(v)??[];a.push({snap:s,part});targets.set(v,a)}
  let best=Infinity,bestNode=-1,bestEnd:Snap|undefined,directStart:Snap|undefined
  for(const s of starts)for(const e of ends)if(s.edge.id===e.edge.id){const c=(s.distance+e.distance)*penalty+Math.abs(s.t-e.t)*s.edge.length;if(c<best){best=c;directStart=s;bestEnd=e}}
  for(let q=heap.pop();q;q=heap.pop()){
   if(q.cost!==cost[q.node])continue;if(q.cost>=best)break
   for(const t of targets.get(q.node)??[]){const c=q.cost+t.part+t.snap.distance*penalty;if(c<best){best=c;bestNode=q.node;bestEnd=t.snap;directStart=undefined}}
   for(const a of this.adjacency[q.node]){const c=q.cost+a.length;if(c<cost[a.to]){cost[a.to]=c;parent[a.to]=q.node;via[a.to]=a.edge.id;origin[a.to]=origin[q.node];heap.push(a.to,c)}}
  }
  if(!bestEnd)return null
  const start=directStart??starts[origin[bestNode]],end=bestEnd,legs:RouteLeg[]=[],points:Point[]=[start.point];let length=0
  const append=(a:Point,b:Point,e:Edge)=>{const d=distance(a,b);if(d<.001)return;legs.push({a,b,name:e.name,road:e.road,length:d,start:length,end:length+d});points.push(b);length+=d}
  if(directStart)append(start.point,end.point,start.edge)
  else{
   const chain:number[]=[];let v=bestNode;while(v>=0){chain.push(v);v=parent[v]}chain.reverse()
   append(start.point,this.nodes[chain[0]],start.edge)
   for(let i=1;i<chain.length;i++)append(this.nodes[chain[i-1]],this.nodes[chain[i]],this.edges[via[chain[i]]])
   append(this.nodes[bestNode],end.point,end.edge)
  }
  return {legs,points,length,start:start.point,end:end.point,startGap:start.distance,endGap:end.distance}
 }
}
export type RoutePosition={along:number;distance:number;point:Point;leg:number}
export function routePosition(route:ExplorerRoute,p:Point,previous=0):RoutePosition{
 let best:RoutePosition={along:0,distance:distance(p,route.start),point:route.start,leg:0},score=Infinity
 if(!route.legs.length)return best
 for(const [i,e] of route.legs.entries()){const q=project(p,e.a,e.b),along=e.start+e.length*q.t,c=q.distance+Math.min(25,Math.abs(along-previous)*.012);if(c<score){score=c;best={along,distance:q.distance,point:q.point,leg:i}}}
 return best
}
export function pointAlong(route:ExplorerRoute,along:number):Point{
 const leg=route.legs.find(e=>along<=e.end)??route.legs.at(-1);return leg?lerp(leg.a,leg.b,clamp((along-leg.start)/leg.length,0,1)):route.end
}
export function routeInstruction(route:ExplorerRoute,position:RoutePosition){
 const current=route.legs[position.leg];if(!current)return {street:'Roadside arrival',turn:'Arrive',distance:0}
 for(let i=position.leg+1;i<route.legs.length;i++){const e=route.legs[i],p=route.legs[i-1];if(e.name===p.name)continue
  const a=Math.atan2(p.b[0]-p.a[0],-(p.b[1]-p.a[1])),b=Math.atan2(e.b[0]-e.a[0],-(e.b[1]-e.a[1])),angle=Math.atan2(Math.sin(b-a),Math.cos(b-a))
  return {street:e.name,turn:Math.abs(angle)<.28?'Continue':angle>0?'Right':'Left',distance:Math.max(0,e.start-position.along)}
 }
 return {street:current.name,turn:'Continue',distance:Math.max(0,route.length-position.along)}
}
export type Tour={id:string;name:string;stops:Place[]}
export function scenicTours(places:Place[]):Tour[]{
 const definitions=[{id:'heritage',name:'Historic streets',ids:['park:Victoria Square','building:Court House','building:Old Post Office','building:Dayle\'s Dept. Store','building:County Museum']},{id:'parks',name:'Green spaces',ids:['park:Victoria Square','park:Curry Park','park:Dickey Park','park:Christie Park','park:Amherst Rotary Park']},{id:'districts',name:'Town to countryside',ids:['district:heritage','district:residential','district:commercial','district:industrial','district:country','district:woodland']},{id:'western-horizon',name:'Western horizon',ids:['regional:west-wind','regional:welcome']},{id:'waterside',name:'Waterside roads',ids:['regional:boat-landing','regional:blair-water']},{id:'southern-woodland',name:'Southern roads and woodland',ids:['regional:nappan','regional:east-woodland']}]
 return definitions.map(t=>({id:t.id,name:t.name,stops:t.ids.flatMap(id=>{const p=places.find(p=>p.id===id);return p?[p]:[]})})).filter(t=>t.stops.length>=2)
}
export class Journey {
 route:ExplorerRoute|null=null;stops:Place[]=[];index=0;name='';progress:RoutePosition|null=null;status:'idle'|'active'|'off-route'|'arrived'|'unavailable'|'complete'='idle'
 private network:RouteNetwork;constructor(network:RouteNetwork){this.network=network}
 get target(){return this.stops[this.index]}
 begin(from:Point,stops:Place[],name=''){this.stops=[...stops];this.index=0;this.name=name;this.plan(from)}
 private plan(from:Point){this.route=this.target?this.network.route(from,this.target.point):null;this.progress=null;this.status=this.route?'active':this.target?'unavailable':'idle'}
 clear(){this.route=null;this.stops=[];this.progress=null;this.index=0;this.name='';this.status='idle'}
 replan(from:Point){if(this.target&&this.status!=='complete')this.plan(from)}
 next(from:Point){if(this.status!=='arrived')return;if(this.index+1>=this.stops.length){this.status='complete';this.route=null;this.progress=null;return}this.index++;this.plan(from)}
 update(p:Point,eligible:boolean){
  if(!eligible||!this.route||this.status==='complete'||this.status==='arrived')return
  const r=this.route,q=routePosition(r,p,this.progress?.along??0);this.progress=q
  if(distance(p,r.end)<=15&&r.length-q.along<=25){this.status='arrived';return}
  this.status=q.distance>45?'off-route':'active'
 }
}
