import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ground,SpatialIndex,RoadIndex,inPolygon} from '../src/world.ts'
import {roadSurface,roadBands,pavementTint,sidewalkUV,planStreetWear,streetWearTriangles,MAX_STREET_WEAR} from '../src/street-surfaces.ts'
import {planVerge} from '../src/verge-landscape.ts'
import {FrameBenchmark,BENCHMARK_SAMPLES,BENCHMARK_WARMUP,BENCHMARK_TIMEOUT} from '../src/benchmark.ts'
const root=new URL('../public/world/tiles/',import.meta.url),read=n=>readFileSync(new URL(n,root)),m=JSON.parse(read('manifest.json')),w=m.overview,t=w.terrain,raw=read('terrain-height.bin')
t.heights=new Int16Array(t.nx*t.nz);for(let i=0;i<t.heights.length;i++)t.heights[i]=raw.readInt16LE(i*2);t.woodland=read('woodland.bin')
const index=new SpatialIndex(w.buildings),roads=new RoadIndex(w.roads),g=(x,z)=>ground(t,x,z)
test('road bands retain width and exact interpolated triangle heights; tints and sidewalk UVs are stable',()=>{
 const r=roadSurface([0,0],[12,0],8,'near',(x,z)=>x*x*.01+z*z*.03);assert.equal(r.bands[0],-4);assert.equal(r.bands.at(-1),4);assert.equal(r.rows.length,6)
 for(let i=0;i<r.rows.length;i++)for(let j=0;j<r.bands.length;j++)assert.ok(Math.abs(r.height(i*r.length/r.n,r.bands[j])-r.rows[i][j][1])<1e-8)
 assert.equal(roadBands('far').length,2);assert.ok(pavementTint(150,100,.49)[0]>pavementTint(150,100,.28)[0]);assert.deepEqual(sidewalkUV([3,1,4],1,0),sidewalkUV([3,10,4],1,0))
})
test('actual source road wear is deterministic, bounded and follows rendered triangulation',()=>{
 const tiles=m.tiles.filter(d=>d.bounds[0]<650&&d.bounds[2]>-650&&d.bounds[1]<650&&d.bounds[3]>-650).map(d=>JSON.parse(read(d.id+'.json')));let count=0
 for(const tile of tiles){const p=planStreetWear(w,tile,index,roads);assert.deepEqual(p,planStreetWear(w,tile,index,roads));assert.ok(p.length<=MAX_STREET_WEAR)
  for(const wear of p){count++;assert.equal(roads.project(...wear.point,12).road.name,wear.road);for(const lod of ['near','mid','far']){const tris=streetWearTriangles(wear,lod,g),r=roadSurface(wear.a,wear.b,wear.width,lod,g);if(lod==='far'||lod==='mid'&&wear.kind==='cover')assert.equal(tris.length,0);else assert.ok(tris.length)
   for(const tri of tris)for(const [x,y,z] of tri.vertices){const dx=x-wear.a[0],dz=z-wear.a[1],s=dx*r.tx+dz*r.tz,o=-dx*r.tz+dz*r.tx;assert.ok(Math.abs(o)<wear.width/2);assert.ok(Math.abs(y-r.height(s,o)-.022)<1e-7)}}}
 }assert.ok(count>10)
})
test('verges reach rural cells without placing vegetation over mapped surfaces',()=>{
 const tiles=m.tiles.filter(d=>Math.hypot((d.bounds[0]+d.bounds[2])/2,(d.bounds[1]+d.bounds[3])/2)>2200&&Math.hypot((d.bounds[0]+d.bounds[2])/2,(d.bounds[1]+d.bounds[3])/2)<4500).map(d=>JSON.parse(read(d.id+'.json'))).filter(t=>t.roads.length);let count=0;const kinds=new Set()
 for(const tile of tiles.slice(0,90)){const a=planVerge(w,tile,index,roads);assert.ok(a.length<=135);for(const p of a){count++;kinds.add(p.kind);assert.ok(roads.clearance(p.x,p.z)>=2.4+p.radius);assert.ok(![...tile.water,...tile.parking,...tile.parks].some(q=>inPolygon(p.x,p.z,q.points)));assert.ok(!index.blocked(p.x,p.z,p.radius))}}
 assert.ok(count>15&&kinds.size>=3)
})
const ctx={quality:'economy',style:'natural',mode:'walk',x:0,z:0,altitude:1.72,yaw:1,pitch:0,hour:12,weather:'clear',activity:false,motion:false,cycle:false,viewport:[1100,700],pixelRatio:.7,near:4,mid:8,far:12,loaded:24,wanted:24,pending:0,errors:0,route:'idle:'},render={width:770,height:490,triangles:120000,calls:220,postprocess:false,hdr:false,samples:0}
test('benchmark warmup, 24 intervals and percentile statistics',()=>{
 const b=new FrameBenchmark();assert.ok(b.begin(ctx,100));let now=110;b.record(now,ctx,render);for(let i=0;i<BENCHMARK_WARMUP;i++)b.record(now+=80,ctx,render);assert.equal(b.count,0)
 for(let i=1;i<=BENCHMARK_SAMPLES;i++)b.record(now+=i,ctx,render);assert.equal(b.running,false);assert.equal(b.result.samplesMs.length,24);assert.equal(b.result.medianMs,12.5);assert.equal(b.result.p95Ms,23);assert.equal(b.result.fps,80);assert.deepEqual(b.result.render,render)
})
test('benchmark rejects unsettled sectors and interrupts changed settings, timeout or nonmonotonic time',()=>{
 const b=new FrameBenchmark();assert.equal(b.begin({...ctx,pending:1},100),false);assert.ok(b.begin(ctx,100));b.record(110,{...ctx,quality:'high'},render);assert.equal(b.running,false);assert.equal(b.result,null)
 assert.ok(b.begin(ctx,100));b.record(100+BENCHMARK_TIMEOUT+1,ctx,render);assert.equal(b.running,false);assert.ok(b.begin(ctx,100));b.record(110,ctx,render);b.record(109,ctx,render);assert.equal(b.running,false)
})
