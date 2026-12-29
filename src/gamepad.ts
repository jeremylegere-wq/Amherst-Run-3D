/** Shared standard-layout game controller input for Android and the browser.
 * Android's native bridge has priority and uses the same indices as W3C Gamepad.
 */
export const PAD={a:0,b:1,x:2,y:3,lb:4,rb:5,lt:6,rt:7,select:8,start:9,l3:10,r3:11,up:12,down:13,left:14,right:15,home:16} as const
export const PAD_BUTTONS=17
export type PadSnapshot={key:string;name:string;source:'android'|'browser';axes:number[];buttons:number[];presses?:number[]}
export type PadFrame={connected:boolean;name:string;source:PadSnapshot['source']|null;moveX:number;moveY:number;lookX:number;lookY:number;lt:number;rt:number;down:boolean[];pressed:boolean[]}
const clamp=(v:unknown,min=-1,max=1)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):0
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:0
export function deadzoneStick(x:unknown,y:unknown,deadzone=.17):[number,number]{
 const a=clamp(x),b=clamp(y),length=Math.hypot(a,b),d=clamp(deadzone,0,.95)
 if(length<=d)return [0,0]
 const magnitude=(Math.min(1,length)-d)/(1-d)
 return [a/length*magnitude,b/length*magnitude]
}
const trigger=(value:unknown)=>Math.max(0,(clamp(value,0,1)-.08)/.92)
export const inputAxis=(...values:number[])=>clamp(values.reduce((a,b)=>a+b,0))
export const buttonHeld=(pad:PadFrame,button:number)=>!!pad.down[button]
export const buttonPressed=(pad:PadFrame,button:number)=>!!pad.pressed[button]
export function drivePad(pad:PadFrame,speed:number){
 const usingTriggers=pad.lt>0||pad.rt>0
 return {throttle:usingTriggers?inputAxis(pad.rt,-pad.lt):pad.moveY,steer:pad.moveX,brake:buttonHeld(pad,PAD.b)||(pad.lt>0&&speed>.15&&pad.rt<=pad.lt)}
}
const neutral=():PadFrame=>({connected:false,name:'',source:null,moveX:0,moveY:0,lookX:0,lookY:0,lt:0,rt:0,down:Array(PAD_BUTTONS).fill(false),pressed:Array(PAD_BUTTONS).fill(false)})
/** Rising edges for menu/actions; native press counters retain very brief taps
 * even when rendering is slow. Reconnection/focus loss never fires a held button.
 */
export class GamepadInput{
 private key:string|null=null
 private previous:boolean[]=Array(PAD_BUTTONS).fill(false)
 private counters:number[]=Array(PAD_BUTTONS).fill(0)
 private suspended=false
 suspend(){this.key=null;this.suspended=true;this.previous.fill(false);this.counters.fill(0)}
 update(raw:PadSnapshot|null):PadFrame{
  if(!raw){this.suspend();return neutral()}
  const down=Array.from({length:PAD_BUTTONS},(_,i)=>clamp(raw.buttons[i],0,1)>.5)
  const counters=Array.from({length:PAD_BUTTONS},(_,i)=>count(raw.presses?.[i]))
  const same=this.key===raw.key&&!this.suspended
  const pressed=down.map((v,i)=>same&&(v&&!this.previous[i]||counters[i]>this.counters[i]))
  this.key=raw.key;this.previous=down;this.counters=counters;this.suspended=false
  const [lx,ly]=deadzoneStick(raw.axes[0],raw.axes[1]),[rx,ry]=deadzoneStick(raw.axes[2],raw.axes[3])
  const dx=Number(down[PAD.right])-Number(down[PAD.left]),dy=Number(down[PAD.up])-Number(down[PAD.down])
  const x=Math.abs(lx)>0?lx:dx,y=Math.abs(ly)>0?-ly:dy,n=Math.max(1,Math.hypot(x,y))
  return {connected:true,name:raw.name,source:raw.source,moveX:x/n,moveY:y/n,lookX:rx,lookY:ry,lt:trigger(raw.buttons[PAD.lt]),rt:trigger(raw.buttons[PAD.rt]),down,pressed}
 }
}
/** Explicitly validate the tiny read-only native JSON protocol. */
export function nativeSnapshot(json:string):PadSnapshot|null{
 try{
  const o=JSON.parse(json)
  if(!o||o.connected!==true||typeof o.id!=='number'||!Number.isFinite(o.id)||typeof o.name!=='string'||!Array.isArray(o.axes)||!Array.isArray(o.buttons))return null
  return {key:'android:'+o.id,name:o.name.slice(0,100)||'Android gamepad',source:'android',axes:Array.from({length:4},(_,i)=>clamp(o.axes[i])),buttons:Array.from({length:PAD_BUTTONS},(_,i)=>clamp(o.buttons[i],0,1)),presses:Array.isArray(o.presses)?Array.from({length:PAD_BUTTONS},(_,i)=>count(o.presses[i])):undefined}
 }catch{return null}
}
type BrowserPad=Pick<Gamepad,'connected'|'index'|'id'|'mapping'|'axes'|'buttons'>
/** Browsers that provide a standard mapping need no vendor-specific profiles.
 * Common unmapped twin-stick devices are accepted only with standard-sized controls.
 */
export function browserSnapshot(pads:ArrayLike<BrowserPad|null>|null|undefined,previousKey?:string):PadSnapshot|null{
 if(!pads)return null
 const options=Array.from(pads).filter((p):p is BrowserPad=>!!p&&p.connected&&(p.mapping==='standard'||p.axes.length>=4&&p.buttons.length>=16))
 const p=options.find(p=>'browser:'+p.index===previousKey)??options.find(p=>p.mapping==='standard')??options[0]
 return p?{key:'browser:'+p.index,name:p.id.slice(0,100)||'Game controller',source:'browser',axes:Array.from(p.axes),buttons:Array.from(p.buttons,b=>b.value)}:null
}
type NativeBridge={snapshot:()=>string}
export class GamepadPoller{
 private input=new GamepadInput()
 private key:string|undefined
 private nativeJSON:string|undefined
 private cachedNative:PadSnapshot|null=null
 suspend(){this.input.suspend()}
 poll():PadFrame{
  let snapshot:PadSnapshot|null=null
  const native=(window as unknown as {AmherstGamepad?:NativeBridge}).AmherstGamepad
  try{if(native){const json=native.snapshot();if(json!==this.nativeJSON){this.nativeJSON=json;this.cachedNative=nativeSnapshot(json)}snapshot=this.cachedNative}else snapshot=browserSnapshot(navigator.getGamepads?.(),this.key)}catch{}
  this.key=snapshot?.key
  return this.input.update(snapshot)
 }
}
/** One repeat stream for menus, independent from rendering cadence. */
export class PadMenuRepeat{
 private direction=''
 private at=0
 reset(){this.direction='';this.at=0}
 update(pad:PadFrame,now:number){
  const vertical=pad.moveY>.55||buttonPressed(pad,PAD.up)?'up':pad.moveY<-.55||buttonPressed(pad,PAD.down)?'down':''
  const horizontal=pad.moveX>.55||buttonPressed(pad,PAD.right)?'right':pad.moveX<-.55||buttonPressed(pad,PAD.left)?'left':''
  const direction=vertical||horizontal
  if(!direction){this.reset();return ''}
  if(direction!==this.direction){this.direction=direction;this.at=now+330;return direction}
  if(now>=this.at){this.at=now+125;return direction}
  return ''
 }
}
/** Navigate existing dialogs and controls without synthesizing untrusted key events. */
export function navigatePadMenu(container:HTMLElement,pad:PadFrame,repeat:PadMenuRepeat,now:number){
 const items=[...container.querySelectorAll<HTMLElement>('button,select,input[type=checkbox],input[type=range]')].filter(e=>!e.hasAttribute('disabled')&&!e.closest('[hidden]')&&e.getClientRects().length>0)
 if(!items.length)return
 let index=items.indexOf(document.activeElement as HTMLElement)
 if(index<0){index=0;items[0].focus({preventScroll:true})}
 const direction=repeat.update(pad,now),active=items[index]
 if(direction==='left'||direction==='right'){
  const sign=direction==='left'?-1:1
  if(active instanceof HTMLSelectElement){
   const next=Math.max(0,Math.min(active.options.length-1,active.selectedIndex+sign))
   if(next!==active.selectedIndex){active.selectedIndex=next;active.dispatchEvent(new Event('change',{bubbles:true}))}
  }else if(active instanceof HTMLInputElement&&active.type==='range'){
   const step=Number(active.step)||1,next=Math.max(Number(active.min),Math.min(Number(active.max),Number(active.value)+sign*step));active.value=String(next);active.dispatchEvent(new Event('input',{bubbles:true}))
  }else items[(index+sign+items.length)%items.length].focus()
 }else if(direction==='up'||direction==='down')items[(index+(direction==='up'?-1:1)+items.length)%items.length].focus()
 if(buttonPressed(pad,PAD.a)){
  const focus=document.activeElement as HTMLElement
  if(focus instanceof HTMLButtonElement||focus instanceof HTMLInputElement&&focus.type==='checkbox')focus.click()
 }
}
