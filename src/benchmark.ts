import type {RenderMetrics} from './presentation.ts'
export const BENCHMARK_WARMUP=6,BENCHMARK_SAMPLES=24,BENCHMARK_TIMEOUT=90000
export type BenchmarkContext={quality:string;style:string;mode:string;x:number;z:number;altitude:number;yaw:number;pitch:number;hour:number;weather:string;activity:boolean;motion:boolean;cycle:boolean;viewport:[number,number];pixelRatio:number;near:number;mid:number;far:number;loaded:number;wanted:number;pending:number;errors:number;route:string}
export type BenchmarkResult={schema:1;measurement:'rendered-frame-interval';context:BenchmarkContext;samplesMs:number[];medianMs:number;p95Ms:number;meanMs:number;fps:number;render:RenderMetrics}
const round=(n:number)=>Math.round(n*100)/100
export class FrameBenchmark {
 running=false;message='Measure a fixed, fully loaded view.';result:BenchmarkResult|null=null
 private context:BenchmarkContext|null=null;private start=0;private last:number|null=null;private warm=0;private samples:number[]=[]
 get count(){return this.samples.length}
 begin(ctx:BenchmarkContext,now:number){
  if(ctx.pending||ctx.errors||ctx.loaded!==ctx.wanted||!ctx.loaded){this.message='Wait for all sectors to finish loading.';return false}
  this.context=structuredClone(ctx);this.start=now;this.last=null;this.warm=0;this.samples=[];this.result=null;this.running=true;this.message='Warming up the renderer…';return true
 }
 cancel(message='Benchmark cancelled.'){if(this.running){this.running=false;this.message=message}}
 record(now:number,ctx:BenchmarkContext,render:RenderMetrics){
  if(!this.running||!this.context)return
  if(JSON.stringify(this.context)!==JSON.stringify(ctx)){this.cancel('View or settings changed. Run again.');return}
  if(!Number.isFinite(now)||now-this.start>BENCHMARK_TIMEOUT||this.last!==null&&now<=this.last){this.cancel('Benchmark timed out or frame timing was interrupted.');return}
  if(now<this.start)return
  const delta=this.last===null?0:now-this.last;this.last=now;if(!delta)return
  if(this.warm<BENCHMARK_WARMUP){this.warm++;return}
  this.samples.push(delta);this.message='Measuring frames · '+this.samples.length+'/'+BENCHMARK_SAMPLES
  if(this.samples.length<BENCHMARK_SAMPLES)return
  const sorted=[...this.samples].sort((a,b)=>a-b),mean=this.samples.reduce((a,b)=>a+b,0)/this.samples.length,mid=Math.floor(sorted.length/2),median=(sorted[mid-1]+sorted[mid])/2,p95=sorted[Math.ceil(sorted.length*.95)-1]
  this.result={schema:1,measurement:'rendered-frame-interval',context:this.context,samplesMs:this.samples.map(round),medianMs:round(median),p95Ms:round(p95),meanMs:round(mean),fps:round(1000/mean),render:{...render}}
  this.running=false;this.message=median.toFixed(1)+' ms median · '+p95.toFixed(1)+' ms p95 · '+this.result.fps+' FPS'
 }
}
