import * as T from 'three'
import {type World,type Point,ground,center,SpatialIndex,seeded,distSegment} from './world.ts'
import type {makeMaterials} from './materials.ts'
type V=[number,number,number]
class Batch {
 p:number[]=[];uv:number[]=[];colors:number[]=[]
 tri(a:V,b:V,c:V,uv:Point[],col:T.Color){for(const [i,v] of [a,b,c].entries()){this.p.push(...v);this.uv.push(...uv[i]);this.colors.push(col.r,col.g,col.b)}}
 quad(a:V,b:V,c:V,d:V,uv:Point[],col:T.Color){this.tri(a,b,c,[uv[0],uv[1],uv[2]],col);this.tri(a,c,d,[uv[0],uv[2],uv[3]],col)}
 mesh(mat:T.Material){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.computeVertexNormals();g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.receiveShadow=true;m.castShadow=true;return m}
}
type Inst={p:V;s:V;ry?:number;color?:T.Color}
function instances(g:T.BufferGeometry,mat:T.Material,list:Inst[],shadow=true){const mesh=new T.InstancedMesh(g,mat,list.length),dummy=new T.Object3D();list.forEach((v,i)=>{dummy.position.set(...v.p);dummy.scale.set(...v.s);dummy.rotation.set(0,v.ry||0,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(v.color)mesh.setColorAt(i,v.color)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=shadow;mesh.receiveShadow=true;return mesh}
const white=new T.Color(0xffffff),flatUV=(p:V,scale=3):Point=>[p[0]/scale,p[2]/scale]
function triangulate(p:Point[]){return T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(...a)),[])}
function subdivide(a:Point,b:Point,max:number):Point[]{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/max));return Array.from({length:n+1},(_,i)=>[T.MathUtils.lerp(a[0],b[0],i/n),T.MathUtils.lerp(a[1],b[1],i/n)])}
export function buildWorld(w:World,scene:T.Scene,materials:ReturnType<typeof makeMaterials>){
 const g=(x:number,z:number)=>ground(w.terrain,x,z),r=seeded(1266),index=new SpatialIndex(w.buildings)
 const layer=new T.Group();scene.add(layer)
 const [x0,z0,x1,z1]=w.bounds
 const plane=new T.PlaneGeometry(x1-x0,z1-z0,Math.ceil((x1-x0)/5),Math.ceil((z1-z0)/5));plane.rotateX(-Math.PI/2)
 const pos=plane.attributes.position,uv=plane.attributes.uv
 for(let i=0;i<pos.count;i++){const x=pos.getX(i)+(x0+x1)/2,z=pos.getZ(i)+(z0+z1)/2;pos.setXYZ(i,x,g(x,z),z);uv.setXY(i,x/5,z/5)}
 plane.computeVertexNormals();const terrain=new T.Mesh(plane,materials.grass);terrain.receiveShadow=true;layer.add(terrain)
 const batches={asphalt:new Batch(),concrete:new Batch(),gravel:new Batch(),park:new Batch(),water:new Batch(),yellow:new Batch(),white:new Batch(),rail:new Batch(),sandstone:new Batch(),brick:new Batch(),siding:new Batch(),roof:new Batch()}
 function surface(batch:Batch,p:Point[],offset:number,scale=4){for(const v of triangulate(p)){const a=v.map(i=>[p[i][0],g(...p[i])+offset,p[i][1]] as V);batch.tri(a[0],a[1],a[2],a.map(p=>flatUV(p,scale)),white)}}
 for(const p of w.parks)surface(batches.park,p.points,.06)
 for(const p of w.parking)surface(batches.asphalt,p.points,.085)
 for(const p of w.water)surface(batches.water,p.points,.12)
 const lamps:Inst[]=[],lampHeads:Inst[]=[]
 // Segment strips are subdivided enough to follow the ground. Circle caps fill junction seams.
 function strip(batch:Batch,a:Point,b:Point,width:number,off:number,shift=0){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.03)return;const nx=-(b[1]-a[1])/d,nz=(b[0]-a[0])/d;const ps=subdivide(a,b,2.8);let last:V[]|null=null
 for(const p of ps){const row=[-width/2+shift,width/2+shift].map(q=>{const x=p[0]+nx*q,z=p[1]+nz*q;return [x,g(x,z)+off,z] as V});if(last){const v=[last[0],last[1],row[1],row[0]];batch.quad(v[0],v[1],v[2],v[3],v.map(p=>flatUV(p,3)),white)}last=row}}
 function disk(batch:Batch,p:Point,radius:number,off:number){const a:V=[p[0],g(...p)+off,p[1]];for(let i=0;i<12;i++){const verts=[i,i+1].map(n=>{const x=p[0]+Math.cos(n*Math.PI/6)*radius,z=p[1]+Math.sin(n*Math.PI/6)*radius;return [x,g(x,z)+off,z] as V});batch.tri(a,verts[0],verts[1],[a,...verts].map(p=>flatUV(p)),white)}}
 for(const road of w.roads){const width=road.width||6,as=road.surface==='gravel'?batches.gravel:batches.asphalt,isMain=road.type==='main'||width>=9
 for(let i=0;i<road.points.length-1;i++){const a=road.points[i],b=road.points[i+1],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.1)continue
 if(road.name&&road.type!=='lane'){strip(batches.concrete,a,b,1.5,.18,width/2+.75);strip(batches.concrete,a,b,1.5,.18,-width/2-.75)}
 strip(as,a,b,width,.25);disk(as,a,width/2,.25)
 if(isMain&&road.name){const u=(b[0]-a[0])/d,v=(b[1]-a[1])/d;for(let q=2;q<d-2;q+=8){const len=Math.min(d-q-1,3.8);strip(batches.yellow,[a[0]+u*q,a[1]+v*q],[a[0]+u*(q+len),a[1]+v*(q+len)],.11,.30)}
 for(let q=12;q<d-8;q+=35){const x=a[0]+u*q-v*(width/2+1.2),z=a[1]+v*q+u*(width/2+1.2),y=g(x,z);if(index.blocked(x,z,.2))continue;lamps.push({p:[x,y+2.75,z],s:[.075,5.5,.075]});lampHeads.push({p:[x,y+5.45,z],s:[.6,.15,.24],ry:Math.atan2(-v,u)})}}
 }disk(as,road.points.at(-1)!,width/2,.25)}
 for(const line of w.rails)for(let i=0;i<line.length-1;i++){strip(batches.gravel,line[i],line[i+1],3.4,.095);strip(batches.rail,line[i],line[i+1],.09,.19,.74);strip(batches.rail,line[i],line[i+1],.09,.19,-.74)}
 const frames:Inst[]=[],windows:Inst[]=[],doors:Inst[]=[],towers:Inst[]=[],towerRoofs:Inst[]=[],clockFaces:Inst[]=[]
 const houseColors=[0xe1d8c3,0xc2ccd0,0xd2c3a3,0x9c9e8f,0xe4e0d3,0xc2ac93],brickColors=[0xa66d53,0xa8705b,0xb98370,0xb69a84]
 for(const b of w.buildings){const p=b.points;if(p.length<3)continue;const mid=center(p),base=g(...mid),floor=b.height,top=base+floor
 const wallKind=b.material==='sandstone'?'sandstone':b.material==='brick'?'brick':'siding',wall=batches[wallKind],col=Array.isArray(b.color)?new T.Color().setRGB(b.color[0]/255,b.color[1]/255,b.color[2]/255,T.SRGBColorSpace):new T.Color((wallKind==='siding'?houseColors:brickColors)[Math.floor(r()*(wallKind==='siding'?houseColors.length:brickColors.length))])
 const roofColor=Array.isArray(b.roofColor)?new T.Color().setRGB(b.roofColor[0]/255,b.roofColor[1]/255,b.roofColor[2]/255,T.SRGBColorSpace):new T.Color([0x5e6062,0x494d50,0x71655a,0x59606b][Math.floor(r()*4)])
 const sign=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0)>0?1:-1
 const storeys=Math.min(5,Math.max(1,b.storeys||Math.round(floor/3.15)))
 for(let j=0;j<p.length;j++){const a=p[j],c=p[(j+1)%p.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue
 const edgeBottom=Math.min(g(...a),g(...c),base)-.5;const v:V[]=[[a[0],edgeBottom,a[1]],[c[0],edgeBottom,c[1]],[c[0],top,c[1]],[a[0],top,a[1]]];wall.quad(v[0],v[1],v[2],v[3],[[0,0],[len/2,0],[len/2,(top-edgeBottom)/2],[0,(top-edgeBottom)/2]],col)
 const nx=dz/len*sign,nz=-dx/len*sign,ry=Math.atan2(nx,nz)
 if(len>2.8){const n=Math.min(14,Math.max(1,Math.floor(len/3.2)));for(let k=0;k<n;k++){const f=(k+.5)/n;const x=a[0]+dx*f,z=a[1]+dz*f
 for(let s=0;s<storeys;s++){const h=base+(s+.54)*floor/storeys,wh=Math.min(1.5,floor/storeys*.57),ww=Math.min(1.25,len/n*.45)
 frames.push({p:[x+nx*.08,h,z+nz*.08],s:[ww+.18,wh+.19,.12],ry});windows.push({p:[x+nx*.15,h,z+nz*.15],s:[ww,wh,.05],ry})}
 if(j===0&&k===0&&floor>3){doors.push({p:[x+nx*.17,base+1.1,z+nz*.17],s:[1,2.15,.10],ry})}}}
 }
 // Preserve footprint triangulation, support measured quadrilateral gable and hip roof shapes.
 if(p.length===4&&b.roofHeight>.3&&b.roof!=='flat'){
 const corners=p.map(a=>[a[0],top,a[1]] as V);let c=corners
 const l0=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),l1=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])
 if((l0<l1)!==b.ridgeAcross)c=[corners[1],corners[2],corners[3],corners[0]]
 const midpoint=(a:V,b:V):V=>[(a[0]+b[0])/2,top+bRoof,(a[2]+b[2])/2];const bRoof=b.roofHeight
 let q=midpoint(c[0],c[3]),s=midpoint(c[1],c[2]);if(b.roof==='hip'){const oldQ=q; q=[T.MathUtils.lerp(q[0],s[0],.23),q[1],T.MathUtils.lerp(q[2],s[2],.23)];s=[T.MathUtils.lerp(s[0],oldQ[0],.23),s[1],T.MathUtils.lerp(s[2],oldQ[2],.23)]}
 const roof=batches.roof;for(const v of [[c[0],c[1],s,q],[c[2],c[3],q,s]] as V[][])roof.quad(v[0],v[1],v[2],v[3],v.map(v=>flatUV(v,2)),roofColor)
 for(const v of [[c[3],c[0],q],[c[1],c[2],s]] as V[][])(b.roof==='hip'?roof:wall).tri(v[0],v[1],v[2],v.map(v=>flatUV(v,2)),b.roof==='hip'?roofColor:col)
 }else for(const tri of triangulate(p)){const v=tri.map(i=>[p[i][0],top,p[i][1]] as V);batches.roof.tri(v[0],v[1],v[2],v.map(v=>flatUV(v,2)),roofColor)}
 if(b.tower||b.steeple==='twin'||b.steeple==='turret'){const count=b.steeple==='twin'?2:1;for(let n=0;n<count;n++){const x=mid[0]+(n-(count-1)/2)*5,z=mid[1],h=b.tower?8:6;towers.push({p:[x,top+h/2,z],s:[3.8,h,3.8],color:col});towerRoofs.push({p:[x,top+h+1.9,z],s:[2.8,3.8,2.8],color:roofColor});if(b.tower){clockFaces.push({p:[x,top+h-1.25,z+1.94],s:[1.2,1.2,.06],color:new T.Color(0xe5d9b4)})}}}
 }
 for(const [kind,b] of Object.entries(batches)){if(!b.p.length)continue;const mesh=b.mesh(materials[kind as keyof typeof materials]);mesh.castShadow=['sandstone','brick','siding','roof'].includes(kind);layer.add(mesh)}
 const box=new T.BoxGeometry(1,1,1),column=new T.CylinderGeometry(1,1,1,7)
 layer.add(instances(box,materials.frame,frames),instances(box,materials.glass,windows,false),instances(box,materials.door,doors),instances(column,materials.metal,lamps),instances(box,materials.metal,lampHeads),instances(box,new T.MeshStandardMaterial({roughness:.9}),towers),instances(new T.ConeGeometry(1,1,5),new T.MeshStandardMaterial({roughness:.9}),towerRoofs),instances(box,new T.MeshStandardMaterial({roughness:.7}),clockFaces))
 const trunks:Inst[]=[],leaves:Inst[]=[]
 for(const [x,z,h] of w.trees){if(index.blocked(x,z,1.1)||w.roads.some(rd=>rd.points.slice(1).some((p,i)=>distSegment(x,z,rd.points[i],p)<(rd.width||6)/2+.25)))continue;const y=g(x,z),wth=h*(.31+r()*.13)
 trunks.push({p:[x,y+h*.31,z],s:[Math.max(.065,h*.027),h*.62,Math.max(.065,h*.027)]})
 for(let i=0;i<3;i++){const c=new T.Color().setHSL(.22+r()*.07,.32+r()*.26,.24+r()*.16);leaves.push({p:[x+(r()-.5)*wth*.62,y+h*(.63+i*.09),z+(r()-.5)*wth*.62],s:[wth*.86,h*.43,wth*.88],ry:r()*Math.PI,color:c})}}
 layer.add(instances(column,new T.MeshStandardMaterial({color:0x5f4c3a,roughness:1}),trunks),instances(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.94,flatShading:false}),leaves))
 return {index,trees:trunks.length,layer}
}
