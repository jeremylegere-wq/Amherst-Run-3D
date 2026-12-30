import * as T from 'three'
import {seeded} from './world.ts'
/** Reusable alpha-tested planes within the original inferred crown envelope. */
export function foliageShell(kind:'broadleaf'|'conifer'){
 const p:number[]=[],uv:number[]=[],n:number[]=[],r=seeded(kind==='broadleaf'?6392:7854)
 const quad=(center:T.Vector3,a:T.Vector3,b:T.Vector3)=>{const verts=[center.clone().sub(a).sub(b),center.clone().add(a).sub(b),center.clone().add(a).add(b),center.clone().sub(a).add(b)],normal=new T.Vector3().crossVectors(a,b).normalize()
  for(const i of [0,1,2,0,2,3]){const v=verts[i];if(v.length()>1.12)v.multiplyScalar(1.12/v.length());p.push(v.x,v.y,v.z);uv.push(i===0||i===3?0:1,i<2?0:1);n.push(normal.x,normal.y,normal.z)}
 }
 if(kind==='broadleaf'){
  // Overlapping outward-facing sprays, instead of the previous opaque spherical silhouette.
  for(let i=0;i<18;i++){const y=1-2*(i+.5)/18,a=i*2.399963+.2*r(),rad=Math.sqrt(1-y*y),dir=new T.Vector3(Math.cos(a)*rad,y,Math.sin(a)*rad)
   const u=new T.Vector3().crossVectors(new T.Vector3(0,1,0),dir).normalize(),v=new T.Vector3().crossVectors(dir,u).normalize()
   const twist=(r()-.5)*.75,aa=u.clone().multiplyScalar(Math.cos(twist)).addScaledVector(v,Math.sin(twist)),bb=v.clone().multiplyScalar(Math.cos(twist)).addScaledVector(u,-Math.sin(twist))
   quad(dir.clone().multiplyScalar(.59+r()*.10),aa.multiplyScalar(.49+r()*.16),bb.multiplyScalar(.47+r()*.16))
  }
  for(let i=0;i<3;i++){const a=i*Math.PI/3;quad(new T.Vector3(),new T.Vector3(Math.cos(a)*.80,0,Math.sin(a)*.80),new T.Vector3(0,.74,0))}
 }else{
  // Fan sprays angle out and down from the trunk. Each tier retains its original height envelope.
  for(let i=0;i<18;i++){const a=i*Math.PI*2/18+(r()-.5)*.14,rad=new T.Vector3(Math.cos(a),0,Math.sin(a)),side=new T.Vector3(-Math.sin(a),0,Math.cos(a))
   const f=(i%3)*.12,center=rad.clone().multiplyScalar(.46+f).add(new T.Vector3(0,-.25+f,0))
   quad(center,side.clone().multiplyScalar(.43+r()*.12),rad.clone().multiplyScalar(.47).add(new T.Vector3(0,-.43,0)))
   // A second upright spray fills the naturally drooping branch envelope from ground level.
   quad(center.clone().add(new T.Vector3(0,.05,0)),side.multiplyScalar(.42),new T.Vector3(0,.55,0).addScaledVector(rad,-.17))
  }

 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.computeBoundingSphere();return g
}
/** Paint original cutout foliage with small leaf/needle silhouettes, gaps and tonal variations. */
export function foliageTexture(kind:'broadleaf'|'conifer'){
 const size=512,c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d')!,r=seeded(kind==='broadleaf'?87303:80191)
 if(kind==='broadleaf'){
  // Sparse tapered twigs with hundreds of individually drawn leaves; grayscale tint is per-tree.
  for(let j=0;j<16;j++){const angle=j*2.39996,dx=Math.cos(angle),dy=Math.sin(angle),rootX=256+dx*(12+r()*45),rootY=256+dy*(12+r()*45),length=105+r()*100
   ctx.strokeStyle='rgba(98,105,75,.92)';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(rootX,rootY);ctx.lineTo(rootX+dx*length,rootY+dy*length);ctx.stroke()
   for(let i=0;i<66;i++){const d=(.22+.78*r())*length,offset=(r()-.5)*(48+70*(1-d/length)),x=rootX+dx*d-dy*offset,y=rootY+dy*d+dx*offset;if(Math.hypot(x-256,y-256)>247)continue
    const len=4.3+r()*10.5,width=len*(.38+r()*.25),a=angle+(r()-.5)*2.6,tone=Math.round(128+117*r())
    ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle='rgb('+tone+','+Math.min(255,tone+7)+','+Math.max(0,tone-13)+')';ctx.beginPath();ctx.moveTo(-len,0);ctx.bezierCurveTo(-len*.35,-width,len*.55,-width,len,0);ctx.bezierCurveTo(len*.40,width,-len*.32,width,-len,0);ctx.fill();if(len>9){ctx.strokeStyle='rgba(241,245,221,.30)';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(-len*.68,0);ctx.lineTo(len*.68,0);ctx.stroke()}ctx.restore()
   }
  }
 }else{
  // Spruce-like needle spray: irregular branching silhouette, not a solid cone.
  for(let j=0;j<17;j++){const t=j/16,baseY=465-t*385,spread=(1-t*.77)*(132+r()*82)
   for(const side of [-1,1]){const x=256+side*spread,y=baseY-(28+r()*35);ctx.strokeStyle='rgba(105,111,86,.96)';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(256,baseY);ctx.quadraticCurveTo(256+side*spread*.55,baseY-12,x,y);ctx.stroke()
    for(let i=0;i<86;i++){const u=r(),cx=256+side*spread*u,cy=baseY+(y-baseY)*u,angle=-Math.PI/2+side*(r()-.3)*1.9,length=(11+r()*20)*(1-u*.48),tone=Math.round(110+r()*125)
     ctx.strokeStyle='rgb('+tone+','+Math.min(255,tone+10)+','+Math.max(0,tone-14)+')';ctx.lineWidth=1.45+r()*2.0;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(angle)*length,cy+Math.sin(angle)*length);ctx.stroke();ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(angle+2)*length*.72,cy+Math.sin(angle+2)*length*.72);ctx.stroke()
    }
   }
  }
  ctx.strokeStyle='rgba(126,135,94,.9)';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(256,480);ctx.lineTo(256,32);ctx.stroke()
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;return tex
}

/** Mobile foliage shells: ten short sprays (20 triangles) for broadleaf and
 * four crossed sprays (8 triangles) for needles. A recessed core covers gaps. */
export function mobileCrownGeometry(kind:'broadleaf'|'conifer'='broadleaf'){
 const p:number[]=[],uv:number[]=[],n:number[]=[]
 const quad=(c:T.Vector3,a:T.Vector3,b:T.Vector3,normal:T.Vector3)=>{
  const v=[c.clone().sub(a).sub(b),c.clone().add(a).sub(b),c.clone().add(a).add(b),c.clone().sub(a).add(b)]
  for(const i of [0,1,2,0,2,3]){
   const q=v[i];if(q.length()>1.12)q.multiplyScalar(1.12/q.length())
   p.push(q.x,q.y,q.z);uv.push(i===0||i===3?0:1,i<2?0:1)
   const norm=normal.clone().lerp(q.clone().normalize(),kind==='broadleaf'?.72:.34).normalize();n.push(norm.x,norm.y,norm.z)
  }
 }
 if(kind==='broadleaf'){
  for(let i=0;i<8;i++){
   const y=1-2*(i+.5)/8,a=i*2.399963,rad=Math.sqrt(1-y*y),dir=new T.Vector3(Math.cos(a)*rad,y,Math.sin(a)*rad)
   const side=new T.Vector3().crossVectors(new T.Vector3(0,1,0),dir).normalize(),up=new T.Vector3().crossVectors(dir,side).normalize()
   quad(dir.clone().multiplyScalar(.55),side.multiplyScalar(.66),up.multiplyScalar(.65),dir)
  }
  for(const a of [0,Math.PI/2])quad(new T.Vector3(),new T.Vector3(Math.cos(a)*.85,0,Math.sin(a)*.85),new T.Vector3(0,.85,0),new T.Vector3(0,1,0))
 }else for(let j=0;j<4;j++){
  const a=j*Math.PI/4,x=Math.cos(a),z=Math.sin(a)
  quad(new T.Vector3(),new T.Vector3(x*.82,0,z*.82),new T.Vector3(0,.96,0),new T.Vector3(-z,.35,x).normalize())
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.computeBoundingSphere();return g
}
/** Original, softly lit leafy volume baked into one shared 256px cutout texture.
 * Many small overlapping leaves break the silhouette while mipmaps retain the larger lobes. */
export function mobileCrownTexture(conifer:boolean){
 const size=256,c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d')!,r=seeded(conifer?28251:79824)
 const clusters=Array.from({length:21},(_,i)=>{
  const a=i*2.399963,rad=i<2?0:.19+.52*r(),x=Math.cos(a)*rad,y=Math.sin(a)*rad
  return {x,y,s:.18+r()*.15}
 }).sort((a,b)=>b.y-a.y)
 for(const q of clusters)for(let i=0;i<190;i++){
  const a=r()*Math.PI*2,rad=Math.sqrt(r())*q.s,x=q.x+Math.cos(a)*rad,y=q.y+Math.sin(a)*rad
  if(conifer?Math.abs(x)>(.57+.37*y)*(1+.12*Math.sin(y*25))||Math.abs(y)>.86:Math.hypot(x,y)>.92+.045*Math.sin(Math.atan2(y,x)*9))continue
  const light=Math.max(100,Math.min(251,193-39*y+21*Math.sin(q.x*13+q.y*16)+44*(r()-.5))),d=conifer?3.2+r()*4.7:2.1+r()*4.4
  ctx.fillStyle='rgb('+Math.round(light)+','+Math.round(Math.min(255,light+8))+','+Math.round(light*.88)+')'
  ctx.beginPath();ctx.ellipse(128+x*126,128+y*126,d,d*(conifer?.32:.58),a,0,Math.PI*2);ctx.fill()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;return map
}
