import * as T from 'three'
import {type Building,type Point,center} from './world.ts'
export type V=[number,number,number]
type Profile={kind:'court'|'post'|'church'|'civic'|'station';stone:number;trim:number;storeys:number}
const profiles:Record<string,Profile>={
 'Court House':{kind:'court',stone:0xb57962,trim:0xc69879,storeys:2},
 'Old Post Office':{kind:'post',stone:0xa96f60,trim:0xb9ada0,storeys:2},
 'First Baptist Church':{kind:'church',stone:0xa36c59,trim:0xc4997c,storeys:1},
 'Dominion Building':{kind:'civic',stone:0xbcb8aa,trim:0xd0c9b9,storeys:2},
 'Station':{kind:'station',stone:0xa8705b,trim:0xc29b7d,storeys:1},
 "Trinity-St. Stephen's United Church":{kind:'church',stone:0xa66a57,trim:0xcab8a0,storeys:1}
}
export const heritageNames=Object.keys(profiles)
export const profileFor=(b:Building)=>profiles[b.name||'']
type Stamp={p:V;s:V;ry?:number;color?:T.Color}
/** Architectural relief is batched once, with local face coordinates in metres. */
export class Heritage {
 private positions:number[]=[];private colors:number[]=[]
 private solids:Stamp[]=[];private cylinders:Stamp[]=[];private cones:Stamp[]=[]
 private c=(v:number)=>new T.Color(v)
 private tri(a:V,b:V,c:V,col:number){const color=this.c(col);for(const v of [a,b,c]){this.positions.push(...v);this.colors.push(color.r,color.g,color.b)}}
 private quad(a:V,b:V,c:V,d:V,col:number){this.tri(a,b,c,col);this.tri(a,c,d,col)}
 private box(p:V,s:V,col:number,ry=0){this.solids.push({p,s,ry,color:this.c(col)})}
 private cyl(p:V,s:V,col:number,ry=0){this.cylinders.push({p,s,ry,color:this.c(col)})}
 private cone(p:V,s:V,col:number,ry=0){this.cones.push({p,s,ry,color:this.c(col)})}
 facade(b:Building,a:Point,end:Point,base:number,top:number,nx:number,nz:number,front:boolean){
  const p=profileFor(b);if(!p)return
  const dx=end[0]-a[0],dz=end[1]-a[1],len=Math.hypot(dx,dz);if(len<1.2)return
  const ux=dx/len,uz=dz/len,ry=Math.atan2(nx,nz),height=top-base
  const at=(u:number,y:number,d:number):V=>[a[0]+ux*u+nx*d,base+y,a[1]+uz*u+nz*d]
  const box=(u:number,y:number,d:number,w:number,h:number,dep:number,c:number)=>this.box(at(u,y,d),[w,h,dep],c,ry)
  const band=(y:number,h:number,dep:number,c:number)=>box(len/2,y,dep/2,len+.035,h,dep,c)
  const trim=p.trim,stone=p.stone,dark=0x2d3739,frame=0x8c8170
  band(.22,.45,.18,trim);band(.73,.15,.23,stone);band(height-.38,.28,.37,trim);band(height-.1,.18,.48,stone)
  if(p.storeys===2)band(height*.49,.24,.21,trim)
  // Corner quoins and articulated pilasters break the masonry into real depth.
  for(const u of [.13,len-.13])for(let y=.95;y<height-.6;y+=.62)box(u,y,.065,.30+(Math.floor(y/.62)%2)*.14,.54,.16,trim)
  if(len<3.1)return
  const count=Math.max(1,Math.min(12,Math.round(len/(p.kind==='church'?4.2:p.kind==='station'?4.5:3.3))))
  const arch=(u:number,y:number,w:number,h:number,style:'round'|'pointed'|'square',door=false)=>{
   const radius=w/2, rise=style==='square'?0:Math.min(h*.53,radius*(style==='pointed'?1.46:1)), bottom=y-h/2, spring=y+h/2-rise
   const border=.13
   // Curtain wall and opening are deliberately separate relief layers.
   box(u,bottom+(spring-bottom)/2,.11,w,spring-bottom,.10,dark)
   if(rise>0){const curve=(i:number,outer:boolean)=>{const t=i*Math.PI/12;return [u+Math.cos(t)*(radius+(outer?border:0)),spring+(style==='pointed'?1-.52*Math.abs(Math.cos(t))-.48*Math.cos(t)**2:Math.sin(t))*(rise+(outer?border:0))] as const}
    for(let i=0;i<12;i++){const a=curve(i,false),b=curve(i+1,false),c=curve(i,true),d=curve(i+1,true);this.tri(at(u,spring,.17),at(a[0],a[1],.17),at(b[0],b[1],.17),dark);this.quad(at(a[0],a[1],.22),at(c[0],c[1],.22),at(d[0],d[1],.22),at(b[0],b[1],.22),trim)}
   }else box(u,y+h/2+.07,.18,w+.25,.16,.23,trim)
   for(const sign of [-1,1])box(u+sign*(radius+.065),bottom+(spring-bottom)/2,.12,.13,spring-bottom+.10,.24,trim)
   box(u,bottom-.075,.15,w+.37,.17,.46,trim)
   if(door){box(u,bottom+(spring-bottom)*.47,.20,w-.15,(spring-bottom)*.94,.06,0x65503f);box(u,bottom+(spring-bottom)*.48,.24,.07,(spring-bottom)*.92,.06,0x372e27)}
   else{
    box(u,bottom+(spring-bottom)/2,.19,.065,spring-bottom,.05,frame);box(u,bottom+(spring-bottom)*.56,.19,w,.06,.05,frame)
    if(p.kind==='church'){for(const sign of [-1,1]){box(u+sign*w*.25,bottom+(spring-bottom)*.55,.19,.055,(spring-bottom)*.9,.045,frame);box(u+sign*w*.25,bottom+(spring-bottom)*.72,.18,w*.40,.28,.025,sign===-1?0x536467:0x786a48)}}
   }
  }
  for(let i=0;i<count;i++){
   const u=(i+.5)*len/count,spacing=len/count,door=front&&(p.kind==='post'?(i===0||i===count-1):i===Math.floor(count/2)),ww=Math.min(p.kind==='church'?1.95:1.55,spacing*.52)
   if(p.kind==='church'){arch(u,height*.52,ww,Math.min(height*.55,6.8),'pointed',false);if(door)arch(u,1.42,1.48,2.62,'round',true)}
   else if(p.kind==='station')arch(u,door?1.75:height*.49,Math.min(2.15,spacing*.64),door?3.1:Math.min(2.6,height*.57),'round',door)
   else for(let s=0;s<p.storeys;s++){const fh=height/p.storeys,wh=door&&s===0?Math.min(3.6,fh*.67):Math.min(p.kind==='court'?3.45:2.75,fh*.60),y=door&&s===0?wh/2+.30:fh*(s+.53);arch(u,y,door&&s===0?Math.min(2.15,spacing*.66):ww,wh,p.kind==='civic'?'square':p.kind==='post'?'pointed':'round',door&&s===0)}
   if(p.kind==='civic'&&i<count-1){box((i+1)*spacing,height*.51,.08,.25,height-.95,.19,trim)}
  }
  if(front){
   if(p.kind==='civic'){
    const width=Math.min(len*.75,14),colHeight=height*.79
    // Classical central colonnade, individual shafts with bases, capitals and entablature.
    for(let i=0;i<6;i++){const u=len/2-width/2+i*width/5,rad=.28
     this.cyl(at(u,colHeight/2+.65,.78),[rad,colHeight,rad],trim,ry)
     box(u,.58,.78,.84,.29,.84,trim);box(u,colHeight+.63,.78,.87,.29,.87,trim)
     for(let k=0;k<8;k++){const angle=k*Math.PI/4;this.cyl(at(u+Math.cos(angle)*rad,colHeight/2+.65,.78+Math.sin(angle)*rad),[.033,colHeight*.94,.033],p.stone,ry)}
    }
    box(len/2,colHeight+.87,.73,width+1.65,.54,1.16,trim);box(len/2,colHeight+1.25,.73,width+1.85,.29,1.35,trim)
   }
   const steps=p.kind==='station'?1:3
   for(const i of p.kind==='post'?[0,count-1]:[Math.floor(count/2)])for(let k=0;k<steps;k++)box((i+.5)*len/count,.08*(steps-k),.28+k*.29,Math.min(3.1,len*.72),.16*(steps-k),.37,0x9b9688)
   if(p.kind==='station'&&len>10){band(height*.78,.23,2.5,0x5e5d53);for(let u=1;u<len;u+=3.2)box(u,height*.55,.8,.18,1.6,.22,0x685649)}
  }
 }
 roof(b:Building,base:number,top:number,frontEdge:number){
  const p=profileFor(b);if(!p)return
  const a=b.points[frontEdge],e=b.points[(frontEdge+1)%b.points.length],len=Math.hypot(e[0]-a[0],e[1]-a[1]),ux=(e[0]-a[0])/len,uz=(e[1]-a[1])/len,mid=center(b.points)
  let nx=-uz,nz=ux;if((mid[0]-a[0])*nx+(mid[1]-a[1])*nz<0){nx=-nx;nz=-nz}
  const pos=(u:number,d:number,y:number):V=>[a[0]+ux*u+nx*d,y,a[1]+uz*u+nz*d],ry=Math.atan2(nx,nz)
  if(p.kind==='post'){
   const u=len/2,h=6.4,w=3.7,stone=p.stone,trim=p.trim
   this.box(pos(u,2.05,top+h/2),[w,h,w],stone,ry)
   for(const y of [top+.22,top+h*.54,top+h-.24])this.box(pos(u,2.05,y),[w+.42,.30,w+.42],trim,ry)
   // Circular clock dials on four faces, with distinct hands.
   const c=pos(u,2.05,top+h*.76),r=.76
   for(let side=0;side<4;side++){
    const ang=ry+side*Math.PI/2,fx=Math.sin(ang),fz=Math.cos(ang),tx=Math.cos(ang),tz=-Math.sin(ang)
    const at=(x:number,y:number,d=.0):V=>[c[0]+fx*(w/2+.10+d)+tx*x,c[1]+y,c[2]+fz*(w/2+.10+d)+tz*x]
    for(let i=0;i<32;i++){const b=i*Math.PI/16,k=(i+1)*Math.PI/16;this.tri(at(0,0),at(r*Math.cos(b),r*Math.sin(b)),at(r*Math.cos(k),r*Math.sin(k)),0xe5dfbd);this.quad(at(r*Math.cos(b),r*Math.sin(b),.005),at((r+.09)*Math.cos(b),(r+.09)*Math.sin(b),.005),at((r+.09)*Math.cos(k),(r+.09)*Math.sin(k),.005),at(r*Math.cos(k),r*Math.sin(k),.005),0x47453c)}
    for(let i=0;i<12;i++){const angle=i*Math.PI/6;const x=Math.cos(angle)*.62,y=Math.sin(angle)*.62;this.box(at(x,y,.03),[.045,.08,.03],0x383a35,ang)}
    for(const [x,y] of [[-.36,.28],[.12,.55]]){const d=Math.hypot(x,y),vx=-y/d*.027,vy=x/d*.027;this.quad(at(vx,vy,.05),at(x+vx,y+vy,.05),at(x-vx,y-vy,.05),at(-vx,-vy,.05),0x30332c)}
   }
   this.cone(pos(u,2.05,top+h+2),[2.7,4,2.7],0x50565b,ry+Math.PI/4)
   this.cyl(pos(u,2.05,top+h+4.15),[.05,.9,.05],0x464943)
  }else if(p.kind==='church'){
   const twin=b.steeple==='twin',count=twin?2:1
   for(let i=0;i<count;i++){const u=twin?Math.min(2.6,len*.2)+i*(len-2*Math.min(2.6,len*.2)):len*.7
    const h=twin?3.5+(i===0?1.9:0):4.8,rad=twin?1.82:2.1
    if(twin){this.cyl(pos(u,2.0,top-1+h/2),[rad,h+2,rad],p.stone,ry);this.cyl(pos(u,2.0,top+h-.35),[rad+.17,.27,rad+.17],p.trim,ry)}else{this.box(pos(u,2,top-1+h/2),[rad*2,h+2,rad*2],p.stone,ry);for(const offset of [-1.1,1.3,h-.3])this.box(pos(u,2,top+offset),[rad*2+.30,.25,rad*2+.30],p.trim,ry)}
    if(twin){this.cone(pos(u,2.0,top+h+1.3),[rad+.12,3.1,rad+.12],0x4b5252,ry);this.cyl(pos(u,2.0,top+h+2.9),[.055,.8,.055],0x59554b)}
    else for(const [du,dd] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]){this.box(pos(u+du*(rad-.28),2+dd*(rad-.28),top+h+.18),[.62,.78,.62],p.stone,ry)}
   }
  }else if(p.kind==='court'||p.kind==='civic'){
   // Low parapet and a restrained central pediment, not another tower.
   for(let i=0;i<b.points.length;i++){const a=b.points[i],e=b.points[(i+1)%b.points.length],d=Math.hypot(e[0]-a[0],e[1]-a[1]);this.box([(a[0]+e[0])/2,top+.28,(a[1]+e[1])/2],[d,.55,.32],p.stone,Math.atan2(-(e[1]-a[1]),e[0]-a[0]))}
   if(p.kind==='court'&&len>6){const u=len/2,w=Math.min(len*.61,7.5);this.tri(pos(u-w/2,-.05,top+.35),pos(u+w/2,-.05,top+.35),pos(u,-.05,top+1.8),p.trim);this.box(pos(u,.3,top+.28),[w,.27,.72],p.stone,ry)}
  }else if(p.kind==='station'){for(const u of [len*.27,len*.76])this.box(pos(u,5,top+2.9),[.8,3,.8],p.stone,ry)}
 }
 addTo(layer:T.Group,shadow=true){
  if(!this.positions.length&&!this.solids.length&&!this.cylinders.length&&!this.cones.length)return
  if(this.positions.length){const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide}),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.computeVertexNormals();const relief=new T.Mesh(g,m);relief.castShadow=shadow;relief.receiveShadow=true;layer.add(relief)}
  const material=new T.MeshStandardMaterial({roughness:.86}),o=new T.Object3D()
  for(const [geom,items] of [[new T.BoxGeometry(),this.solids],[new T.CylinderGeometry(1,1,1,8),this.cylinders],[new T.ConeGeometry(1,1,8),this.cones]] as const){if(!items.length)continue;const mesh=new T.InstancedMesh(geom,material,items.length);items.forEach((v,i)=>{o.position.set(...v.p);o.scale.set(...v.s);o.rotation.y=v.ry||0;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,v.color!)});mesh.computeBoundingSphere();mesh.castShadow=shadow;mesh.receiveShadow=true;layer.add(mesh)}
 }
}
