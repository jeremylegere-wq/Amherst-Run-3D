import {seeded} from './world.ts'

/** Original synthesised ambience. No downloaded audio, no recording or microphone access. */
export class AmbientAudio{
 private context?:AudioContext
 private wind?:GainNode
 private rain?:GainNode
 private master?:GainNode
 private nextBird=0
 private enabled=false
 private rng=seeded(148)
 get playing(){return this.enabled&&this.context?.state==='running'}
 async toggle(){
  if(this.enabled){this.enabled=false;await this.context?.suspend();return false}
  try{
   if(!this.context){
    const context=new AudioContext(),master=context.createGain();this.context=context;this.master=master;master.gain.value=.32;master.connect(context.destination)
    const frames=context.sampleRate*3,noise=context.createBuffer(1,frames,context.sampleRate),data=noise.getChannelData(0),r=seeded(8317)
    for(let i=0;i<frames;i++)data[i]=(r()*2-1)*(.85+.15*Math.sin(i/frames*Math.PI*2))
    const loop=(type:BiquadFilterType,hz:number)=>{const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();src.buffer=noise;src.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=.3;gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(master);src.start();return gain}
    this.wind=loop('lowpass',330);this.rain=loop('highpass',1750)
   }
   await this.context.resume();this.enabled=this.context.state==='running';return this.enabled
  }catch{this.enabled=false;return false}
 }
 update(wind:number,rain:number,night:number,aerial:boolean){
  if(!this.playing||!this.context||!this.wind||!this.rain||!this.master)return
  const ctx=this.context,t=ctx.currentTime
  this.wind.gain.setTargetAtTime(.025+wind*(aerial?.14:.09),t,.25);this.rain.gain.setTargetAtTime(rain*(aerial?.025:.16),t,.2)
  // Short, irregular two-note chirps in dry daylight, quiet against wind.
  if(t>=this.nextBird){this.nextBird=t+5+this.rng()*12;if(!aerial&&rain<.15&&night<.25){
   for(let i=0;i<2;i++){const start=t+i*.19,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(2050+this.rng()*950,start);osc.frequency.exponentialRampToValueAtTime(3100+this.rng()*600,start+.10);gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.018,start+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+.17);osc.connect(gain);gain.connect(this.master);osc.start(start);osc.stop(start+.18)}
  }}
 }
 visibility(hidden:boolean){if(this.enabled&&this.context){void (hidden?this.context.suspend():this.context.resume()).catch(()=>{})}}
 dispose(){this.enabled=false;void this.context?.close().catch(()=>{})}
}
