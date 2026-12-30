import * as T from 'three'
import {ground,seeded,type Overview,type Point,RoadIndex} from './world.ts'
import {terrainFacets} from './infrastructure.ts'
import {featureLength,featurePoint,isDrive,plotsInCell,yardObstacle,type YardFeature} from './residential-blocks.ts'
import type {Lod,TilePayload} from './tiles.ts'
import type {makeMaterials} from './materials.ts'
import type {Obstacle} from './collision.ts'
type V=[number,number,number]
type Item={p:V;s:V;ry:number;color:number;q?:T.Quaternion}
type Data={p:number[];uv:number[];c:number[]}
/** Road apron rises from yard level to the existing pedestrian surface, then meets the road shoulder. */
export function yardHeight(f:YardFeature,clearance:number){
 if(isDrive(f.kind)){
  if(clearance<.55)return .257+.041*Math.max(0,clearance)/.55
  if(clearance<=1.6)return .298
  return .11+.188*Math.max(0,1-(clearance-1.6)/1.6)
 }
 if(f.kind==='walk')return .105+.184*Math.max(0,1-Math.max(0,clearance-1.4)/1.2)
 return f.kind==='lawn'?.031:.065
}
/** Bounded, shared-material ground surfaces and two instanced prop batches per sector. */
export function buildResidentialYards(w:Overview,tile:TilePayload,lod:Lod,materials:ReturnType<typeof makeMaterials>,roads:RoadIndex,mobile=false){
 const group=new T.Group();group.name='residential-block-detail';const obstacles:Obstacle[]=[],exclusions:Obstacle[]=[]
 group.userData.obstacles=obstacles;group.userData.exclusions=exclusions
 if(lod==='far')return group
 const plots=plotsInCell(w,tile.cellBounds),near=lod==='near',surfaces=new Map<string,Data>(),boxes:Item[]=[],plants:Item[]=[],blossoms:Item[]=[]
 const g=(p:Point)=>ground(w.terrain,...p)
 for(const plot of plots)for(const f of plot.features){
  const l=featureLength(f),angle=Math.atan2(f.a[1]-f.b[1],f.b[0]-f.a[0]),r=seeded(f.seed)
  exclusions.push(yardObstacle(f))
  if(f.kind==='picket'||f.kind==='hedge'||f.kind==='bed')obstacles.push(yardObstacle(f))
  const at=(t:number,u=0)=>featurePoint(f,t,u),item=(items:Item[],t:number,u:number,h:number,size:V,color:number)=>{
   const p=at(t,u);items.push({p:[p[0],g(p)+h,p[1]],s:size,ry:angle,color})
  }
  if(f.kind==='picket'){
   const color=f.seed%4===0?0xc3b49b:0xe4dfcd,sections=Math.max(1,Math.ceil(l/1.75))
   for(let n=0;n<=sections;n++)item(boxes,n/sections,0,.48,[.13,.96,.15],color)
   for(let n=0;n<sections;n++)for(const h of [.27,.60]){
    const a=at(n/sections),b=at((n+1)/sections),v=new T.Vector3(b[0]-a[0],g(b)-g(a),b[1]-a[1])
    boxes.push({p:[(a[0]+b[0])/2,(g(a)+g(b))/2+h,(a[1]+b[1])/2],s:[v.length(),.085,.085],ry:angle,color,q:new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),v.normalize())})
   }
   const count=Math.max(2,Math.floor(l/(near?.24:.55)))
   for(let n=1;n<count;n++)item(boxes,n/count,0,.44,[near?.105:.17,.88,.058],color)
   continue
  }
  if(f.kind==='hedge'){
   const n=Math.max(2,Math.ceil(l/(near?.56:.9)))
   for(let j=0;j<n;j++){const t=(j+.5)/n,h=.35+r()*.09;item(plants,t,0,h,[.47,h+.12,.43],0x5c7844)
    if(near)item(plants,t,(r()-.5)*.22,h+.16,[.31,.29,.34],0x7b9256)}
   continue
  }
  const mat=f.kind==='walk'?'sidewalk':f.kind==='bed'?'yardMulch':f.kind==='lawn'?'grass':f.kind
  let data=surfaces.get(mat);if(!data){data={p:[],uv:[],c:[]};surfaces.set(mat,data)}
  const n=Math.max(1,Math.ceil(l/(near?1.25:2.5))),bands=f.kind==='lawn'?Math.max(2,Math.ceil(f.width/1.1)):isDrive(f.kind)?3:1
  const dx=(f.b[0]-f.a[0])/l,dz=(f.b[1]-f.a[1])/l
  for(let i=0;i<n;i++)for(let j=0;j<bands;j++){
   const p=at(i/n,f.width*(j/bands-.5)),q=at((i+1)/n,f.width*(j/bands-.5)),s=at((i+1)/n,f.width*((j+1)/bands-.5)),v=at(i/n,f.width*((j+1)/bands-.5))
   for(const tr of [[p,q,s],[p,s,v]] as [Point,Point,Point][])for(const facet of terrainFacets(w.terrain,tr))for(const pt of facet){
    const along=(pt[0]-f.a[0])*dx+(pt[1]-f.a[1])*dz,across=-(pt[0]-f.a[0])*dz+(pt[1]-f.a[1])*dx
    const clear=isDrive(f.kind)||f.kind==='walk'?roads.clearance(...pt,20):9
    data.p.push(pt[0],g(pt)+yardHeight(f,clear),pt[1])
    data.uv.push(across/(f.kind==='walk'?1.05:f.kind==='bed'?1.25:2.5),along/(f.kind==='walk'?1.45:f.kind==='bed'?1.25:2.5))
    const tone=f.kind==='lawn'?(j%2?.92:1.04):f.kind==='asphalt'?(j===1?.78:.94):1
    data.c.push(tone,tone,tone)
   }
  }
  if(f.kind==='bed'){
   // Stone edging and varied layered evergreen/perennial plants, all authored and deterministic.
   if(near){for(let i=0;i<Math.ceil(l/.38);i++)for(const side of [-1,1])item(boxes,(i+.5)/Math.ceil(l/.38),side*(f.width/2-.09),.09,[.34,.16,.17],f.seed%2?0x92877b:0xc2b19b)}
   const n=Math.max(2,Math.ceil(l/(near?.58:1.10))),palette=[0xd6a6ad,0xe6d7af,0xcba16e,0xae8aaf]
   for(let i=0;i<n;i++){
    const t=(i+.5)/n,u=(r()-.5)*f.width*.26,h=.21+r()*.27
    item(plants,t,u,h*.72,[.28+r()*.13,h,.29+r()*.13],i%2?0x607c48:0x829b55)
    if(near)for(let j=0;j<3;j++)item(blossoms,t+(r()-.5)*.12,u+(r()-.5)*.34,h*1.55,[.075,.065,.075],palette[f.seed%4])
   }
  }
 }
 for(const [key,data] of surfaces){
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(data.p,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));geometry.setAttribute('color',new T.Float32BufferAttribute(data.c,3));geometry.computeVertexNormals();geometry.computeBoundingSphere()
  const mesh=new T.Mesh(geometry,materials[key as keyof typeof materials]??materials.streetWear??materials.concrete);mesh.name='yard-surface-'+key;mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh)
 }
 const add=(name:string,geometry:T.BufferGeometry,items:Item[],shadow:boolean)=>{
  if(!items.length){geometry.dispose();return}
  const mat=new T.MeshStandardMaterial({roughness:.94,flatShading:false}),mesh=new T.InstancedMesh(geometry,mat,items.length),o=new T.Object3D()
  items.forEach((v,i)=>{o.position.set(...v.p);o.scale.set(...v.s);o.rotation.set(0,v.ry,0);if(v.q)o.quaternion.copy(v.q);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(v.color))})
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;group.add(mesh)
 }
 add('yard-painted-fence-and-edging',new T.BoxGeometry(1,1,1),boxes,near&&!mobile)
 add('yard-layered-shrubs',new T.IcosahedronGeometry(1,near&&!mobile?1:0),plants,false)
 add('yard-flowering-perennials',new T.IcosahedronGeometry(1,0),blossoms,false)
 group.userData.plotCount=plots.length
 return group
}
