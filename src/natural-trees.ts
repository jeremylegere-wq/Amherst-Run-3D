import * as T from 'three'
import {featureSeed,seeded,type Tree} from './world.ts'
import {planTree,type TreeForm,type TreePlan} from './vegetation.ts'
export const NATURAL_FORMS:readonly TreeForm[]=['rounded','spreading','upright','conifer']
type V=[number,number,number]
export type NaturalTree={form:TreeForm;radius:number;trunkRadius:number;height:number;angle:number;color:T.Color;bark:T.Color}
/** Same inferred form, radius and surveyed height at every LOD. */
export function naturalTree(tree:Tree,woodland:boolean,p:TreePlan=planTree(tree,woodland,'far')):NaturalTree{
 const r=seeded(featureSeed(tree[0],tree[1],29021)),color=p.crowns[0]?.color??[.24,.44,.30]
 return {form:p.form,radius:p.radius,trunkRadius:p.trunkRadius,height:tree[2],angle:r()*Math.PI*2,
  color:new T.Color().setHSL(color[0],Math.min(.64,color[1]*1.08),Math.max(.25,color[2]*1.14)),
  bark:new T.Color().setHSL(.078+r()*.035,.16+r()*.17,.33+r()*.12)}
}
/** One complete instanced crown per tree: radius units in x/z, source-height units
 * in y. Interconnected layers with alpha cutouts, no detached opaque spheres. */
export function naturalCanopyGeometry(form:TreeForm,lod:'near'|'mid',mobile:boolean){
 const p:number[]=[],uv:number[]=[],n:number[]=[],c:number[]=[],r=seeded(29082+NATURAL_FORMS.indexOf(form)*63),near=lod==='near'
 const plane=(center:V,a:number,width:number,height:number,tilt:number,tone:number)=>{
  const ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux,verts:V[]=[]
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   let x=center[0]+ux*u*width+vx*v*height*tilt,z=center[2]+uz*u*width+vz*v*height*tilt,y=center[1]+height*v
   const length=Math.hypot(x,z);if(length>.985){x*=.985/length;z*=.985/length}
   verts.push([x,Math.max(.085,Math.min(1,y)),z])
  }
  for(const i of [0,1,2,0,2,3]){
   const v=verts[i],normal=new T.Vector3(v[0]*.66,(v[1]-.66)*1.7,v[2]*.66).add(new T.Vector3(vx*.25,.25,vz*.25)).normalize()
   p.push(...v);uv.push(i===0||i===3?0:1,i<2?0:1);n.push(...normal.toArray())
   const l=Math.min(1,Math.max(.53,tone+(i>=2?.075:-.045)+.08*(v[1]-.5)));c.push(l,l,Math.min(1,l*.97))
  }
 }
 if(form==='conifer'){
  const tiers=near?7:4,count=near?(mobile?3:4):2
  for(let i=0;i<tiers;i++){
   const t=i/(tiers-1),y=.29+.61*t,span=.93*Math.pow(1-t,.72)+.085,half=.165-.074*t
   for(let j=0;j<count;j++){const a=j*Math.PI/count+i*.47+(r()-.5)*.13
    plane([Math.cos(a)*(.025*(1-t)),y,Math.sin(a)*(.025*(1-t))],a,span,half,(j%2?.23:-.22),.79+.14*t)}
  }
  for(const a of [0,Math.PI/2])plane([0,.925,0],a,.18,.075,.10,.98)
 }else{
  const shape=form==='spreading'?{lower:.59,upper:.76,loH:.17,hiH:.19,rad:.48,upperRad:.24,loW:.47,hiW:.49}:form==='upright'?{lower:.51,upper:.76,loH:.25,hiH:.23,rad:.32,upperRad:.20,loW:.60,hiW:.55}:{lower:.60,upper:.78,loH:.205,hiH:.20,rad:.43,upperRad:.25,loW:.52,hiW:.47}
  const cluster=(a:number,rad:number,y:number,width:number,height:number,tone:number)=>{
   const cx=Math.cos(a)*rad,cz=Math.sin(a)*rad,angles=near?(mobile?2:3):2
   for(let j=0;j<angles;j++)plane([cx,y,cz],a+j*Math.PI/angles+(r()-.5)*.21,width*(.96+.07*r()),height,(j%2?.26:-.25),tone)
  }
  const lower=near?5:3,upper=near?4:2
  for(let i=0;i<lower;i++){const a=i*Math.PI*2/lower+.26+(r()-.5)*.24;cluster(a,shape.rad*(.85+.15*r()),shape.lower+(r()-.5)*.064,shape.loW,shape.loH,.78+(r()-.5)*.11)}
  for(let i=0;i<upper;i++){const a=i*Math.PI*2/upper+.88;cluster(a,shape.upperRad,shape.upper+(r()-.5)*.064,shape.hiW,shape.hiH,.90+(r()-.5)*.075)}
  cluster(.39,.025,.855,form==='upright'?.52:.44,.145,.92)
  if(near&&!mobile)cluster(1.37,.02,.68,.69,.23,.80)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeBoundingSphere();return g
}
/** Connected, tapering trunk and branches; the mid model shares the rooted axis. */
export function naturalWoodGeometry(form:TreeForm,lod:'near'|'mid',mobile:boolean){
 const near=lod==='near',positions:number[]=[],uv:number[]=[],normals:number[]=[],r=seeded(29104+NATURAL_FORMS.indexOf(form)*13)
 const tube=(points:V[],radii:number[],sides:number)=>{
  const rings=points.map((p,i)=>{
   const a=new T.Vector3(...points[Math.max(0,i-1)]),b=new T.Vector3(...points[Math.min(points.length-1,i+1)]),axis=b.sub(a).normalize(),right=new T.Vector3().crossVectors(axis,new T.Vector3(1,0,0)).normalize(),side=new T.Vector3().crossVectors(axis,right).normalize()
   return Array.from({length:sides+1},(_,j)=>{const a=j*Math.PI*2/sides,radial=right.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a)),v=new T.Vector3(...p).addScaledVector(radial,radii[i]);v.y=Math.max(0,v.y);return {v,radial}})
  })
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
   const list=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]
   for(const k of [0,2,1,0,3,2]){const [a,b]=list[k],{v,radial}=rings[a][b];positions.push(...v.toArray());normals.push(...radial.toArray());uv.push(b/sides,points[a][1]*5)}
  }
 }
 const spruce=form==='conifer',wide=form==='spreading'?.36:form==='rounded'?.28:form==='upright'?.20:.19
 const base=.023/wide,lean=spruce?.018:.075,stem:V[]=[[0,0,0],[lean*.16,.29,0],[lean*.6,.51,.027],[lean,.71,.046],[lean*.85,spruce?.95:.86,.04]]
 tube(near?stem:[stem[0],stem[2],stem[4]],near?[base*1.17,base*.76,base*.51,base*.27,base*.06]:[base*1.1,base*.52,base*.06],near?(mobile?5:7):4)
 const count=near?(spruce?3:mobile?4:6):spruce?0:2
 for(let i=0;i<count;i++){
  const a=i*2.39996+.28,rad=spruce?.50:form==='upright'?.42:.70,rootY=spruce?.34+i*.09:.36+(i%3)*.082,root:V=[lean*.5,rootY,.02],bend:V=[Math.cos(a)*rad*.44+lean*.4,rootY+.135,Math.sin(a)*rad*.44],tip:V=[Math.cos(a)*rad,rootY+(spruce?.03:.27)+(r()-.5)*.05,Math.sin(a)*rad]
  tube(near&&!mobile?[root,bend,tip]:[root,tip],near&&!mobile?[base*.34,base*.18,base*.045]:[base*.30,base*.04],mobile?3:4)
  if(near&&!mobile&&!spruce){const side=a+.58;const q:V=[Math.cos(a)*rad*.67+Math.cos(side)*.17,tip[1]+.095,Math.sin(a)*rad*.67+Math.sin(side)*.17];tube([bend,q],[base*.16,base*.025],3)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();return g
}
/** Original alpha-tested leaf / needle sprays, two shared textures across the town. */
export function naturalCanopyTexture(conifer:boolean,mobile:boolean){
 const size=mobile?256:512,canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d')!,r=seeded(conifer?29039:29047);ctx.scale(size/512,size/512)
 const leaf=(x:number,y:number,a:number,length:number,width:number,tone:number)=>{
  const t=Math.round(Math.max(70,Math.min(250,tone)));ctx.fillStyle='rgb('+t+','+Math.min(255,t+9)+','+Math.round(t*.89)+')'
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();ctx.moveTo(-length,0);ctx.quadraticCurveTo(-length*.1,-width,length,0);ctx.quadraticCurveTo(0,width,-length,0);ctx.fill();ctx.restore()
 }
 if(!conifer){
  const clusters=Array.from({length:31},(_,i)=>{const a=i*2.399963,radius=i<3?0:.20+.58*Math.sqrt(r());return {x:Math.cos(a)*radius,y:Math.sin(a)*radius,rad:.15+.17*r(),tone:168+r()*35}}).sort((a,b)=>b.y-a.y)
  for(const q of clusters)for(let i=0;i<135;i++){
   const a=r()*Math.PI*2,d=Math.sqrt(r())*q.rad,x=q.x+Math.cos(a)*d,y=q.y+Math.sin(a)*d,edge=.94+.025*Math.sin(Math.atan2(y,x)*11)
   if(Math.hypot(x,y)>edge||Math.abs(x)>.96||Math.abs(y)>.96)continue
   const len=4.5+r()*8.0;leaf(256+x*244,256+y*244,a+(r()-.5)*1.7,len,len*.57,q.tone+32*(r()-.5)-y*20)
  }
 }else{
  ctx.strokeStyle='#a9a18a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(256,487);ctx.lineTo(256,28);ctx.stroke()
  for(let j=0;j<16;j++){
   const t=j/15,y=443-t*360,w=204*(1-t*.79),len=(.78+r()*.22)*w
   for(const side of [-1,1]){
    const tipY=y+(-25+53*(1-t)),tipX=256+side*len;ctx.strokeStyle='#a0a18a';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(256,y);ctx.quadraticCurveTo(256+side*len*.45,y-15,tipX,tipY);ctx.stroke()
    for(let i=0;i<105;i++){
     const u=r(),cx=256+side*len*u,cy=y+(tipY-y)*u-20*Math.sin(u*Math.PI),spread=(1-u*.80)*(.7+.35*r()),branchSide=i%2?1:-1
     const nx=cx+side*(r()-.5)*21,ny=cy+branchSide*(7+36*r())*spread,angle=side>0?-.35+branchSide*.8:Math.PI+.35-branchSide*.8,l=8+18*r()*spread
     leaf(nx,ny,angle+(r()-.5)*.8,l,Math.max(1.2,l*.18),137+r()*92)
    }
   }
  }
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=mobile?2:8;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;return map
}
