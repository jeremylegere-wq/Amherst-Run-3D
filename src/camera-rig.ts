import {type Driving,type Pose} from './mobility.ts'
export type CameraView='chase'|'wide'|'hood'
export type CameraFrame={x:number;y:number;z:number;yaw:number;pitch:number;fov:number}
export type Ground=(x:number,z:number)=>number
export const cameraViews:CameraView[]=['chase','wide','hood']
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const safe=(p:CameraFrame)=>Object.values(p).every(Number.isFinite)
export function terrainAttitude(p:Pose,g:Ground){
 const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=Math.cos(p.yaw),rz=-Math.sin(p.yaw)
 const h=(forward:number,right:number)=>g(p.x+forward*fx+right*rx,p.z+forward*fz+right*rz)
 const pitch=clamp(Math.atan2(h(1.4,0)-h(-1.4,0),2.8),-.30,.30)
 const roll=clamp(Math.atan2(h(0,.85)-h(0,-.85),1.7),-.24,.24)
 return {pitch,roll,grade:(h(2,0)-h(-2,0))/4}
}
/** Frame target with a line probe against mapped building footprint obstacles. */
export function driveCameraTarget(p:Driving,view:CameraView,g:Ground,blocked:(x:number,z:number)=>boolean):CameraFrame{
 if(view==='hood'){
  const x=p.x-Math.sin(p.yaw)*1.04,z=p.z-Math.cos(p.yaw)*1.04
  const tilt=terrainAttitude(p,g)
  return {x,y:g(x,z)+1.63,z,yaw:p.yaw,pitch:clamp(tilt.pitch*.33-.035,-.18,.18),fov:66}
 }
 const wide=view==='wide',wanted=wide?12.5:7.8,h=wide?6.1:3.9
 let distance=wanted
 for(let d=2.7;d<wanted+.3;d+=.45)if(blocked(p.x+Math.sin(p.yaw)*d,p.z+Math.cos(p.yaw)*d)){distance=Math.max(2.3,d-.55);break}
 const x=p.x+Math.sin(p.yaw)*distance,z=p.z+Math.cos(p.yaw)*distance,y=Math.max(g(x,z)+h,g(p.x,p.z)+h)
 return {x,y,z,yaw:p.yaw,pitch:-Math.atan2(y-(g(p.x,p.z)+1.15),distance+(wide?7:5)),fov:wide?72:64}
}
export class DriveCamera {
 view:CameraView='chase'
 private frame?:CameraFrame
 cycle(){this.view=cameraViews[(cameraViews.indexOf(this.view)+1)%cameraViews.length];this.reset();return this.view}
 reset(){this.frame=undefined}
 update(p:Driving,g:Ground,blocked:(x:number,z:number)=>boolean,dt:number,reducedMotion:boolean){
  const target=driveCameraTarget(p,this.view,g,blocked),old=this.frame
  if(!old||!safe(old)||Math.hypot(old.x-target.x,old.z-target.z)>20||reducedMotion||this.view==='hood'){this.frame=target;return target}
  const mix=1-Math.exp(-clamp(dt,0,.1)*8),yawMix=1-Math.exp(-clamp(dt,0,.1)*11)
  const frame={x:old.x+(target.x-old.x)*mix,y:old.y+(target.y-old.y)*mix,z:old.z+(target.z-old.z)*mix,yaw:old.yaw+angle(target.yaw-old.yaw)*yawMix,pitch:old.pitch+(target.pitch-old.pitch)*mix,fov:target.fov}
  // A smoothing path may cross a wall even when its end point is valid.
  if(blocked(frame.x,frame.z)||[.25,.5,.75].some(f=>blocked(p.x+(frame.x-p.x)*f,p.z+(frame.z-p.z)*f)))this.frame=target
  else this.frame=frame
  return this.frame
 }
}
export type PhotoInput={forward:number;side:number;vertical:number;turn:number;faster:boolean}
/** Independent camera bounded around the original position; never changes player or streamer coordinates. */
export class PhotoCamera{
 readonly anchor:CameraFrame
 frame:CameraFrame
 hidden=false
 constructor(frame:CameraFrame){this.anchor={...frame};this.frame={...frame}}
 look(dx:number,dy:number){this.frame.yaw=angle(this.frame.yaw-dx*.0023);this.frame.pitch=clamp(this.frame.pitch-dy*.0023,-1.52,1.52)}
 /** A bounded architectural overview, with no player or streaming-position change. */
 roofView(){this.frame={...this.anchor,y:this.anchor.y+12,pitch:-.48,fov:62}}
 lens(fov:number){if(Number.isFinite(fov))this.frame.fov=clamp(fov,28,95)}
 move(input:PhotoInput,dt:number,g:Ground,bounds:[number,number,number,number]){
  const p=this.frame,h=this.anchor,n=Math.max(1,Math.hypot(input.forward,input.side,input.vertical)),d=clamp(dt,0,.1)*(input.faster?18:6)/n
  p.yaw=angle(p.yaw+input.turn*clamp(dt,0,.1)*1.2)
  let x=clamp(p.x+(-Math.sin(p.yaw)*input.forward+Math.cos(p.yaw)*input.side)*d,bounds[0]+2,bounds[2]-2)
  let z=clamp(p.z+(-Math.cos(p.yaw)*input.forward-Math.sin(p.yaw)*input.side)*d,bounds[1]+2,bounds[3]-2)
  const r=Math.hypot(x-h.x,z-h.z);if(r>65){x=h.x+(x-h.x)*65/r;z=h.z+(z-h.z)*65/r}
  p.x=x;p.z=z;p.y=Math.max(g(x,z)+.8,clamp(p.y+input.vertical*d,h.y-45,h.y+45))
 }
}
