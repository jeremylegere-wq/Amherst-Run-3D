import * as T from 'three'
import {type Point,type Poly,type Overview,type Tree,type ParkVisit,center,distSegment,inPolygon,ground,featureSeed,seeded,SpatialIndex,RoadIndex} from './world.ts'
import type {Obstacle} from './collision.ts'
import type {Lod,TilePayload} from './tiles.ts'
import type {makeMaterials} from './materials.ts'
export type ParkPath={park:string;a:Point;b:Point;width:number;surface:'paved'|'gravel'}
export type ParkNode={park:string;kind:'plaza'|'bench'|'bin'|'bed'|'sign';x:number;z:number;angle:number;radius:number}
export type ParkLayout={paths:ParkPath[];nodes:ParkNode[];visit:ParkVisit|null}
export const landscapedParks=['Victoria Square','Curry Park','Dickey Park','Amherst Rotary Park','Christie Park']
const dist=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const edgeDistance=(p:Point,pts:Point[])=>Math.min(...pts.map((a,i)=>distSegment(p[0],p[1],a,pts[(i+1)%pts.length])))
const angleGap=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
/** Check the complete path corridor, not just its endpoints; never draw through a source trunk. */
export function safeParkPoint(w:Overview,park:Poly,trees:Tree[],index:SpatialIndex,roads:RoadIndex,p:Point,r:number){
 if(!inPolygon(...p,park.points)||edgeDistance(p,park.points)<r+.10||roads.clearance(...p,12)<r+.35)return false
 if(trees.some(t=>dist(p,[t[0],t[1]])<r+Math.max(.14,t[2]*.024)))return false
 // Check large clearances in several directions, avoiding dependence on the footprint bin's padding.
 for(let i=0;i<9;i++){
  const a=i*Math.PI/4,q:Point=i===8?p:[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r]
  if(index.blocked(...q,.20)||w.water.some(f=>inPolygon(...q,f.points))||w.parking.some(f=>inPolygon(...q,f.points)))return false
 }
 if(w.rails.some(line=>line.slice(1).some((b,i)=>distSegment(p[0],p[1],line[i],b)<r+2.0)))return false
 return Math.abs(ground(w.terrain,p[0]+1,p[1])-ground(w.terrain,p[0]-1,p[1]))<.95&&Math.abs(ground(w.terrain,p[0],p[1]+1)-ground(w.terrain,p[0],p[1]-1))<.95
}
type Valid=(p:Point,r:number)=>boolean
export function parkSegmentClear(a:Point,b:Point,valid:Valid,r:number){
 const n=Math.max(1,Math.ceil(dist(a,b)/.8))
 for(let i=0;i<=n;i++)if(!valid(mix(a,b,i/n),r))return false
 return true
}
/** Small bounded A* over the original polygon, simplified with line-of-sight. */
export function parkRoute(start:Point,goal:Point,pts:Point[],valid:Valid,r=1.02):Point[]|null{
 if(!valid(start,r)||!valid(goal,r))return null
 const clear=(a:Point,b:Point)=>parkSegmentClear(a,b,valid,r)
 if(clear(start,goal))return [start,goal]
 const step=2.5,minX=Math.min(...pts.map(p=>p[0])),minZ=Math.min(...pts.map(p=>p[1])),maxX=Math.max(...pts.map(p=>p[0])),maxZ=Math.max(...pts.map(p=>p[1]))
 const nx=Math.ceil((maxX-minX)/step)+1,nz=Math.ceil((maxZ-minZ)/step)+1
 if(nx*nz>60000)return null
 const point=(i:number):Point=>[minX+(i%nx)*step,minZ+Math.floor(i/nx)*step],id=(x:number,z:number)=>z*nx+x,cache=new Map<number,boolean>()
 const isValid=(i:number)=>{const v=cache.get(i);if(v!==undefined)return v;const b=valid(point(i),r);cache.set(i,b);return b}
 const nearby=(p:Point)=>{
  const x=Math.round((p[0]-minX)/step),z=Math.round((p[1]-minZ)/step),out:number[]=[]
  for(let a=Math.max(0,x-2);a<=Math.min(nx-1,x+2);a++)for(let b=Math.max(0,z-2);b<=Math.min(nz-1,z+2);b++){const k=id(a,b);if(isValid(k)&&clear(p,point(k)))out.push(k)}
  return out.sort((a,b)=>dist(p,point(a))-dist(p,point(b))||a-b)
 }
 const starts=nearby(start),ends=new Set(nearby(goal));if(!starts.length||!ends.size)return null
 const score=new Map<number,number>(),parent=new Map<number,number>(),open:{i:number;g:number;f:number}[]=[],closed=new Set<number>()
 for(const i of starts){const g=dist(start,point(i));score.set(i,g);open.push({i,g,f:g+dist(point(i),goal)})}
 let finish=-1
 for(let iterations=0;open.length&&iterations<14000;iterations++){
  open.sort((a,b)=>b.f-a.f||b.i-a.i);const {i,g}=open.pop()!;if(closed.has(i)||g!==score.get(i))continue
  closed.add(i);if(ends.has(i)){finish=i;break}
  const x=i%nx,z=Math.floor(i/nx)
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const u=x+dx,v=z+dz;if(u<0||u>=nx||v<0||v>=nz)continue
   const j=id(u,v);if(closed.has(j)||!isValid(j))continue
   const ng=g+Math.hypot(dx,dz)*step;if(ng>=(score.get(j)??Infinity)||!clear(point(i),point(j)))continue
   score.set(j,ng);parent.set(j,i);open.push({i:j,g:ng,f:ng+dist(point(j),goal)})
  }
 }
 if(finish<0)return null
 const route:Point[]=[goal];let k:number|undefined=finish;while(k!==undefined){route.push(point(k));k=parent.get(k)}route.push(start);route.reverse()
 const simple:Point[]=[start]
 for(let i=0;i<route.length-1;){let j=route.length-1;while(j>i+1&&!clear(route[i],route[j]))j--;simple.push(route[j]);i=j}
 return simple
}
export function planPublicSpace(w:Overview,park:Poly,trees:Tree[],index:SpatialIndex,roads:RoadIndex):ParkLayout{
 const out:ParkLayout={paths:[],nodes:[],visit:null},name=park.name??''
 if(!landscapedParks.includes(name)||park.points.length<3)return out
 const pts=park.points,xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),box=[Math.min(...xs)-5,Math.min(...zs)-5,Math.max(...xs)+5,Math.max(...zs)+5]
 const overlaps=(ps:Point[])=>Math.min(...ps.map(p=>p[0]))<=box[2]&&Math.max(...ps.map(p=>p[0]))>=box[0]&&Math.min(...ps.map(p=>p[1]))<=box[3]&&Math.max(...ps.map(p=>p[1]))>=box[1]
 const local={...w,water:w.water.filter(p=>overlaps(p.points)),parking:w.parking.filter(p=>overlaps(p.points)),rails:w.rails.filter(overlaps)}
 const nearby=trees.filter(t=>t[0]>=box[0]&&t[0]<=box[2]&&t[1]>=box[1]&&t[1]<=box[3])
 const valid:Valid=(p,r)=>safeParkPoint(local,park,nearby,index,roads,p,r),centre=center(pts),memorial=name==='Victoria Square'?w.landmarks.find(l=>l.kind==='cenotaph'):undefined,desired:Point=memorial?[memorial.x,memorial.z]:centre
 const radius=memorial?3.65:3.0
 const hubs=[desired];for(let d=3;d<46;d+=3)for(let i=0;i<12;i++)hubs.push([desired[0]+d*Math.cos(i*Math.PI/6),desired[1]+d*Math.sin(i*Math.PI/6)])
 const hub=hubs.find(p=>valid(p,radius+.2));if(!hub)return out
 const paved=name==='Victoria Square'||name==='Curry Park',width=paved?1.85:1.65,pad=width*.5+.10
 const sign=Math.sign(pts.reduce((s,a,i)=>{const b=pts[(i+1)%pts.length];return s+a[0]*b[1]-a[1]*b[0]},0))
 const gates:{p:Point;angle:number;score:number}[]=[]
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],l=dist(a,b);if(l<8)continue
  const nx=-(b[1]-a[1])/l*sign,nz=(b[0]-a[0])/l*sign
  for(const f of l>65?[.24,.5,.76]:[.5]){
   const p0=mix(a,b,f)
   for(const d of [2.6,4.2,6.4,9.5]){const p:Point=[p0[0]+nx*d,p0[1]+nz*d];if(!valid(p,pad)||dist(p,hub)<9)continue
    gates.push({p,angle:Math.atan2(p[1]-hub[1],p[0]-hub[0]),score:roads.distance(...p,100,true)+dist(p,hub)*.035});break
   }
  }
 }
 gates.sort((a,b)=>a.score-b.score||a.angle-b.angle)
 const selected:typeof gates=[]
 const routes:Point[][]=[]
 // The source shape and existing tree positions determine which gates actually connect.
 for(const gate of gates){if(selected.length>=4)break;if(selected.some(s=>angleGap(s.angle,gate.angle)<.88||dist(s.p,gate.p)<13))continue
  const r=parkRoute(gate.p,hub,pts,valid,pad);if(!r)continue;selected.push(gate);routes.push(r)
 }
 if(!routes.length)return out
 out.nodes.push({park:name,kind:'plaza',x:hub[0],z:hub[1],angle:0,radius})
 for(const r of routes)for(let i=1;i<r.length;i++){
  const a=r[i-1],b=r[i],n=Math.max(1,Math.ceil(dist(a,b)/18))
  for(let j=0;j<n;j++)out.paths.push({park:name,a:mix(a,b,j/n),b:mix(a,b,(j+1)/n),width,surface:paved?'paved':'gravel'})
 }
 const pathDistance=(p:Point)=>Math.min(...out.paths.map(s=>distSegment(...p,s.a,s.b)))
 const node=(kind:ParkNode['kind'],p:Point,angle:number,r:number)=>{
  if(!valid(p,r+.12)||pathDistance(p)<width/2+r+.35||dist(p,hub)<radius+r+.45||out.nodes.some(v=>dist(p,[v.x,v.z])<r+v.radius+.75))return false
  out.nodes.push({park:name,kind,x:p[0],z:p[1],angle,radius:r});return true
 }
 for(const r of routes){
  let placed=0
  for(let i=1;i<r.length&&placed<2;i++){const a=r[i-1],b=r[i],l=dist(a,b);if(l<8)continue
   const ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l
   for(const f of [.43,.68]){const p=mix(a,b,f);if(dist(p,hub)<9)continue
    const rand=seeded(featureSeed(...p,7421)),side=rand()<.5?1:-1
    for(const s of [side,-side]){const q:Point=[p[0]-uz*s*2.65,p[1]+ux*s*2.65],ry=Math.atan2(-uz,ux)+(s===1?Math.PI:0)
     if(node('bench',q,ry,1.03)){placed++;node('bin',[q[0]+ux*2.28,q[1]+uz*2.28],ry,.34);break}}
    if(placed>=2)break
   }
  }
 }
 for(let i=0;i<9;i++){const a=i*Math.PI*2/9,r=radius+(paved?3.40:4.35),p:Point=[hub[0]+Math.cos(a)*r,hub[1]+Math.sin(a)*r];if(out.nodes.filter(n=>n.kind==='bed').length<5)node('bed',p,a,paved?.9:1.10)}
 const gate=selected[0].p,t=dist(gate,hub)||1,dx=(hub[0]-gate[0])/t,dz=(hub[1]-gate[1])/t
 for(const s of [1,-1])if(node('sign',[gate[0]+dx*3-dz*s*2.05,gate[1]+dz*3+dx*s*2.05],Math.atan2(-dx,-dz),.78))break
 // Viewpoint is on a validated path, facing toward the hub. Avoid the immediate boundary.
 const path=routes[0];let view=path[0],remaining=14
 for(let i=path.length-1;i>0;i--){const a=path[i],b=path[i-1],l=dist(a,b);if(l>=remaining){view=mix(a,b,remaining/l);break}remaining-=l}
 if(dist(view,hub)<6)view=path[0]
 out.visit={name,point:view,focus:hub}
 return out
}
type V=[number,number,number]
type Item={p:V;s:V;ry:number;c:number}
function instances(name:string,geo:T.BufferGeometry,mat:T.Material,items:Item[],shadow=false){
 if(!items.length){geo.dispose();return null}
 const mesh=new T.InstancedMesh(geo,mat,items.length),o=new T.Object3D()
 items.forEach((p,i)=>{o.position.set(...p.p);o.scale.set(...p.s);o.rotation.y=p.ry;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(p.c))})
 mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;return mesh
}
/** Tile-local construction: global inferred paths are split once in the exporter. */
export function buildPublicSpaces(w:Overview,tile:TilePayload,lod:Lod,materials:ReturnType<typeof makeMaterials>){
 const group=new T.Group();group.name='public-space-detail'
 if(lod==='far'||!(tile.parkPaths?.length||tile.parkNodes?.length))return group
 const near=lod==='near',g=(x:number,z:number)=>ground(w.terrain,x,z),paths=tile.parkPaths??[],nodes=tile.parkNodes??[],obstacles:Obstacle[]=[],boxes:Item[]=[],cyl:Item[]=[],greens:Item[]=[],flowers:Item[]=[],signs:ParkNode[]=[]
 const batches={paved:[] as number[],gravel:[] as number[],border:[] as number[],soil:[] as number[],joints:[] as number[]}
 const at=(p:Point,offset:number):V=>[p[0],g(...p)+offset,p[1]]
 const quad=(list:number[],a:Point,b:Point,c:Point,d:Point,offset:number)=>{for(const p of [a,b,c,a,c,d])list.push(...at(p,offset))}
 const disk=(list:number[],p:Point,r:number,y:number,n=20)=>{for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;list.push(...at(p,y),...at([p[0]+r*Math.cos(b),p[1]+r*Math.sin(b)],y),...at([p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)],y))}}
 function strip(list:number[],a:Point,b:Point,width:number,offset:number){
  const l=dist(a,b);if(l<.02)return;const nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,n=Math.max(1,Math.ceil(l/1.25))
  const off=(p:Point,s:number):Point=>[p[0]+nx*s*width*.5,p[1]+nz*s*width*.5]
  for(let i=0;i<n;i++){const p=mix(a,b,i/n),q=mix(a,b,(i+1)/n);quad(list,off(p,-1),off(p,1),off(q,1),off(q,-1),offset)}
 }
 for(const p of paths){
  strip(batches.border,p.a,p.b,p.width+.13,.108);disk(batches.border,p.a,(p.width+.13)/2,.108,12);disk(batches.border,p.b,(p.width+.13)/2,.108,12)
  strip(batches[p.surface],p.a,p.b,p.width,.126);disk(batches[p.surface],p.a,p.width*.5,.126,12);disk(batches[p.surface],p.b,p.width*.5,.126,12)
  if(near&&p.surface==='paved'){const l=dist(p.a,p.b),dx=(p.b[0]-p.a[0])/l,dz=(p.b[1]-p.a[1])/l
   for(let s=2.6;s<l-.2;s+=2.6){const q=mix(p.a,p.b,s/l),a:Point=[q[0]-dz*(p.width*.5-.06),q[1]+dx*(p.width*.5-.06)],b:Point=[q[0]+dz*(p.width*.5-.06),q[1]-dx*(p.width*.5-.06)];strip(batches.joints,a,b,.022,.131)}}
 }
 for(const n of nodes){
  const y=g(n.x,n.z),p:Point=[n.x,n.z],at=(u:number,h:number,d:number):V=>[n.x+Math.cos(n.angle)*u+Math.sin(n.angle)*d,y+h,n.z-Math.sin(n.angle)*u+Math.cos(n.angle)*d]
  const box=(u:number,h:number,d:number,w:number,Y:number,D:number,c:number)=>boxes.push({p:at(u,h,d),s:[w,Y,D],ry:n.angle,c})
  if(n.kind==='plaza'){
   disk(batches.border,p,n.radius+.08,.137,36);disk(batches.paved,p,n.radius,.151,36);continue
  }
  if(n.kind==='bench'){
   for(const u of [-.73,.73]){box(u,.23,0,.09,.46,.52,0x585d56);box(u,.63,-.23,.08,.54,.08,0x585d56)}
   for(let i=0;i<(near?5:2);i++){const z=near?-.22+i*.112:-.15+i*.29;box(0,.48,z,1.78,.07,near?.098:.26,0x8f7857)}
   for(let i=0;i<(near?3:1);i++)box(0,near?.67+i*.10:.76,-.26,1.78,near?.073:.24,.067,0x8b7657)
   if(near)for(const u of [-.86,.86]){box(u,.64,.02,.09,.07,.5,0x535e56);box(u,.56,.14,.075,.17,.075,0x535e56)}
   obstacles.push({x:n.x,z:n.z,halfX:.89,halfZ:.33,angle:n.angle})
  }else if(n.kind==='bin'){
   cyl.push({p:[n.x,y+.40,n.z],s:[.28,.8,.28],ry:0,c:0x55645a},{p:[n.x,y+.81,n.z],s:[.33,.10,.33],ry:0,c:0x62675e});obstacles.push({x:n.x,z:n.z,r:.31})
  }else if(n.kind==='bed'){
   disk(batches.border,p,n.radius+.055,.12,20);disk(batches.soil,p,n.radius-.08,.135,20)
   const r=seeded(featureSeed(n.x,n.z,339)),count=near?8:4
   for(let i=0;i<count;i++){const a=i*2.399,rad=n.radius*(.22+r()*.44),x=n.x+Math.cos(a)*rad,z=n.z+Math.sin(a)*rad,h=.23+r()*.24
    greens.push({p:[x,g(x,z)+h*.55+.13,z],s:[.25+r()*.20,h,.25+r()*.17],ry:a,c:[0x61744c,0x728453,0x80915b][Math.floor(r()*3)]})
    if(near&&i%2===0)for(let j=0;j<3;j++){const f=a+j*2.1;flowers.push({p:[x+Math.cos(f)*.14,g(x,z)+h*.88+.20,z+Math.sin(f)*.14],s:[.075,.06,.075],ry:0,c:[0xb18c5e,0xb09a6a,0xa58d9d,0xd4c7a6][Math.floor(r()*4)]})}
   }
  }else if(n.kind==='sign'){
   for(const u of [-.46,.46])box(u,.70,0,.10,1.40,.10,0x677265)
   box(0,1.25,0,1.38,.48,.10,0x40574b);signs.push(n);obstacles.push({x:n.x,z:n.z,halfX:.74,halfZ:.15,angle:n.angle})
  }
 }
 const plain=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.98,color:0x8b8574}),soil=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1,color:0x685744}),joint=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1,color:0x8e8c80})
 const mesh=(list:number[],name:string,mat:T.Material)=>{if(!list.length)return;const geo=new T.BufferGeometry(),uv:number[]=[];for(let i=0;i<list.length;i+=3)uv.push(list[i]/2,list[i+2]/2);geo.setAttribute('position',new T.Float32BufferAttribute(list,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();const m=new T.Mesh(geo,mat);m.name=name;m.receiveShadow=true;group.add(m)}
 mesh(batches.border,'park-path-edging',plain);mesh(batches.paved,'park-paved-paths',materials.concrete);mesh(batches.gravel,'park-gravel-paths',materials.gravel);mesh(batches.soil,'park-planting-beds',soil);mesh(batches.joints,'park-path-joints',joint)
 const shared=new T.MeshStandardMaterial({roughness:.91}),plant=new T.MeshStandardMaterial({roughness:.95,flatShading:true})
 for(const m of [instances('park-furniture',new T.BoxGeometry(),shared,boxes,near),instances('park-litter-bins',new T.CylinderGeometry(1,1,1,10),shared,cyl,near),instances('park-greens',new T.IcosahedronGeometry(1,0),plant,greens),instances('park-flowers',new T.IcosahedronGeometry(1,0),plant,flowers)])if(m)group.add(m)
 if(near&&signs.length){
  const canvas=typeof document==='undefined'?null:document.createElement('canvas')
  if(canvas){canvas.width=512;canvas.height=128*signs.length;const ctx=canvas.getContext('2d');if(ctx){
   const pos:number[]=[],uv:number[]=[]
   signs.forEach((s,i)=>{ctx.fillStyle='#40574b';ctx.fillRect(0,i*128,512,128);ctx.strokeStyle='#d4ccae';ctx.lineWidth=3;ctx.strokeRect(6,i*128+6,500,116);ctx.fillStyle='#f6e9cd';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 40px Georgia';ctx.fillText(s.park,256,i*128+64,486)
    const y=g(s.x,s.z)+1.03,a=(u:number,h:number)=>[s.x+Math.cos(s.angle)*u+Math.sin(s.angle)*.056,y+h,s.z-Math.sin(s.angle)*u+Math.cos(s.angle)*.056]
    const v0=1-(i+1)/signs.length,v1=1-i/signs.length
    for(const [u,h,tx,ty] of [[-.68,0,0,v0],[.68,0,1,v0],[.68,.44,1,v1],[-.68,0,0,v0],[.68,.44,1,v1],[-.68,.44,0,v1]]){pos.push(...a(u,h));uv.push(tx,ty)}
   })
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const mat=new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,roughness:.9});mat.userData.tileTexture=tex;const m=new T.Mesh(geo,mat);m.name='park-name-plaques';group.add(m)
  }}
 }
 for(const m of [plain,soil,joint,shared,plant])if(!group.children.some(o=>o instanceof T.Mesh&&o.material===m))m.dispose()
 group.userData.obstacles=obstacles
 return group
}
