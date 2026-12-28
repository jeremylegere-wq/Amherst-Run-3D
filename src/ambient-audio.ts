import {seeded} from './world.ts'
export type Listener={x:number;z:number;yaw:number}
export type EngineSource={id:number;x:number;z:number;speed:number;load?:number;player?:boolean}
export type AudioMotion={listener:Listener;engines:EngineSource[];walkDistance:number;paved:boolean;active:boolean}
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
export const TRAFFIC_VOICES=4
export function acousticPosition(listener:Listener,source:{x:number;z:number}){
 const dx=source.x-listener.x,dz=source.z-listener.z,d=Math.hypot(dx,dz)
 const pan=d<.01?0:clamp((dx*Math.cos(listener.yaw)-dz*Math.sin(listener.yaw))/Math.max(1,d),-1,1)
 const gain=(1/(1+(d/22)**2))*clamp((120-d)/35,0,1)
 return {pan,gain,distance:d}
}
export function engineTone(speed:number,load=0){
 const v=clamp(Number.isFinite(speed)?Math.abs(speed):0,0,18),l=clamp(Number.isFinite(load)?Math.abs(load):0,0,1)
 // Original continuous synthetic approximation, not a real recorded engine.
 const gear=Math.min(3,Math.floor(v/4.5)),rpm=35+(v-gear*3.1)*4.4+l*10
 return {hz:rpm,filter:170+v*19+l*140,level:.42+v*.026+l*.23}
}
export function selectTrafficVoices(listener:Listener,engines:EngineSource[],previous:Set<number>){
 return engines.filter(e=>!e.player&&Number.isFinite(e.x)&&Number.isFinite(e.z)&&acousticPosition(listener,e).distance<120)
 .sort((a,b)=>(acousticPosition(listener,a).distance-(previous.has(a.id)?9:0))-(acousticPosition(listener,b).distance-(previous.has(b.id)?9:0))||a.id-b.id).slice(0,TRAFFIC_VOICES)
}
type Voice={id:number|null;fundamental:OscillatorNode;harmonic:OscillatorNode;filter:BiquadFilterNode;gain:GainNode;pan:StereoPannerNode}
export class AmbientAudio{
 private context?:AudioContext
 private wind?:GainNode
 private rain?:GainNode
 private master?:GainNode
 private noise?:AudioBuffer
 private voices:Voice[]=[]
 private nextBird=0
 private enabled=false
 private rng=seeded(148)
 private lastWalk=0
 private footRemainder=0
 private trafficVoices:number
 constructor(trafficVoices=TRAFFIC_VOICES){this.trafficVoices=trafficVoices}
 get playing(){return this.enabled&&this.context?.state==='running'}
 get voiceCount(){return this.voices.filter(v=>v.id!==null).length}
 async toggle(){
  if(this.enabled){this.enabled=false;await this.context?.suspend();return false}
  try{
   if(!this.context){
    const context=new AudioContext(),master=context.createGain();this.context=context;this.master=master;master.gain.value=.27
    const limiter=context.createDynamicsCompressor();limiter.threshold.value=-18;limiter.ratio.value=5;master.connect(limiter);limiter.connect(context.destination)
    const frames=context.sampleRate*3,noise=context.createBuffer(1,frames,context.sampleRate),data=noise.getChannelData(0),r=seeded(8317);this.noise=noise
    for(let i=0;i<frames;i++)data[i]=(r()*2-1)*(.85+.15*Math.sin(i/frames*Math.PI*2))
    const loop=(type:BiquadFilterType,hz:number)=>{const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();src.buffer=noise;src.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=.3;gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(master);src.start();return gain}
    this.wind=loop('lowpass',330);this.rain=loop('highpass',1750)
    for(let i=0;i<this.trafficVoices+1;i++){
     const fundamental=context.createOscillator(),harmonic=context.createOscillator(),harmonicGain=context.createGain(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner()
     fundamental.type='triangle';fundamental.frequency.value=35;harmonic.type='sawtooth';harmonic.frequency.value=70;harmonicGain.gain.value=.13;filter.type='lowpass';filter.frequency.value=180;filter.Q.value=.55;gain.gain.value=0
     fundamental.connect(filter);harmonic.connect(harmonicGain);harmonicGain.connect(filter);filter.connect(gain);gain.connect(pan);pan.connect(master);fundamental.start();harmonic.start()
     this.voices.push({id:null,fundamental,harmonic,filter,gain,pan})
    }
   }
   await this.context.resume();this.enabled=this.context.state==='running';return this.enabled
  }catch{this.enabled=false;return false}
 }
 private engine(v:Voice,e:EngineSource|undefined,listener:Listener,t:number){
  v.id=e?.id??null
  if(!e){v.gain.gain.setTargetAtTime(0,t,.09);return}
  const pos=acousticPosition(listener,e),tone=engineTone(e.speed,e.load)
  v.fundamental.frequency.setTargetAtTime(tone.hz,t,.12);v.harmonic.frequency.setTargetAtTime(tone.hz*2.02,t,.12)
  v.filter.frequency.setTargetAtTime(tone.filter,t,.12);v.pan.pan.setTargetAtTime(e.player?pos.pan*.35:pos.pan,t,.10)
  v.gain.gain.setTargetAtTime(tone.level*(e.player?.15:.055)*pos.gain,t,.14)
 }
 private footstep(paved:boolean,t:number){
  const ctx=this.context,master=this.master,noise=this.noise;if(!ctx||!master||!noise)return
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
  src.buffer=noise;filter.type='bandpass';filter.frequency.value=(paved?850:420)+this.rng()*210;filter.Q.value=.65
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.047,t+.014);gain.gain.exponentialRampToValueAtTime(.0001,t+(paved?.115:.17))
  src.connect(filter);filter.connect(gain);gain.connect(master);src.start(t,this.rng()*2);src.stop(t+.19)
 }
 update(wind:number,rain:number,night:number,aerial:boolean,motion?:AudioMotion){
  if(!this.playing||!this.context||!this.wind||!this.rain||!this.master){if(motion)this.lastWalk=motion.walkDistance;return}
  const ctx=this.context,t=ctx.currentTime
  this.wind.gain.setTargetAtTime(.025+wind*(aerial?.14:.09),t,.25);this.rain.gain.setTargetAtTime(rain*(aerial?.025:.16),t,.2)
  const listener=motion?.listener??{x:0,z:0,yaw:0},engines=motion?.active&&!aerial?motion.engines:[]
  const chosen=selectTrafficVoices(listener,engines,new Set(this.voices.slice(1).map(v=>v.id).filter((id):id is number=>id!==null)))
  if(this.voices.length){
   this.engine(this.voices[0],engines.find(e=>e.player),listener,t)
   const assigned=new Map(chosen.map(e=>[e.id,e])),used=new Set<number>()
   for(const v of this.voices.slice(1))if(v.id!==null&&assigned.has(v.id)){used.add(v.id);this.engine(v,assigned.get(v.id),listener,t)}
   else v.id=null
   for(const v of this.voices.slice(1))if(v.id===null){const e=chosen.find(e=>!used.has(e.id));if(e)used.add(e.id);this.engine(v,e,listener,t)}
  }
  if(motion){
   const distance=clamp(motion.walkDistance-this.lastWalk,0,2);this.lastWalk=motion.walkDistance
   if(motion.active&&!aerial){this.footRemainder+=distance;if(this.footRemainder>=.78){this.footRemainder%=.78;this.footstep(motion.paved,t)}}else this.footRemainder=0
  }
  // Quiet original two-note chirps, with a stable side for both notes.
  if(t>=this.nextBird){this.nextBird=t+5+this.rng()*12;if(motion?.active!==false&&!aerial&&rain<.15&&night<.25){
   const pan=ctx.createStereoPanner();pan.pan.value=this.rng()*1.8-.9;pan.connect(this.master)
   for(let i=0;i<2;i++){const start=t+i*.19,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(2050+this.rng()*950,start);osc.frequency.exponentialRampToValueAtTime(3100+this.rng()*600,start+.10);gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.018,start+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+.17);osc.connect(gain);gain.connect(pan);osc.start(start);osc.stop(start+.18);if(i===1)osc.onended=()=>pan.disconnect()}
  }}
 }
 visibility(hidden:boolean){if(this.enabled&&this.context){void (hidden?this.context.suspend():this.context.resume()).catch(()=>{})}}
 dispose(){this.enabled=false;this.voices=[];void this.context?.close().catch(()=>{})}
}
