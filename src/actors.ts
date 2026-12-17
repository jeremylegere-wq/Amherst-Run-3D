import * as T from 'three'
import {type Actor,type Driving,type Pose,MAX_CARS,MAX_PEDESTRIANS} from './mobility.ts'
import {terrainAttitude} from './camera-rig.ts'
import {MAX_PARK_PEOPLE,type ParkWalker} from './park-activity.ts'
import {MAX_PARKED_CARS,type ParkedVehicle} from './parking-life.ts'
import type {VehicleForm} from './activity-profile.ts'
type VisualActor=Actor|ParkWalker|ParkedVehicle
type Pedestrian=Actor|ParkWalker
const CAR_CAPACITY=MAX_CARS+MAX_PARKED_CARS+1
const PEOPLE_CAPACITY=MAX_PEDESTRIANS+MAX_PARK_PEOPLE
type V=[number,number,number]
const VEHICLES=[0x864a3d,0x345b72,0xd2c8a6,0x6e7f68,0x43494b,0x9c8f78,0x9b9da0,0x8f7050]
const CLOTHES=[0x855647,0x4b6179,0x687b65,0xc6aa78,0x6b646a,0x9f9d94,0x805d6b,0x49615c]
const SKIN=[0xe0b48b,0xbe855c,0x8c6044,0xd7a68a,0xa57657]
type Part={p:V;s:V;rx?:number;ry?:number;rz?:number;color?:number}
/** Batched low-poly models, with fixed GPU allocation per material. Front is local -Z. */
class Batch{
 readonly mesh:T.InstancedMesh
 private root=new T.Matrix4()
 private dummy=new T.Object3D()
 private color=new T.Color()
 private pos=new T.Vector3()
 private rot=new T.Quaternion()
 private scale=new T.Vector3(1,1,1)
 private axis=new T.Vector3(0,1,0)
 private tilt=new T.Quaternion()
 private tiltEuler=new T.Euler()
 private count=0
 constructor(g:T.BufferGeometry,mat:T.Material,capacity:number,name:string){this.mesh=new T.InstancedMesh(g,mat,capacity);this.mesh.count=0;this.mesh.name=name;this.mesh.frustumCulled=false;this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.mesh.receiveShadow=true}
 start(){this.count=0}
 pose(p:Pose,y:number,pitch=0,roll=0){
  this.pos.set(p.x,y,p.z);this.rot.setFromAxisAngle(this.axis,p.yaw);if(pitch||roll)this.rot.multiply(this.tilt.setFromEuler(this.tiltEuler.set(pitch,0,roll)));this.root.compose(this.pos,this.rot,this.scale)
 }
 part(p:Part){
  this.dummy.position.set(...p.p);this.dummy.scale.set(...p.s);this.dummy.rotation.set(p.rx??0,p.ry??0,p.rz??0);this.dummy.updateMatrix()
  this.dummy.matrix.premultiply(this.root);this.mesh.setMatrixAt(this.count,this.dummy.matrix)
  if(p.color!==undefined)this.mesh.setColorAt(this.count,this.color.setHex(p.color));this.count++
 }
 end(){this.mesh.count=this.count;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true}
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();this.mesh.dispose()}
}
/** Faceted octagonal rings: clipped corners and sloped panels, no external assets. */
function sculptedBlock(glass=false){
 const rings=glass?
  [{y:-.5,x:.50,z:.50,cut:.035},{y:.5,x:.415,z:.345,cut:.045}]:
  [{y:-.5,x:.42,z:.44,cut:.065},{y:-.30,x:.50,z:.50,cut:.07},{y:.30,x:.50,z:.50,cut:.045},{y:.5,x:.46,z:.46,cut:.045}]
 const vertices=rings.map(r=>[[-r.x+r.cut,r.y,-r.z],[r.x-r.cut,r.y,-r.z],[r.x,r.y,-r.z+r.cut],[r.x,r.y,r.z-r.cut],[r.x-r.cut,r.y,r.z],[-r.x+r.cut,r.y,r.z],[-r.x,r.y,r.z-r.cut],[-r.x,r.y,-r.z+r.cut]]),pos:number[]=[]
 const tri=(a:number[],b:number[],c:number[])=>pos.push(...a,...b,...c)
 for(let k=1;k<vertices.length;k++)for(let i=0;i<8;i++){const j=(i+1)%8,a=vertices[k-1],b=vertices[k];tri(a[i],b[i],b[j]);tri(a[i],b[j],a[j])}
 const lo=vertices[0],hi=vertices.at(-1)!
 for(let i=1;i<7;i++){tri(lo[0],lo[i],lo[i+1]);tri(hi[0],hi[i+1],hi[i])}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g
}
function mat(c:number,roughness=.8,metalness=0){return new T.MeshStandardMaterial({color:c,roughness,metalness})}
/** Original car silhouettes, restrained palette and low-poly articulated people. */
export class LivingActors{
 readonly group=new T.Group()
 private paint=new Batch(sculptedBlock(),mat(0xffffff,.47,.13),CAR_CAPACITY*7,'vehicle-bodywork')
 private glass=new Batch(sculptedBlock(true),mat(0x32474d,.32,.08),CAR_CAPACITY*5,'vehicle-glazing')
 private tires=new Batch(new T.CylinderGeometry(.5,.5,1,10),mat(0x242727,.94),CAR_CAPACITY*4,'vehicle-wheels')
 private hubs=new Batch(new T.CylinderGeometry(.5,.5,1,8),mat(0x9a9ca0,.7,.3),CAR_CAPACITY*4,'vehicle-hubs')
 private bumpers=new Batch(new T.BoxGeometry(1,1,1),mat(0x333d3d),CAR_CAPACITY*9,'vehicle-bumpers')
 private front=new Batch(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xf3ddaa,emissive:0xd2b56a,emissiveIntensity:.4,roughness:.38}),CAR_CAPACITY*2,'vehicle-headlights')
 private rear=new Batch(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xaa3e30,emissive:0x9c2518,emissiveIntensity:.25,roughness:.45}),CAR_CAPACITY*2,'vehicle-taillights')
 private parkedFront=new Batch(new T.BoxGeometry(1,1,1),mat(0xc2c5b7,.38),MAX_PARKED_CARS*2,'parked-headlights')
 private parkedRear=new Batch(new T.BoxGeometry(1,1,1),mat(0x913b34,.48),MAX_PARKED_CARS*2,'parked-taillights')
 private accessories=new Batch(new T.BoxGeometry(1,1,1),mat(0xffffff),PEOPLE_CAPACITY*3,'people-accessories')
 private plates=new Batch(new T.BoxGeometry(1,1,1),mat(0xcad0b9),CAR_CAPACITY*2,'vehicle-neutral-plates')
 private clothing=new Batch(new T.BoxGeometry(1,1,1),mat(0xffffff),PEOPLE_CAPACITY*7,'people-clothing')
 private face=new Batch(new T.IcosahedronGeometry(1,1),mat(0xffffff),PEOPLE_CAPACITY*3,'people-skin')
 private hair=new Batch(new T.BoxGeometry(1,1,1),mat(0xffffff),PEOPLE_CAPACITY,'people-hair')
 private shadow=new Batch(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0x232821,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide}),CAR_CAPACITY+PEOPLE_CAPACITY,'actor-contact-shadows')
 private batches:Batch[]
 private height:(x:number,z:number)=>number
 constructor(height:(x:number,z:number)=>number){this.height=height;this.group.name='Local living activity';this.batches=[this.paint,this.glass,this.tires,this.hubs,this.bumpers,this.front,this.rear,this.parkedFront,this.parkedRear,this.plates,this.clothing,this.face,this.hair,this.accessories,this.shadow];this.group.add(...this.batches.map(b=>b.mesh))}
 private car(p:Pose,c:number,form:VehicleForm,steer=0,parked=false){
  const y=this.height(p.x,p.z)+(parked?.10:.255),tilt=terrainAttitude(p,this.height),van=form==='van',pickup=form==='pickup',wagon=form==='wagon',roof=van?1.62:pickup?1.48:wagon?1.43:1.37
  const front=parked?this.parkedFront:this.front,rear=parked?this.parkedRear:this.rear
  for(const b of [this.paint,this.glass,this.tires,this.hubs,this.bumpers,front,rear,this.plates,this.shadow])b.pose(p,y,tilt.pitch,tilt.roll)
  // All four silhouettes share the original collision envelope; no vehicle brands or identification.
  this.paint.part({p:[0,.63,0],s:[1.76,.60,4.20],color:c})
  this.paint.part({p:[0,.96,-1.22],s:[1.69,.16,1.40],color:c})
  if(pickup){
   this.paint.part({p:[0,roof+.15,-.36],s:[1.31,.14,1.34],color:c})
   this.glass.part({p:[0,1.23,-.41],s:[1.60,.60,1.69]})
   this.paint.part({p:[0,.98,1.30],s:[1.35,.065,1.28],color:0x464e50})
   for(const side of [-1,1])this.paint.part({p:[side*.76,1.09,1.24],s:[.17,.31,1.49],color:c})
   this.paint.part({p:[0,1.08,1.98],s:[1.64,.30,.13],color:c})
  }else{
   this.paint.part({p:[0,roof+.15,van?.33:wagon?.38:.25],s:[1.31,.14,van?2.14:wagon?1.84:1.28],color:c})
   this.paint.part({p:[0,.94,1.42],s:[1.69,van?.22:.16,1.25],color:c})
   this.glass.part({p:[0,van?1.34:1.19,.20],s:[1.60,van?.76:wagon?.60:.53,van?2.72:wagon?2.54:2.17]})
  }
  for(const side of [-1,1]){
   
   for(const z of [-1.30,1.30]){
    const turn=z<0?steer:0
    this.tires.part({p:[side*.89,.32,z],s:[.64,.24,.64],ry:turn,rz:Math.PI/2})
    this.hubs.part({p:[side*1.02,.32,z],s:[.32,.025,.32],ry:turn,rz:Math.PI/2})
   }
   front.part({p:[side*.59,.73,-2.07],s:[.42,.18,.095]})
   rear.part({p:[side*.59,.73,2.07],s:[.4,.16,.095]})
  }
  this.bumpers.part({p:[0,.46,-2.085],s:[1.72,.16,.18]})
  this.bumpers.part({p:[0,.46,2.085],s:[1.72,.16,.18]})
  this.bumpers.part({p:[0,.71,-2.08],s:[.57,.19,.08]})
  for(const side of [-1,1]){
   this.bumpers.part({p:[side*.738,1.18,.20],s:[.075,.44,.075],rz:side*.16})
   this.bumpers.part({p:[side*.881,.70,.03],s:[.02,.032,1.84]})
   this.bumpers.part({p:[side*.83,1.10,-.70],s:[.24,.10,.18]})
  }
  this.plates.part({p:[0,.63,2.177],s:[.34,.15,.025]});this.plates.part({p:[0,.62,-2.177],s:[.34,.15,.025]})
  this.shadow.part({p:[0,.012,0],s:[1.13,2.22,1],rx:-Math.PI/2})
 }
 private person(a:Pedestrian){
  const p=a.pose,y=this.height(p.x,p.z)+('groundOffset' in a?a.groundOffset:.285),skin=SKIN[a.color%SKIN.length],top=CLOTHES[a.color%8],pants=[0x384752,0x52564d,0x50473f][a.id%3],swing=Math.sin(a.phase)*Math.min(.53,a.speed*.48)
  for(const b of [this.clothing,this.face,this.hair,this.accessories,this.shadow])b.pose(p,y)
  this.clothing.part({p:[0,1.11,0],s:[.36,.55,.23],color:top})
  for(const side of [-1,1]){
   const a=side*swing
   this.clothing.part({p:[side*.095,.38,Math.sin(a)*.31],s:[.15,.70,.16],rx:a,color:pants})
   this.clothing.part({p:[side*.235,1.09,-Math.sin(a)*.18],s:[.105,.46,.12],rx:-a,color:top})
   this.face.part({p:[side*.235,.86,-Math.sin(a)*.35],s:[.061,.082,.061],color:skin})
   this.clothing.part({p:[side*.095,.075,Math.sin(a)*.62-.05],s:[.16,.12,.245],rx:a*.35,color:0x3d3c37})
  }
  const role=a.role??'stroller'
  if(role==='commuter')this.accessories.part({p:[0,1.14,.167],s:[.27,.36,.13],color:0x48504e})
  else if(role==='worker'){
   this.accessories.part({p:[0,1.15,0],s:[.375,.41,.246],color:0xd6ae44})
   for(const v of [-.125,.125])this.accessories.part({p:[0,1.09,v],s:[.36,.05,.015],color:0xd5d2b8})
  }else if(role==='shopper')this.accessories.part({p:[.31,.66,-Math.sin(swing)*.19],s:[.18,.24,.15],color:0xa98965})
  else if(a.id%3===0)this.accessories.part({p:[0,1.77,-.07],s:[.24,.05,.26],color:top})
  this.face.part({p:[0,1.55,0],s:[.135,.19,.134],color:skin})
  this.hair.part({p:[0,1.70,.013],s:[.23,.085,.22],color:[0x42382e,0x413f39,0x84704e,0x302c29][a.id%4]})
  this.shadow.part({p:[0,.012,0],s:[.31,.22,1],rx:-Math.PI/2})
 }
 update(agents:VisualActor[],player:Driving|null,night:number,visible:boolean){
  this.front.mesh.material instanceof T.MeshStandardMaterial&&(this.front.mesh.material.emissiveIntensity=.35+night*1.6)
  this.rear.mesh.material instanceof T.MeshStandardMaterial&&(this.rear.mesh.material.emissiveIntensity=.25+night*.7)
  for(const b of this.batches)b.start()
  if(visible)for(const a of agents){if(a.kind==='car'||a.kind==='parked')this.car(a.pose,VEHICLES[a.color%8],a.vehicle??'sedan',0,a.kind==='parked');else this.person(a)}
  if(player)this.car(player,0xa87341,'sedan',player.steer)
  for(const b of this.batches)b.end()
 }
 dispose(){for(const b of this.batches)b.dispose();this.group.removeFromParent()}
}

