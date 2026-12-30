import {plotFor} from './residential-blocks.ts'
import {signatureFor} from './signature-residences.ts'
import {houseDesign,houseOpenings} from './house-design.ts'
import {townscapePlan,townscapeOpenings} from './townscape.ts'
import {regionalStudiesFor} from './regional-studies.ts'
import * as T from 'three'
import {facingEdge,facadeOpenings} from './architecture.ts'
import {districtAt,districtDefinition} from './districts.ts'
import {center,distSegment,featureSeed,ground,seeded,SpatialIndex,RoadIndex,type Overview,type Point} from './world.ts'
import {overlaps,type Obstacle} from './collision.ts'
import type {TilePayload,Lod} from './tiles.ts'
type Kind='bed'|'fence'|'planter'|'pallet'|'meadow'|'rail'|'board'|'regional-board'
export type Frontage={kind:Kind;x:number;z:number;angle:number;halfX:number;halfZ:number;seed:number;label?:string}
export function planFrontages(w:Overview,tile:TilePayload,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]){
 const out:Frontage[]=[],b=tile.cellBounds;if(!b||!w.districtField)return out
 const surfaces=new SpatialIndex([...tile.water??[],...tile.parking??[],...tile.parks??[]]),regional=regionalStudiesFor(w).filter(p=>p.point[0]>=b[0]&&p.point[0]<b[2]&&p.point[1]>=b[1]&&p.point[1]<b[3])
 const put=(kind:Kind,x:number,z:number,angle:number,halfX:number,halfZ:number,seed:number,label?:string)=>{
  const c=Math.cos(angle),s=Math.sin(angle),r=Math.hypot(halfX,halfZ),y=ground(w.terrain,x,z)
  if(x-r<b[0]+.4||x+r>b[2]-.4||z-r<b[1]+.4||z+r>b[3]-.4)return false
  if(tile.trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<r+.5)||props.some(p=>overlaps(p,x,z,r+.22))||out.some(p=>overlaps(p,x,z,r+.25)))return false
  if([...(w.districtStops??[]),...regional].some(p=>Math.hypot(p.point[0]-x,p.point[1]-z)<r+1.2))return false
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=x+c*i*halfX+s*j*halfZ,q=z-s*i*halfX+c*j*halfZ
   if(index.blocked(a,q,.32)||surfaces.blocked(a,q,.35)||roads.clearance(a,q,24)<2.15||Math.abs(ground(w.terrain,a,q)-y)>.37||(tile.rails??[]).some(l=>l.slice(1).some((p,k)=>distSegment(a,q,l[k],p)<2.6)))return false
  }
  out.push({kind,x,z,angle,halfX,halfZ,seed,label});return true
 }
 // Reserve trail markers first; avoid blocking the road, footprint or the visitor's viewpoint.
 for(const p of w.districtStops??[]){const [x,z]=p.board,angle=Math.atan2(p.point[0]-x,p.point[1]-z)
  put('board',x,z,angle,.77,.17,featureSeed(x,z,49),districtDefinition(p.kind).label)}
 // An original interpretive board, placed only where the normal clearance checks succeed.
 for(const p of regional){const dx=p.focus[0]-p.point[0],dz=p.focus[1]-p.point[1],len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len
  let placed=false
  for(const d of [5.5,7,4,9]){for(const off of [2.2,-2.2,3.5,-3.5,0]){const x=p.point[0]+ux*d-uz*off,z=p.point[1]+uz*d+ux*off,angle=Math.atan2(p.point[0]-x,p.point[1]-z)
   if(put('regional-board',x,z,angle,.77,.17,featureSeed(x,z,759),p.name)){placed=true;break}}
   if(placed)break
  }
  // On bends/bridge approaches look farther along the safe shoulder, never in the road.
  if(!placed){const nx=p.point[0]-p.anchor[0],nz=p.point[1]-p.anchor[1],l=Math.hypot(nx,nz)||1
   for(const d of [3.5,5,7]){for(const a of [4,-4,7,-7,10,-10]){const x=p.point[0]+nx/l*d-nz/l*a,z=p.point[1]+nz/l*d+nx/l*a,angle=Math.atan2(p.point[0]-x,p.point[1]-z)
    if(put('regional-board',x,z,angle,.77,.17,featureSeed(x,z,759),p.name)){placed=true;break}}
    if(placed)break
   }
  }
 }
 for(const building of tile.buildings){
  if(out.length>=65)break
  const plan=townscapePlan(building,districtAt(w.districtField,...center(building.points))),arch=plan.architecture;if(building.landmark||plotFor(w,building)||signatureFor(building)||!['house','industrial','commercial'].includes(arch.kind))continue
  const p=building.points,edge=facingEdge(building,roads);if(edge<0)continue
  const a=p[edge],q=p[(edge+1)%p.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);if(len<5)continue
  const sign=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0)>0?1:-1,ux=dx/len,uz=dz/len,nx=uz*sign,nz=-ux*sign,angle=Math.atan2(-uz,ux),seed=featureSeed(...center(p),761),r=seeded(seed)
  if(r()<.24)continue
  const house=houseDesign(building,arch,plan.wallHeight,districtAt(w.districtField,...center(p))),doors=townscapeOpenings(arch,len,plan.wallHeight,true,house?houseOpenings(house,arch,len,plan.wallHeight,true,edge):facadeOpenings(arch,len,plan.wallHeight,true,edge)).filter(o=>o.kind==='door'||o.kind==='garage')
  const kind:Kind=arch.kind==='house'?(r()<.38?'fence':'bed'):arch.kind==='commercial'?'planter':'pallet',halfX=kind==='fence'?1.35:kind==='bed'?.95:kind==='pallet'?.9:.55,halfZ=kind==='fence'?.12:kind==='bed'?.48:kind==='pallet'?.7:.45
  for(const u of [len*.79,len*.19,len*.62]){
   if(u-halfX<.3||u+halfX>len-.3||doors.some(o=>Math.abs(o.u-u)<o.w/2+halfX+1.75))continue
   const offset=kind==='fence'?3.8:kind==='bed'?2.55:kind==='pallet'?3.8:2.0,x=a[0]+ux*u+nx*offset,z=a[1]+uz*u+nz*offset
   if(roads.clearance(x,z,28)>20)continue
   if(put(kind,x,z,angle,halfX,halfZ,seed))break
  }
 }
 let rural=0
 if(tile.roads?.length)for(let i=Math.ceil(b[0]/15)*15;i<b[2]&&rural<24;i+=15)for(let j=Math.ceil(b[1]/15)*15;j<b[3]&&rural<24;j+=15){
  const seed=featureSeed(i,j,885),r=seeded(seed),x=i+(r()-.5)*7,z=j+(r()-.5)*7,kind=districtAt(w.districtField,x,z)
  if((kind!=='country'&&kind!=='woodland')||r()<.40)continue
  const c=roads.clearance(x,z,18);if(c<3.5||c>11)continue
  // Rural survey tracks are often gravel lanes; unlike paved-street furniture, allow those named segments.
  let best=20,tangent:Point|null=null
  for(const road of tile.roads??[]){if(!road.name||road.bridge)continue;for(let k=1;k<road.points.length;k++){const p=road.points[k-1],q=road.points[k],d=distSegment(x,z,p,q);if(d<best){best=d;tangent=[q[0]-p[0],q[1]-p[1]]}}}
  if(!tangent)continue
  const rail=kind==='country'&&r()<.18,form=rail?'rail':'meadow',angle=Math.atan2(-tangent[1],tangent[0])
  if(put(form,x,z,angle,rail?1.35:.9,rail?.12:.65,seed))rural++
 }
 return out
}
export function buildFrontages(w:Overview,tile:TilePayload,lod:Lod,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]){
 const group=new T.Group();group.name='district-frontages';const obstacles:Obstacle[]=[];group.userData.obstacles=obstacles;if(lod==='far')return group
 type Item={p:[number,number,number];s:[number,number,number];ry:number;c:number}
 const boxes:Item[]=[],leaves:Item[]=[],flowers:Item[]=[],near=lod==='near'
 for(const f of planFrontages(w,tile,index,roads,props)){
  const {x,z,angle,halfX:a,halfZ:b,kind}=f,y=ground(w.terrain,x,z),c=Math.cos(angle),s=Math.sin(angle),r=seeded(f.seed)
  const at=(u:number,v:number)=>[x+c*u+s*v,z-s*u+c*v] as Point
  const item=(list:Item[],u:number,h:number,v:number,size:[number,number,number],color:number,follow=false)=>{const p=at(u,v);list.push({p:[p[0],(follow?ground(w.terrain,...p):y)+h,p[1]],s:size,ry:angle,c:color})}
  const box=(u:number,h:number,v:number,size:[number,number,number],color:number,follow=false)=>item(boxes,u,h,v,size,color,follow)
  if(kind==='fence'||kind==='rail'){
   const color=kind==='fence'?0xe2d7bc:0x98866d
   for(const u of [-a+.06,0,a-.06])box(u,.39,0,[.12,.78,.16],color,true)
   for(const h of [.29,.58])box(0,h,0,[a*2,.11,.09],color)
   if(kind==='fence'&&near)for(let u=-a+.27;u<a-.17;u+=.26)box(u,.40,0,[.092,.73,.065],color,true)
  }else if(kind==='bed'||kind==='planter'){
   box(0,kind==='bed'?.11:.22,0,[a*2,kind==='bed'?.22:.44,b*2],kind==='bed'?0x8f7150:0x947b5b)
   box(0,kind==='bed'?.22:.44,0,[a*1.87,.05,b*1.84],0x584a38)
   for(let i=0;i<(near?9:4);i++){const u=(r()-.5)*a*1.63,v=(r()-.5)*b*1.53,h=.19+r()*.20,base=kind==='bed'?.24:.46
    item(leaves,u,base+h*.38,v,[.19,h,.18],r()<.5?0x6f8b57:0x819b60)
    if(near)item(flowers,u,base+h*.95,v,[.075,.055,.075],[0xe1b575,0xd8a1ad,0xf3df9b,0xbc8c91][Math.floor(r()*4)])
   }
  }else if(kind==='pallet'){
   for(let i=-1;i<=1;i++){box(i*.55,.06,0,[.14,.12,1.18],0x85725a);box(0,.16,i*.37,[1.68,.11,.21],0xb29b73)}
   for(const [u,v] of [[-.37,-.19],[.38,.28]]){box(u,.49,v,[.61,.55,.58],0xa8906b);if(near)box(u,.49,v+.30,[.64,.12,.055],0x79634a)}
  }else if(kind==='meadow'){
   for(let i=0;i<(near?9:4);i++){const u=(r()-.5)*a*1.8,v=(r()-.5)*b*1.8,h=.13+r()*.32;item(leaves,u,h*.45,v,[.075,h,.08],r()<.5?0xb0ad72:0x8d9d60,true);if(near&&i%3===0)item(flowers,u,h*.93,v,[.045,.04,.045],0xd9c68c,true)}
  }else if(kind==='board'||kind==='regional-board'){
   for(const u of [-.59,.59])box(u,.71,0,[.10,1.42,.12],0x655239,true)
   box(0,1.22,0,[1.54,.79,.15],0x694f39)
   if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=192;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#e7d9b8';ctx.fillRect(0,0,384,192);ctx.fillStyle='#314b3a';ctx.fillRect(9,9,366,174);ctx.fillStyle='#e9ca92';ctx.font='bold 21px sans-serif';ctx.fillText(kind==='regional-board'?'AMHERST / REGIONAL STUDY':'AMHERST / FIELD NOTE',24,42);ctx.fillStyle='#fff3d4';ctx.font='bold 25px Georgia';const words=f.label!.split(' '),split=kind==='regional-board'?Math.ceil(words.length/2):words.length-1;ctx.fillText(words.slice(0,split).join(' '),24,92,336);ctx.fillText(words.slice(split).join(' '),24,126,336);ctx.font='17px sans-serif';ctx.fillText(kind==='regional-board'?'INTERPRETIVE VIEWPOINT':'INFERRED CHARACTER',24,160)
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(1.43,.69),new T.MeshStandardMaterial({map:tex,roughness:.95}));const p=at(0,.081);mesh.material.userData.tileTexture=tex;mesh.position.set(p[0],y+1.22,p[1]);mesh.rotation.y=angle;mesh.name=kind==='regional-board'?'regional-field-note':'district-field-note';group.add(mesh)
   }
  }
  if(kind!=='meadow')obstacles.push({x,z,halfX:a,halfZ:b,angle})
 }
 const add=(name:string,g:T.BufferGeometry,list:Item[],shadow:boolean)=>{if(!list.length){g.dispose();return}const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({roughness:.98,flatShading:true}),list.length),o=new T.Object3D();for(const [i,p] of list.entries()){o.position.set(...p.p);o.scale.set(...p.s);o.rotation.y=p.ry;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(p.c))}mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=shadow&&near;mesh.receiveShadow=true;mesh.name=name;group.add(mesh)}
 add('district-frontage-structure',new T.BoxGeometry(1,1,1),boxes,true);add('district-frontage-planting',new T.IcosahedronGeometry(1,0),leaves,false);add('district-frontage-flowers',new T.IcosahedronGeometry(1,0),flowers,false)
 return group
}

