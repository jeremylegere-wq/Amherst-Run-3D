import {yardPlacementIndex} from './residential-blocks.ts'
import * as T from 'three'
import {ground,distSegment,inPolygon,featureSeed,seeded,type Point,type Overview,SpatialIndex,RoadIndex} from './world.ts'
import {woodlandAt} from './landscape.ts'
import {regionalStudiesFor} from './regional-studies.ts'
import type {TilePayload,Lod} from './tiles.ts'
type P3=[number,number,number]
type Prop={x:number;z:number;y:number;angle:number}
type Sign=Prop&{name:string}
type Stroke={a:Point;b:Point}
export type StreetPlan={poles:Prop[];spans:[Prop,Prop][];signs:Sign[];sleepers:Prop[];parking:Stroke[];grass:Prop[]}
/** All props are illustrative. Their anchors respect the data's street, water and building geometry. */
export function planStreetscape(w:Overview,tile:TilePayload,index:SpatialIndex,roads:RoadIndex):StreetPlan{
 const out:StreetPlan={poles:[],spans:[],signs:[],sleepers:[],parking:[],grass:[]},b=tile.cellBounds
 if(!b)return out
 const yards=yardPlacementIndex(w),waters=tile.water??[],g=(x:number,z:number)=>ground(w.terrain,x,z)
 const fits=(x:number,z:number,pad=.38)=>x>=w.bounds[0]+pad&&x<=w.bounds[2]-pad&&z>=w.bounds[1]+pad&&z<=w.bounds[3]-pad&&!index.blocked(x,z,pad)&&!yards.blocked(x,z,pad)&&!waters.some(p=>inPolygon(x,z,p.points))
 // Keep very near, illustrative furniture out of the regional camera sightlines.
 const viewClear=(x:number,z:number)=>regionalStudiesFor(w).every(s=>{const dx=s.focus[0]-s.point[0],dz=s.focus[1]-s.point[1],n=Math.hypot(dx,dz)||1,far:Point=[s.point[0]+dx/n*Math.min(n,10),s.point[1]+dz/n*Math.min(n,10)];return Math.hypot(x-s.point[0],z-s.point[1])>2.3&&distSegment(x,z,s.point,far)>.85})
 const close=(list:Prop[],x:number,z:number,d:number)=>list.some(p=>Math.hypot(p.x-x,p.z-z)<d)
 const names=new Set<string>()
 const at=(a:Point,ux:number,uz:number,q:number,offset:number):Prop=>{const x=a[0]+ux*q-uz*offset,z=a[1]+uz*q+ux*offset;return {x,z,y:g(x,z),angle:Math.atan2(ux,uz)}}
 for(const road of tile.roads??[]){
  if(!road.name||road.type==='lane'||road.surface==='gravel')continue
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],c=road.points[i],len=Math.hypot(c[0]-a[0],c[1]-a[1]);if(len<8)continue
   const ux=(c[0]-a[0])/len,uz=(c[1]-a[1])/len,offset=(road.width||6)/2+2.8
   const signOffset=offset-1.0,side=featureSeed(...a,17)%2===0?1:-1
   if(!names.has(road.name)&&out.signs.length<28){
    for(const q of [Math.min(10,len*.28),len*.65]){const p=at(a,ux,uz,q,side*signOffset)
     if(fits(p.x,p.z)&&viewClear(p.x,p.z)&&roads.clearance(p.x,p.z)>.80&&!close(out.signs,p.x,p.z,9)){out.signs.push({...p,name:road.name});names.add(road.name);break}
    }
   }
   // Only two connected supports on one continuous section are used to draw a wire.
   if(road.type==='side'&&out.poles.length<75&&len>17){
    let last:Prop|undefined
    for(let q=8;q<len-5&&out.poles.length<75;q+=29){
     const p=at(a,ux,uz,q,side*offset)
     if(!fits(p.x,p.z,.55)||!viewClear(p.x,p.z)||roads.clearance(p.x,p.z)<1.5||close(out.poles,p.x,p.z,14)||close(out.signs,p.x,p.z,2)){last=undefined;continue}
     out.poles.push(p)
     if(last&&Math.hypot(last.x-p.x,last.z-p.z)<34)out.spans.push([last,p])
     last=p
    }
   }
   // Grass verge accents avoid both pavement and buildings.
   for(let q=3;q<len-3&&out.grass.length<230;q+=6.5){
    const p=at(a,ux,uz,q,side*(offset+.45))
    if(fits(p.x,p.z,.35)&&roads.clearance(p.x,p.z)>2.65&&!close(out.grass,p.x,p.z,2.6))out.grass.push(p)
   }
  }
 }
 // Additional terrain accents on unbuilt grass, jittered from a globally aligned grid.
 for(let x=Math.ceil(b[0]/16)*16;x<b[2]&&out.grass.length<310;x+=16)for(let z=Math.ceil(b[1]/16)*16;z<b[3]&&out.grass.length<310;z+=16){
  const r=seeded(featureSeed(x,z,1929)),px=x+(r()-.5)*10,pz=z+(r()-.5)*10
  if(px<b[0]||px>=b[2]||pz<b[1]||pz>=b[3]||woodlandAt(w.terrain,px,pz)||r()>.53||!fits(px,pz)||roads.clearance(px,pz)<2.8||(tile.parking??[]).some(p=>inPolygon(px,pz,p.points)))continue
  out.grass.push({x:px,z:pz,y:g(px,pz),angle:r()*Math.PI*2})
 }
 // Legacy snapshots only: regional ties belong exclusively to the M20 global chainage plan.
 if(w.version!==2)for(const line of tile.rails??[])for(let i=1;i<line.length;i++){
  const a=line[i-1],c=line[i],len=Math.hypot(c[0]-a[0],c[1]-a[1]);if(len<.3)continue
  const ux=(c[0]-a[0])/len,uz=(c[1]-a[1])/len
  for(let q=.5;q<len-.15&&out.sleepers.length<900;q+=.9){const p=at(a,ux,uz,q,0);if(roads.clearance(p.x,p.z)>.65)out.sleepers.push(p)}
 }
 // Approximate stall stripes, aligned to the parking polygon's longest edge and inset from boundaries.
 for(const lot of tile.parking??[]){
  const pts=lot.points;if(pts.length<3)continue
  let len=0,ux=1,uz=0
  for(let i=0;i<pts.length;i++){const a=pts[i],c=pts[(i+1)%pts.length],d=Math.hypot(c[0]-a[0],c[1]-a[1]);if(d>len){len=d;ux=(c[0]-a[0])/d;uz=(c[1]-a[1])/d}}
  if(len<8)continue
  const vx=-uz,vz=ux,along=pts.map(([x,z])=>x*ux+z*uz),across=pts.map(([x,z])=>x*vx+z*vz),pt=(u:number,v:number):Point=>[u*ux+v*vx,u*uz+v*vz]
  const inside=(p:Point)=>fits(...p)&&inPolygon(...p,pts)&&roads.clearance(...p)>.3&&pts.every((a,i)=>distSegment(...p,a,pts[(i+1)%pts.length])>.5)
  for(let v=Math.min(...across)+1.0;v+5<Math.max(...across)-.8&&out.parking.length<220;v+=13)for(let u=Math.min(...along)+1;u<Math.max(...along)-1&&out.parking.length<220;u+=2.8){
   const a=pt(u,v),c=pt(u,v+4.9);if([a,c,pt(u,v+2.45)].every(inside))out.parking.push({a,b:c})
  }
 }
 return out
}
type Item={p:P3;s:P3;ry:number;c?:number}
function instances(name:string,g:T.BufferGeometry,material:T.Material,items:Item[],shadow:boolean){
 const mesh=new T.InstancedMesh(g,material,items.length),dummy=new T.Object3D()
 items.forEach((p,i)=>{dummy.position.set(...p.p);dummy.scale.set(...p.s);dummy.rotation.y=p.ry;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(p.c!==undefined)mesh.setColorAt(i,new T.Color(p.c))})
 mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.name=name;return mesh
}
/** One atlas and one mesh per near cell are enough for all real road-name labels. */
function signFaces(signs:Sign[]){
 const geo=new T.BufferGeometry(),pos:number[]=[],uv:number[]=[],cols=4,rows=Math.max(1,Math.ceil(signs.length/cols)),canvas=typeof document==='undefined'?null:document.createElement('canvas')
 if(canvas){canvas.width=cols*256;canvas.height=rows*64}
 const ctx=canvas?.getContext('2d')
 const material=new T.MeshStandardMaterial({color:ctx?0xffffff:0x477361,roughness:.8,side:T.DoubleSide})
 signs.forEach((s,i)=>{
  const c=i%cols,r=Math.floor(i/cols),width=Math.min(2.5,Math.max(1.25,s.name.length*.105)),h=.32
  if(ctx){ctx.fillStyle='#365f51';ctx.fillRect(c*256,r*64,256,64);ctx.strokeStyle='#e1e4ca';ctx.lineWidth=2;ctx.strokeRect(c*256+4,r*64+4,248,56);ctx.fillStyle='#f0eee1';ctx.font='bold 29px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s.name,c*256+128,r*64+32,236)}
  const put=(side:number)=>{const sin=Math.sin(s.angle),cos=Math.cos(s.angle),at=(u:number,v:number)=>[s.x+sin*u+cos*side*.10,s.y+2.42+v,s.z+cos*u-sin*side*.10]
   // Separate outward faces ensure legible text on either side.
   const a=at(-width/2*side,-h/2),b=at(width/2*side,-h/2),d=at(-width/2*side,h/2),e=at(width/2*side,h/2),x0=c/cols,x1=(c+1)/cols,y0=1-(r+1)/rows,y1=1-r/rows
   for(const [p,u,v] of [[a,x0,y0],[b,x1,y0],[e,x1,y1],[a,x0,y0],[e,x1,y1],[d,x0,y1]] as [number[],number,number][]){pos.push(...p);uv.push(u,v)}
  };put(1);put(-1)
 })
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 if(canvas&&ctx){const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;material.map=tex;material.userData.tileTexture=tex}
 const mesh=new T.Mesh(geo,material);mesh.name='street-name-signs';return mesh
}
export function buildStreetscape(w:Overview,tile:TilePayload,lod:Lod,index:SpatialIndex,roads:RoadIndex){
 const group=new T.Group();group.name='streetscape'
 if(lod==='far')return group
 const plan=planStreetscape(w,tile,index,roads),near=lod==='near',boxes:Item[]=[],poles:Item[]=[],ties:Item[]=[],grass:Item[]=[],posts:Item[]=[],lines:number[]=[],colors:number[]=[]
 group.userData.obstacles=[...plan.poles.map(p=>({x:p.x,z:p.z,r:.13})),...(near?plan.signs.map(p=>({x:p.x,z:p.z,r:.045})):[])]
 const wood=new T.MeshStandardMaterial({roughness:.94}),metal=new T.MeshStandardMaterial({color:0x767c73,roughness:.68}),green=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide}),paint=new T.MeshStandardMaterial({color:0xc7c7ae,roughness:1,side:T.DoubleSide})
 for(const p of plan.poles){poles.push({p:[p.x,p.y+3.95,p.z],s:[.13,7.9,.13],ry:p.angle,c:0x77624e});if(near){boxes.push({p:[p.x,p.y+7.45,p.z],s:[1.9,.14,.14],ry:p.angle,c:0x76634b});for(const k of [-.76,.76])boxes.push({p:[p.x+Math.cos(p.angle)*k,p.y+7.6,p.z-Math.sin(p.angle)*k],s:[.10,.24,.1],ry:p.angle,c:0x9ea6a1})}}
 if(near){
  for(const [a,b] of plan.spans)for(let side of [-.76,.76])for(let i=0;i<12;i++){const point=(f:number):P3=>[T.MathUtils.lerp(a.x,b.x,f)+Math.cos(a.angle)*side,T.MathUtils.lerp(a.y,b.y,f)+7.70-.78*4*f*(1-f),T.MathUtils.lerp(a.z,b.z,f)-Math.sin(a.angle)*side];lines.push(...point(i/12),...point((i+1)/12))}
  for(const p of plan.signs)posts.push({p:[p.x,p.y+1.23,p.z],s:[.045,2.46,.045],ry:0})
  for(const p of plan.sleepers)ties.push({p:[p.x,p.y+.12,p.z],s:[2.58,.105,.22],ry:p.angle,c:0x60564b})
  for(const p of plan.grass){const r=seeded(featureSeed(p.x,p.z,367)),h=.2+r()*.42;grass.push({p:[p.x,p.y+.02,p.z],s:[.65+r()*.8,h,.65+r()*.8],ry:r()*6.28,c:p.y<12?0xb0a96a:0x869751})}
 }
 function add(name:string,g:T.BufferGeometry,m:T.Material,items:Item[],shadow=near){if(items.length)group.add(instances(name,g,m,items,shadow));else g.dispose()}
 add('utility-poles',new T.CylinderGeometry(.7,1,1,7),wood,poles);add('pole-crossbars',new T.BoxGeometry(1,1,1),wood,boxes);add('railway-sleepers',new T.BoxGeometry(1,1,1),wood,ties,false);add('sign-posts',new T.CylinderGeometry(1,1,1,6),metal,posts)
 if(plan.signs.length&&near)group.add(signFaces(plan.signs))
 if(lines.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lines,3));const wire=new T.LineSegments(g,new T.LineBasicMaterial({color:0x3f4038}));wire.name='utility-wires';group.add(wire)}
 if(near){
  const blades=new T.BufferGeometry(),p:number[]=[]
  for(let i=0;i<7;i++){const angle=i*2.399,x=Math.cos(angle)*.17,z=Math.sin(angle)*.17,h=.56+(i%3)*.19;const dx=Math.cos(angle+Math.PI/2)*.043,dz=Math.sin(angle+Math.PI/2)*.043;p.push(x-dx,0,z-dz,x+dx,0,z+dz,x*2.2,h,z*2.2)}
  blades.setAttribute('position',new T.Float32BufferAttribute(p,3));blades.computeVertexNormals();add('verge-grass',blades,green,grass,false)
 }
 const p:number[]=[]
 for(const {a,b} of plan.parking){const len=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/len*.047,nz=(b[0]-a[0])/len*.047,at=(f:number,s:number):P3=>{const x=T.MathUtils.lerp(a[0],b[0],f)+nx*s,z=T.MathUtils.lerp(a[1],b[1],f)+nz*s;return [x,ground(w.terrain,x,z)+.135,z]}
  for(let i=0;i<4;i++){const a=at(i/4,-1),b=at(i/4,1),c=at((i+1)/4,1),d=at((i+1)/4,-1);p.push(...a,...b,...c,...a,...c,...d)}
 }
 if(p.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();const mesh=new T.Mesh(g,paint);mesh.name='parking-stall-markings';group.add(mesh)}
 // No unused materials after a sector is generated.
 for(const m of [wood,metal,green,paint])if(!group.children.some(o=>o instanceof T.Mesh&&o.material===m))m.dispose()
 return group
}

