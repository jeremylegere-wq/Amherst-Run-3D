import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PAD,PAD_BUTTONS,deadzoneStick,GamepadInput,PadMenuRepeat,browserSnapshot,nativeSnapshot,drivePad,inputAxis} from '../src/gamepad.ts'
import {driveStep} from '../src/mobility.ts'
const snapshot=(overrides={})=>({key:'android:10',name:'HID controller',source:'android',axes:[0,0,0,0],buttons:Array(PAD_BUTTONS).fill(0),presses:Array(PAD_BUTTONS).fill(0),...overrides})
const button=(...indices)=>Array.from({length:PAD_BUTTONS},(_,i)=>indices.includes(i)?1:0)
const approx=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`)

test('radial analogue deadzone removes drift while preserving proportional motion and direction',()=>{
 assert.deepEqual(deadzoneStick(.03,-.08),[0,0]);assert.deepEqual(deadzoneStick(NaN,Infinity),[0,0])
 const [x,y]=deadzoneStick(.5,-.5);assert.ok(x>0&&y<0);approx(x,-y)
 assert.ok(Math.hypot(...deadzoneStick(1,1))<=1.000001);assert.ok(Math.hypot(...deadzoneStick(.4,0))<.4)
 const g=new GamepadInput(),p=g.update(snapshot({axes:[.4,-.5,.7,.3]}))
 assert.ok(p.moveX>0&&p.moveY>0&&p.lookX>0&&p.lookY>0);assert.ok(Math.hypot(p.moveX,p.moveY)<1)
 assert.equal(inputAxis(1,.5),1);assert.equal(inputAxis(-1,1),0)
})
test('D-pad navigation is normalized and independent right stick still works',()=>{
 const p=new GamepadInput().update(snapshot({buttons:button(PAD.up,PAD.right),axes:[0,0,1,0]}))
 approx(p.moveX,Math.SQRT1_2);approx(p.moveY,Math.SQRT1_2);approx(p.lookX,1)
})
test('action edges fire once; native press counts preserve taps between frames',()=>{
 const g=new GamepadInput();g.update(snapshot())
 let p=g.update(snapshot({buttons:button(PAD.a)}))
 assert.equal(p.pressed[PAD.a],true)
 p=g.update(snapshot({buttons:button(PAD.a)}));assert.equal(p.pressed[PAD.a],false)
 p=g.update(snapshot());assert.equal(p.down[PAD.a],false)
 const counts=Array(PAD_BUTTONS).fill(0);counts[PAD.x]=1
 p=g.update(snapshot({presses:counts}));assert.equal(p.pressed[PAD.x],true);assert.equal(p.down[PAD.x],false)
 p=g.update(snapshot({presses:counts}));assert.equal(p.pressed[PAD.x],false)
})
test('disconnect and suspension clear movement and prevent held-button actions on reconnect',()=>{
 const g=new GamepadInput();g.update(snapshot());assert.equal(g.update(snapshot({buttons:button(PAD.y)})).pressed[PAD.y],true)
 const off=g.update(null);assert.equal(off.connected,false);assert.equal(off.moveX,0);assert.ok(off.down.every(x=>!x))
 assert.equal(g.update(snapshot({buttons:button(PAD.y)})).pressed[PAD.y],false)
 g.suspend();assert.equal(g.update(snapshot({buttons:button(PAD.y)})).pressed[PAD.y],false)
 g.update(snapshot());assert.equal(g.update(snapshot({buttons:button(PAD.y)})).pressed[PAD.y],true)
})
test('native snapshots validate shape, clamp axes and prioritize valid gamepad layout',()=>{
 assert.equal(nativeSnapshot('invalid'),null);assert.equal(nativeSnapshot('{"connected":false}'),null)
 const p=nativeSnapshot(JSON.stringify({connected:true,id:6,name:'Third party controller',axes:[5,-5,0,.4],buttons:[2],presses:[1]}))
 assert.equal(p.key,'android:6');assert.deepEqual(p.axes,[1,-1,0,.4]);assert.equal(p.buttons[0],1);assert.equal(p.buttons.length,17);assert.equal(p.presses[0],1)
 const browser={connected:true,index:0,id:'Standard USB gamepad',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
 assert.equal(browserSnapshot([null,browser]).source,'browser');assert.equal(browserSnapshot([null,{...browser,connected:false}]),null)
 assert.equal(browserSnapshot([{...browser,mapping:'',buttons:[]}]),null)
 assert.equal(browserSnapshot([browser,{...browser,index:2}], 'browser:2').key,'browser:2')
})
test('trigger throttle is analogue, left trigger brakes then reverses, face brake works',()=>{
 const g=new GamepadInput(),buttons=Array(PAD_BUTTONS).fill(0);buttons[PAD.rt]=.5
 let p=g.update(snapshot({buttons,axes:[.5,0,0,0]}));let controls=drivePad(p,0)
 assert.ok(controls.throttle>.3&&controls.throttle<.6);assert.ok(controls.steer>0);assert.equal(controls.brake,false)
 buttons[PAD.lt]=1;buttons[PAD.rt]=0;p=g.update(snapshot({buttons}));assert.equal(drivePad(p,8).brake,true);assert.equal(drivePad(p,0).brake,false);assert.equal(drivePad(p,0).throttle,-1)
 p=g.update(snapshot({buttons:button(PAD.b)}));assert.equal(drivePad(p,1).brake,true)
 const origin={x:0,z:0,yaw:0,speed:0,steer:0};let slow=origin,fast=origin
 for(let i=0;i<240;i++){slow=driveStep(slow,{throttle:.35,steer:0,brake:false},.05,()=>true,true);fast=driveStep(fast,{throttle:1,steer:0,brake:false},.05,()=>true,true)}
 approx(slow.speed,16*.35);approx(fast.speed,16);assert.ok(Math.abs(slow.z)<Math.abs(fast.z))
})
test('menu repeat does not scroll every animation frame',()=>{
 const g=new GamepadInput(),repeat=new PadMenuRepeat();g.update(snapshot())
 const p=g.update(snapshot({buttons:button(PAD.down)}))
 assert.equal(repeat.update(p,100),'down');assert.equal(repeat.update(p,250),'');assert.equal(repeat.update(p,431),'down')
 assert.equal(repeat.update(p,500),'');assert.equal(repeat.update(g.update(snapshot()),600),'')
 assert.equal(repeat.update(g.update(snapshot({buttons:button(PAD.up)})),601),'up')
})
