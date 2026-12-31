import * as T from 'three'
import {ground,center,type Building,type Point,RoadIndex} from './world.ts'
import {facingEdge,classifyBuilding,architectureFor,facadeOpenings} from './architecture.ts'
import {shopPlan,shopOpenings,SHOP_STYLES} from './storefront.ts'
import {profileFor} from './heritage.ts'
/** Use real inherited map labels, no franchise logos or claims of current occupancy. */
const civicNames=new Set(['Station','County Museum','Armoury','Amherst Stadium','Four Fathers Memorial Library','Dayle\'s Dept. Store','Amherst Town Square','Amherst Shopping Centre','Amherst Fire Department'])
export type PlaceLabel={name:string;center:Point;anchor:Point;normal:Point;width:number;bottom:number;height:number;styleIndex?:number}
export function planPlaceLabels(buildings:Building[],roads:RoadIndex,craft=false):PlaceLabel[]{
 const out:PlaceLabel[]=[]
 for(const b of buildings){
  const name=b.name?.trim();if(!name||name.length>60||name==='Bank'||name==='Post Office'||!civicNames.has(name)&&classifyBuilding(b).kind!=='commercial')continue
  const i=facingEdge(b,roads);if(i<0)continue
  const a=b.points[i],e=b.points[(i+1)%b.points.length],dx=e[0]-a[0],dz=e[1]-a[1],len=Math.hypot(dx,dz)
  if(len<4||b.height<3.3)continue
  const sign=b.points.reduce((s,p,j)=>s+p[0]*b.points[(j+1)%b.points.length][1]-p[1]*b.points[(j+1)%b.points.length][0],0)>0?1:-1
  const normal:Point=[dz/len*sign,-dx/len*sign],c:Point=[(a[0]+e[0])/2,(a[1]+e[1])/2]
  const width=Math.min(len*.80,Math.max(2,name.length*.22),8.8),height=Math.min(.63,width*.24),bottom=Math.max(2.55,Math.min(b.height-height-.20,b.height/(Math.max(1,Math.round(b.height/3.3)))-.25))
  // Store on exterior facade only; height is relative to the building's measured centre elevation.
  if(name==="Dayle's Dept. Store"){
   out.push({name,anchor:center(b.points),center:[c[0]+normal[0]*.49,c[1]+normal[1]*.49],normal,width:Math.min(6.4,len*.66),bottom:b.height/3*.96-.18,height:.36});if(out.length===36)break;continue
  }
  if(name==='Armoury'){
   out.push({name,anchor:center(b.points),center:[c[0]+normal[0]*.15,c[1]+normal[1]*.15],normal,width:Math.min(3.4,len*.35),bottom:b.height*.90-.83,height:.38});if(out.length===36)break;continue
  }
  const arch=craft&&!profileFor(b)?architectureFor(b):null,shop=arch?.kind==='commercial'?shopPlan(b,arch,len,b.height,shopOpenings(arch,len,b.height,true,facadeOpenings(arch,len,b.height,true,i)),'near'):null
  if(shop?.sign){const s=shop.sign;out.push({name,anchor:center(b.points),center:[a[0]+dx/len*s.u+normal[0]*(s.d+.014),a[1]+dz/len*s.u+normal[1]*(s.d+.014)],normal,width:s.w,bottom:s.y-s.h/2,height:s.h,styleIndex:shop.styleIndex})}
  else out.push({name,anchor:center(b.points),center:[c[0]+normal[0]*.43,c[1]+normal[1]*.43],normal,width,bottom,height})
  if(out.length===36)break
 }
 return out
}
/** One atlas per sector, deterministic neutral type rather than copying real branded signs. */
export function buildPlaceLabels(w:Pick<import('./world.ts').Overview,'terrain'>,buildings:Building[],roads:RoadIndex,labels=planPlaceLabels(buildings,roads)):T.Group{
 const group=new T.Group();group.name='mapped-place-labels'
 if(!labels.length)return group
 const columns=4,rows=Math.ceil(labels.length/columns),canvas=typeof document==='undefined'?undefined:document.createElement('canvas')
 if(canvas){canvas.width=columns*384;canvas.height=rows*64}
 const ctx=canvas?.getContext('2d'),material=new T.MeshStandardMaterial({roughness:.78,side:T.DoubleSide,color:ctx?0xffffff:0x49594c}),positions:number[]=[],uv:number[]=[]
 labels.forEach((l,i)=>{
  const col=i%columns,row=Math.floor(i/columns),y=ground(w.terrain,...l.anchor)+l.bottom
  if(ctx){const x=col*384,z=row*64;const style=l.styleIndex===undefined?undefined:SHOP_STYLES[l.styleIndex];ctx.fillStyle=style?.sign??'#3c4b40';ctx.fillRect(x,z,384,64);ctx.strokeStyle=style?.accent??'#dfcba3';ctx.lineWidth=3;ctx.strokeRect(x+3,z+3,378,58);ctx.fillStyle=style?.ink??'#f2e6cd';ctx.font='bold 28px Georgia';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(l.name,x+192,z+32,363)}
  const a=(u:number,v:number)=>[l.center[0]+l.normal[1]*u,y+v,l.center[1]-l.normal[0]*u]
  const x0=col/columns,x1=(col+1)/columns,y0=1-(row+1)/rows,y1=1-row/rows
  for(const [u,v,tx,ty] of [[-l.width/2,0,x0,y0],[l.width/2,0,x1,y0],[l.width/2,l.height,x1,y1],[-l.width/2,0,x0,y0],[l.width/2,l.height,x1,y1],[-l.width/2,l.height,x0,y1]]){positions.push(...a(u,v));uv.push(tx,ty)}
 })
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.computeVertexNormals()
 if(canvas&&ctx){const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;material.map=tex;material.userData.tileTexture=tex}
 const mesh=new T.Mesh(geom,material);mesh.receiveShadow=true;mesh.name='source-name-plaques';group.add(mesh);return group
}

