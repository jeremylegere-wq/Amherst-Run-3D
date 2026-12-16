import * as T from 'three'
import {ground,inPolygon,distSegment,SpatialIndex,RoadIndex,type Overview,type Point,type MapMark} from './world.ts'
import type {TilePayload,Lod} from './tiles.ts'
import type {Obstacle} from './collision.ts'
type Crosswalk={source:MapMark;point:Point;tangent:Point;width:number;road:string}
type Control={source:MapMark;point:Point;angle:number;road:string}
const railFree=(w:Overview,p:Point,r:number)=>!w.rails.some(l=>l.slice(1).some((b,i)=>distSegment(...p,l[i],b)<r+1.7))
/** Preserve every source point, but only interpret explicit marked crossings and safely placed devices. */
export function planRoadMarks(w:Overview,tile:TilePayload,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]){
 const crosswalks:Crosswalk[]=[],controls:Control[]=[]
 const clear=(p:Point,r:number)=>p[0]>w.bounds[0]+r&&p[0]<w.bounds[2]-r&&p[1]>w.bounds[1]+r&&p[1]<w.bounds[3]-r&&!index.blocked(...p,r)&&!w.water.some(q=>inPolygon(...p,q.points))&&railFree(w,p,r)
 for(const m of tile.marks??[]){
  if(m.kind==='rail_crossing'||m.kind==='crossing'&&m.style!=='marked')continue
  const q=roads.project(m.x,m.z,16);if(!q||q.distance>Math.max(5,q.road.width/2+3))continue
  const [ux,uz]=q.tangent,half=q.road.width/2,origin=q.point
  const at=(a:number,b:number):Point=>[origin[0]+ux*a-uz*b,origin[1]+uz*a+ux*b]
  if(m.kind==='crossing'){
   const width=Math.min(14,q.road.width-.75)
   if(width<2.5||![-1.2,0,1.2].every(a=>[-width/2,0,width/2].every(b=>{const p=at(a,b);return roads.clearance(...p)<-.04&&clear(p,.1)})))continue
   if(crosswalks.some(c=>Math.hypot(c.point[0]-origin[0],c.point[1]-origin[1])<2))continue
   crosswalks.push({source:m,point:origin,tangent:q.tangent,width,road:q.road.name??''})
   continue
  }
  const firstSide=(m.x-origin[0])*(-uz)+(m.z-origin[1])*ux>=0?1:-1
  const candidates:Point[]=[]
  for(const a of [0,-3,3,-6,6])for(const s of [firstSide,-firstSide])for(const offset of [2.0,2.6,3.3])candidates.push(at(a,s*(half+offset)))
  const p=candidates.sort((a,b)=>Math.hypot(a[0]-m.x,a[1]-m.z)-Math.hypot(b[0]-m.x,b[1]-m.z)).find(p=>Math.hypot(p[0]-m.x,p[1]-m.z)<15&&clear(p,.50)&&roads.clearance(...p)>1.8&&!w.parking.some(q=>inPolygon(...p,q.points))&&!(tile.trees??[]).some(t=>Math.hypot(t[0]-p[0],t[1]-p[1])<1.1)&&!props.some(t=>Math.hypot(t.x-p[0],t.z-p[1])<1.4)&&!controls.some(c=>Math.hypot(c.point[0]-p[0],c.point[1]-p[1])<1.4))
  if(p){const side=(p[0]-origin[0])*(-uz)+(p[1]-origin[1])*ux>=0?1:-1;controls.push({source:m,point:p,angle:Math.atan2(ux*side,uz*side),road:q.road.name??''})}
 }
 return {crosswalks,controls}
}
type Item={p:[number,number,number];s:[number,number,number];ry:number;c:number}
export function buildRoadMarks(w:Overview,tile:TilePayload,lod:Lod,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]){
 const group=new T.Group();group.name='mapped-road-markers'
 if(lod==='far'||!tile.marks?.length)return group
 const {crosswalks,controls}=planRoadMarks(w,tile,index,roads,props),g=(p:Point)=>ground(w.terrain,...p),paint:number[]=[],stops:Control[]=[],posts:Item[]=[],boxes:Item[]=[],lenses:Item[]=[]
 for(const c of crosswalks){
  const [ux,uz]=c.tangent,[x,z]=c.point,n=Math.max(3,Math.floor(c.width/.78)),step=c.width/n
  const at=(a:number,b:number)=>{const p:Point=[x+ux*a-uz*b,z+uz*a+ux*b];return [p[0],g(p)+.318,p[1]]}
  for(let i=0;i<n;i++){const s=-c.width/2+(i+.5)*step,d=step*.29;for(let k=0;k<4;k++){const a=-1.18+k*.59,b=a+.59;paint.push(...at(a,s-d),...at(a,s+d),...at(b,s+d),...at(a,s-d),...at(b,s+d),...at(b,s-d))}}
 }
 for(const c of controls){
  const [x,z]=c.point,y=g(c.point),signal=c.source.kind==='signal',h=signal?3.9:2.42
  posts.push({p:[x,y+h/2,z],s:[signal?.085:.046,h,signal?.085:.046],ry:0,c:0x848983})
  const at=(u:number,v:number,d:number):[number,number,number]=>[x+Math.cos(c.angle)*u+Math.sin(c.angle)*d,y+v,z-Math.sin(c.angle)*u+Math.cos(c.angle)*d]
  if(signal){boxes.push({p:at(0,3.55,.05),s:[.29,.86,.28],ry:c.angle,c:0x4f5450})
   for(const [n,col] of [0x9c4240,0xc2a35a,0x4f8a68].entries()){boxes.push({p:at(0,3.82-n*.27,.19),s:[.29,.065,.24],ry:c.angle,c:0x343a36});lenses.push({p:at(0,3.74-n*.27,.21),s:[.095,.095,.042],ry:c.angle,c:col})}
  }else stops.push(c)
 }
 if(paint.length){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(paint,3));geo.computeVertexNormals();const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xe1ddca,roughness:1,side:T.DoubleSide}));mesh.name='mapped-marked-crosswalks';mesh.receiveShadow=true;group.add(mesh)}
 const add=(name:string,geo:T.BufferGeometry,items:Item[])=>{if(!items.length){geo.dispose();return}const mat=new T.MeshStandardMaterial({roughness:.84}),mesh=new T.InstancedMesh(geo,mat,items.length),o=new T.Object3D();items.forEach((p,i)=>{o.position.set(...p.p);o.scale.set(...p.s);o.rotation.y=p.ry;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(p.c))});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name=name;mesh.castShadow=lod==='near';group.add(mesh)}
 add('mapped-control-posts',new T.CylinderGeometry(1,1,1,8),posts)
 add('signal-housings',new T.BoxGeometry(),boxes)
 add('signal-lenses',new T.SphereGeometry(1,10,6),lenses)
 if(stops.length){
  const canvas=typeof document==='undefined'?null:document.createElement('canvas'),ctx=canvas?.getContext('2d')
  const mat=new T.MeshStandardMaterial({color:ctx?0xffffff:0xa73d35,roughness:.9,side:T.DoubleSide})
  if(canvas&&ctx){canvas.width=256;canvas.height=256;ctx.fillStyle='#a73d35';ctx.fillRect(0,0,256,256);ctx.strokeStyle='#f0e6d5';ctx.lineWidth=8;ctx.beginPath();for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4,x=128+126*Math.cos(a),y=128+126*Math.sin(a);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.closePath();ctx.stroke();ctx.fillStyle='#f5f0df';ctx.font='bold 68px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('STOP',128,128);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;mat.map=tex;mat.userData.tileTexture=tex}
  const geo=new T.CircleGeometry(.36,8,Math.PI/8),mesh=new T.InstancedMesh(geo,mat,stops.length),o=new T.Object3D()
  stops.forEach((s,i)=>{o.position.set(s.point[0],g(s.point)+2.18,s.point[1]);o.rotation.y=s.angle;o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='mapped-stop-signs';group.add(mesh)
 }
 group.userData.obstacles=controls.map(c=>({x:c.point[0],z:c.point[1],r:.10}))
 return group
}
