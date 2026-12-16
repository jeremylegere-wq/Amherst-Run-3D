import * as T from 'three'
import {ground,type Overview} from './world.ts'
export function regionalLandmarks(world:Overview){
 const group=new T.Group(),rotors:{rotor:T.Group;phase:number}[]=[]
 const ivory=new T.MeshStandardMaterial({color:0xe5e6dd,roughness:.68}),red=new T.MeshStandardMaterial({color:0xa54438,roughness:.7}),dark=new T.MeshStandardMaterial({color:0x323c3c,roughness:.6})
 const mesh=(g:T.BufferGeometry,m:T.Material,parent:T.Object3D,x:number,y:number,z:number)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 for(const l of world.landmarks){
  const base=new T.Group();base.position.set(l.x,ground(world.terrain,l.x,l.z),l.z);group.add(base)
  if(l.kind==='turbine'){
   const h=l.h??80,len=l.blade??48
   mesh(new T.CylinderGeometry(1.45,2.5,h,12),ivory,base,0,h/2,0)
   mesh(new T.BoxGeometry(4.6,4,8),ivory,base,0,h,1.5)
   base.rotation.y=.8
   const rotor=new T.Group();rotor.position.set(0,h,-3.3);base.add(rotor)
   mesh(new T.SphereGeometry(2.3,12,8),ivory,rotor,0,0,0)
   for(let i=0;i<3;i++){
    const blade=new T.Group();blade.rotation.z=i*Math.PI*2/3;rotor.add(blade)
    const shape=new T.Shape();shape.moveTo(-1,1);shape.lineTo(-2.1,len*.2);shape.lineTo(-.3,len);shape.lineTo(.6,len);shape.lineTo(1.4,len*.25);shape.closePath()
    mesh(new T.ExtrudeGeometry(shape,{depth:.36,bevelEnabled:false}),ivory,blade,0,0,-.18)
   }rotors.push({rotor,phase:l.phase??0})
  }else if(l.kind==='lighthouse'){
   // Original stylised marker, not a surveyed model of the welcome centre.
   mesh(new T.CylinderGeometry(1.35,2,8,8),ivory,base,0,4,0)
   mesh(new T.CylinderGeometry(1.8,1.8,.45,8),red,base,0,7.8,0)
   mesh(new T.CylinderGeometry(1.2,1.2,1.7,8),dark,base,0,8.8,0)
   mesh(new T.ConeGeometry(1.85,1.7,8),red,base,0,10.2,0)
  }
 }
 return {group,update(time:number){for(const {rotor,phase} of rotors)rotor.rotation.z=phase+time*.54}}
}
