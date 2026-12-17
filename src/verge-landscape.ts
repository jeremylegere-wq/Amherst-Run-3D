import * as T from 'three'
import {ground,featureSeed,seeded,inPolygon,distSegment,SpatialIndex,RoadIndex,type Overview} from './world.ts'
import type {TilePayload,Lod} from './tiles.ts'
import {woodlandAt} from './landscape.ts'
import {overlaps,type Obstacle} from './collision.ts'
type Accent={x:number;z:number;radius:number;kind:'shrub'|'meadow'|'grass'|'stone';seed:number}
export function planVerge(w:Overview,tile:TilePayload,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]){
 const out:Accent[]=[],b=tile.cellBounds;if(!b||!tile.roads?.length)return out
 // Global grid alignment keeps placement independent of the order tiles are loaded.
 for(let x=Math.ceil(b[0]/8)*8;x<b[2];x+=8)for(let z=Math.ceil(b[1]/8)*8;z<b[3];z+=8){
  const seed=featureSeed(x,z,8831),r=seeded(seed),px=x+(r()-.5)*5,pz=z+(r()-.5)*5,roll=r(),kind:Accent['kind']=roll<.18?'shrub':roll<.22?'stone':roll<.48?'meadow':'grass',radius=kind==='shrub'?.55+r()*.32:kind==='stone'?.20+r()*.21:.35+r()*.25
  if(px<b[0]+1||px>b[2]-1||pz<b[1]+1||pz>b[3]-1||r()>.65||woodlandAt(w.terrain,px,pz))continue
  const c=roads.clearance(px,pz,18);if(c<2.4+radius||c>(Math.hypot(px,pz)>1800?12:9.5)||index.blocked(px,pz,radius+1.1))continue
  // Do not decorate a surveyed park, car park, water surface, rail bed or tree trunk.
  if([...(tile.parks??[]),...(tile.parking??[]),...(tile.water??[])].some(p=>inPolygon(px,pz,p.points)||p.points.some((a,i)=>distSegment(px,pz,a,p.points[(i+1)%p.points.length])<radius+.3)))continue
  if((tile.rails??[]).some(l=>l.slice(1).some((q,i)=>distSegment(px,pz,l[i],q)<radius+2.2))||tile.trees.some(t=>Math.hypot(t[0]-px,t[1]-pz)<radius+.6)||props.some(p=>overlaps(p,px,pz,radius+.3)))continue
  out.push({x:px,z:pz,radius,kind,seed})
 }
 return out.sort((a,b)=>(a.seed>>>0)-(b.seed>>>0)).slice(0,135)
}
export function buildVerge(w:Overview,tile:TilePayload,lod:Lod,index:SpatialIndex,roads:RoadIndex,props:Obstacle[]=[]){
 const group=new T.Group();group.name='verge-landscape';if(lod==='far')return group
 const near=lod==='near',plan=planVerge(w,tile,index,roads,props)
 type Item={p:[number,number,number];s:[number,number,number];ry:number;c:number}
 const shrubs:Item[]=[],meadow:Item[]=[],flowers:Item[]=[],stones:Item[]=[]
 for(const p of plan){const r=seeded(p.seed)
  if(p.kind==='shrub'){for(let i=0;i<(near?4:2);i++){const a=i*2.399+r(),d=p.radius*.42,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d,h=.38+r()*.28;shrubs.push({p:[x,ground(w.terrain,x,z)+h*.55,z],s:[p.radius*.61,h,p.radius*.60],ry:a,c:[0x687d50,0x748451,0x82905a][Math.floor(r()*3)]})}}
  else if(p.kind==='stone'){const y=ground(w.terrain,p.x,p.z);if(near)stones.push({p:[p.x,y+.065,p.z],s:[p.radius*.75,.11,p.radius*.56],ry:r()*6.28,c:r()<.5?0x8c8a7b:0x9b9585})}
  else {const y=ground(w.terrain,p.x,p.z);meadow.push({p:[p.x,y+.035,p.z],s:[p.radius,(p.kind==='grass'?.24:.36)+r()*.23,p.radius],ry:r()*6.28,c:[0x879653,0x9da064,0x92965e][Math.floor(r()*3)]})
   if(near&&p.kind==='meadow'&&r()<.22)for(let i=0;i<3;i++){const a=i*2.399,x=p.x+Math.cos(a)*.1,z=p.z+Math.sin(a)*.1;flowers.push({p:[x,y+.27+r()*.10,z],s:[.045,.045,.045],ry:a,c:r()<.5?0xd5bd82:0xb1a3b0})}}
 }
 const add=(name:string,geo:T.BufferGeometry,items:Item[])=>{if(!items.length){geo.dispose();return}const mat=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide,flatShading:true}),mesh=new T.InstancedMesh(geo,mat,items.length),o=new T.Object3D();items.forEach((p,i)=>{o.position.set(...p.p);o.scale.set(...p.s);o.rotation.y=p.ry;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(p.c))});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name=name;group.add(mesh)}
 const blade=new T.BufferGeometry(),pos:number[]=[];for(let i=0;i<(near?9:4);i++){const a=i*2.399,x=Math.cos(a)*.16,z=Math.sin(a)*.16;pos.push(x-.07*Math.sin(a),0,z+.07*Math.cos(a),x+.07*Math.sin(a),0,z-.07*Math.cos(a),x*2.7,.65+(i%3)*.14,z*2.7)}blade.setAttribute('position',new T.Float32BufferAttribute(pos,3));blade.computeVertexNormals()
 add('verge-shrub-clusters',new T.IcosahedronGeometry(1,1),shrubs);add('verge-meadow-blades',blade,meadow);add('verge-wildflowers',new T.IcosahedronGeometry(1,0),flowers);add('verge-stones',new T.IcosahedronGeometry(1,0),stones);return group
}

