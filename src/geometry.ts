import {armouryMass} from './historic-downtown.ts'
import {commercialAtlasEligible,commercialWindowPlan} from './commercial-facades.ts'
import {NATURAL_FORMS,naturalTree,naturalCanopyGeometry,naturalWoodGeometry} from './natural-trees.ts'
import type {TreeForm} from './vegetation.ts'
import {buildResidentialYards} from './yard-render.ts'
import {plotFor,drivewayMouth,yardPlacementIndex} from './residential-blocks.ts'
import {signatureFor,signatureHouse,signatureRoof,signatureDormers,signatureTurret,signaturePorch,signatureOpenings,frontFrame} from './signature-residences.ts'
import {treeImpostorGeometry,type Occluder} from './mobile-performance.ts'
import {bayPlan,gardenPlan} from './residential-craft.ts'
import {foliageShell,mobileCrownGeometry} from './fidelity-foliage.ts'
import {shopPlan,shopOpenings,atlasUV,SHOP_GLASS_ATLAS,SHOP_SIGN_ATLAS} from './storefront.ts'
import {wallBands} from './material-craft.ts'
import {houseDesign,houseOpenings,windowCell,doorCell,porchPlan,atticWindow} from './house-design.ts'
import {HOUSE_GLASS_ATLAS} from './storefront-art.ts'
import {blendDistrictTint,districtAt} from './districts.ts'
import {townscapePlan,roofAxes,roofTextureUV,interpretedRoof,roofStamps,eaveTrim,townscapeOpenings,canopyPlan,facadeBlocks} from './townscape.ts'
import {buildFrontages} from './frontages.ts'
import * as T from 'three'
import {type World,type Overview,type Building,type Tree,type Point,ground,center,SpatialIndex,seeded,featureSeed,renderableTree,distSegment,inPolygon,streetEdge,RoadIndex} from './world.ts'
import type {makeMaterials} from './materials.ts'
import {Heritage,profileFor,landmarkMassing} from './heritage.ts'
import {footprintRoof} from './landmark-roofs.ts'
import {facadeCraft} from './streetcraft.ts'
import type {Lod,TilePayload} from './tiles.ts'
import {architectureFor,facingEdge,facadeOpenings,entrancePath,serviceApproach} from './architecture.ts'
import {landscapeTint,woodlandAt} from './landscape.ts'
import {buildStreetscape} from './streetscape.ts'
import {buildCrossings,crossingsFor,railClear} from './railway.ts'
import {buildInfrastructure,terrainFacets,terrainPolygonFacets} from './infrastructure.ts'
import type {Obstacle} from './collision.ts'
import {buildShoreline} from './shoreline.ts'
import {buildPlaceLabels,planPlaceLabels} from './place-labels.ts'
import {buildPublicSpaces} from './public-spaces.ts'
import {buildRoadMarks} from './road-marks.ts'
import {buildVerge} from './verge-landscape.ts'
import {roadSurface,roadBands,pavementTint,sidewalkUV,planStreetWear,streetWearTriangles} from './street-surfaces.ts'
import {planTree,CROWN_ENVELOPE} from './vegetation.ts'
import {buildForestFloor} from './forest-floor.ts'
type V=[number,number,number]
class Batch {
 p:number[]=[];uv:number[]=[];colors:number[]=[]
 tri(a:V,b:V,c:V,uv:Point[],col:T.Color){for(const [i,v] of [a,b,c].entries()){this.p.push(...v);this.uv.push(...uv[i]);this.colors.push(col.r,col.g,col.b)}}
 quad(a:V,b:V,c:V,d:V,uv:Point[],col:T.Color){this.tri(a,b,c,[uv[0],uv[1],uv[2]],col);this.tri(a,c,d,[uv[0],uv[2],uv[3]],col)}
 shaded(v:V[],uv:Point[],colors:[number,number,number][]){for(const i of [0,1,2,0,2,3]){this.p.push(...v[i]);this.uv.push(...uv[i]);this.colors.push(...colors[i])}}
 mesh(mat:T.Material){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.computeVertexNormals();g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.receiveShadow=true;m.castShadow=true;return m}
}
type Inst={p:V;s:V;ry?:number;q?:T.Quaternion;color?:T.Color}
function instances(g:T.BufferGeometry,mat:T.Material,list:Inst[],shadow=true){const mesh=new T.InstancedMesh(g,mat,list.length),dummy=new T.Object3D();list.forEach((v,i)=>{dummy.position.set(...v.p);dummy.scale.set(...v.s);dummy.rotation.set(0,v.ry||0,0);if(v.q)dummy.quaternion.copy(v.q);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(v.color)mesh.setColorAt(i,v.color)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=shadow;mesh.receiveShadow=true;return mesh}
const white=new T.Color(0xffffff),flatUV=(p:V,scale=3):Point=>[p[0]/scale,p[2]/scale]
function triangulate(p:Point[]){return T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(...a)),[])}
function subdivide(a:Point,b:Point,max:number):Point[]{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/max));return Array.from({length:n+1},(_,i)=>[T.MathUtils.lerp(a[0],b[0],i/n),T.MathUtils.lerp(a[1],b[1],i/n)])}
type Materials=ReturnType<typeof makeMaterials>
const roadIndexes=new WeakMap<Overview,RoadIndex>()
function roadIndexFor(w:Overview){let r=roadIndexes.get(w);if(!r){r=new RoadIndex(w.roads);roadIndexes.set(w,r)}return r}
type Parts={base:boolean; buildings:Building[];trees:Tree[];lod:Lod;tile?:TilePayload;monument?:boolean;mobile?:boolean}
function construct(w:Overview,materials:Materials,index:SpatialIndex,parts:Parts){
 const g=(x:number,z:number)=>ground(w.terrain,x,z),lod=parts.lod,regional=w.version===2,roadIndex=regional?roadIndexFor(w):undefined
 const occluders:Occluder[]=[];const mobile=!!parts.mobile
 const layer=new T.Group(),obstacles:Obstacle[]=[],local=parts.tile,roads=local?.roads??w.roads,rails=local?.rails??w.rails,crossings=regional?crossingsFor(w):[]
 if(parts.base){
 const [x0,z0,x1,z1]=local?.cellBounds??w.bounds,step=local?.cellBounds?w.terrain.step:5
 const plane=new T.PlaneGeometry(x1-x0,z1-z0,Math.round((x1-x0)/step),Math.round((z1-z0)/step));plane.rotateX(-Math.PI/2)
 const pos=plane.attributes.position,uv=plane.attributes.uv,normals=plane.attributes.normal,terrainColors:number[]=[],cols=Math.round((x1-x0)/step)+1
 for(let i=0;i<pos.count;i++){const x=local?.cellBounds?x0+(i%cols)*step:pos.getX(i)+(x0+x1)/2,z=local?.cellBounds?z0+Math.floor(i/cols)*step:pos.getZ(i)+(z0+z1)/2;pos.setXYZ(i,x,g(x,z),z);uv.setXY(i,x/5,z/5);const tint=.90+.05*Math.sin(x*.037+Math.cos(z*.026))+.04*Math.cos(z*.061+x*.019)+.04*Math.sin((x-z)*.011)+.055*Math.sin(x*.0023+z*.002)*Math.cos(z*.0041-x*.001);const t=w.terrain,ix=Math.round((x-t.x)/t.step),iz=Math.round((z-t.z)/t.step),wood=t.woodland?.[iz*t.nx+ix]??0;terrainColors.push(...(regional?blendDistrictTint(landscapeTint(t,x,z),w.districtField,x,z):[tint*(wood?.63:1),tint*(wood?.79:1),tint*(wood?.63:.99)]));if(local?.cellBounds){const n=new T.Vector3(g(x-step,z)-g(x+step,z),step*2,g(x,z-step)-g(x,z+step)).normalize();normals.setXYZ(i,n.x,n.y,n.z)}}
 plane.setAttribute('color',new T.Float32BufferAttribute(terrainColors,3))
 if(!local?.cellBounds)plane.computeVertexNormals();const terrain=new T.Mesh(plane,materials.grass);terrain.name="terrain";terrain.receiveShadow=true;layer.add(terrain)
 }
 const batches={asphalt:new Batch(),sidewalk:new Batch(),curb:new Batch(),streetWear:new Batch(),concrete:new Batch(),gravel:new Batch(),park:new Batch(),water:new Batch(),yellow:new Batch(),white:new Batch(),rail:new Batch(),sandstone:new Batch(),brick:new Batch(),siding:new Batch(),stucco:new Batch(),metalSiding:new Batch(),roof:new Batch(),roofMetal:new Batch(),roofMembrane:new Batch(),displayGlass:new Batch(),glass:new Batch(),litGlass:new Batch(),door:new Batch()}
 function surface(batch:Batch,p:Point[],offset:number,scale=4){
  function triangle(a:Point,b:Point,c:Point,depth=0){if(local?.cellBounds&&depth<7){const lengths=[Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(b[0]-c[0],b[1]-c[1]),Math.hypot(c[0]-a[0],c[1]-a[1])],i=lengths.indexOf(Math.max(...lengths));if(lengths[i]>18){const u=[a,b,c][i],v=[a,b,c][(i+1)%3],w=[a,b,c][(i+2)%3],m:Point=[(u[0]+v[0])/2,(u[1]+v[1])/2];triangle(u,m,w,depth+1);triangle(m,v,w,depth+1);return}}
   const v=[a,b,c].map(p=>[p[0],g(...p)+offset,p[1]] as V);batch.tri(v[0],v[1],v[2],v.map(p=>flatUV(p,scale)),white)}
  for(const v of triangulate(p))triangle(p[v[0]],p[v[1]],p[v[2]])}
 if(parts.base){for(const p of (local?.parks??w.parks))surface(batches.park,p.points,.06)
 for(const p of (local?.parking??w.parking))surface(batches.asphalt,p.points,.085)
 for(const p of (local?.water??w.water))surface(batches.water,p.points,.12)}
 const lamps:Inst[]=[],lampHeads:Inst[]=[],yardClear=yardPlacementIndex(w)
 // Clip transport surfaces along actual DEM facets; a sampled road triangle otherwise
 // cuts through the terrain when it spans a steep change of slope.
 function emitTransport(batch:Batch,facets:[Point,Point,Point][],off:number,uvFn:(p:V)=>Point,color?:(p:V)=>[number,number,number]){
  for(const f of facets){const v=f.map(p=>[p[0],g(...p)+off,p[1]] as V) as [V,V,V];if(color){for(const q of v){batch.p.push(...q);batch.uv.push(...uvFn(q));batch.colors.push(...color(q))}}else batch.tri(...v,v.map(p=>uvFn(p)),white)}
 }
 function transportTri(batch:Batch,a:V,b:V,c:V,off:number,uvFn:(p:V)=>Point,color?:(p:V)=>[number,number,number]){
  const tri:[[number,number],[number,number],[number,number]]=[[a[0],a[2]],[b[0],b[2]],[c[0],c[2]]]
  emitTransport(batch,regional&&local?.cellBounds?terrainFacets(w.terrain,tri):[tri],off,uvFn,color)
 }
 function transportPolygon(batch:Batch,poly:Point[],off:number,uvFn:(p:V)=>Point,color?:(p:V)=>[number,number,number]){
  emitTransport(batch,terrainPolygonFacets(w.terrain,poly),off,uvFn,color)
 }
 const compactTransport=mobile&&regional&&!!local?.cellBounds
 // Mobile sends whole convex ribbons to the DEM clipper; desktop retains detailed sampling.
 function strip(batch:Batch,a:Point,b:Point,width:number,off:number,shift=0,uvFn=(p:V)=>flatUV(p,3)){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.03)return;const nx=-(b[1]-a[1])/d,nz=(b[0]-a[0])/d
  if(compactTransport){const at=(p:Point,q:number):Point=>[p[0]+nx*(q+shift),p[1]+nz*(q+shift)];transportPolygon(batch,[at(a,-width/2),at(a,width/2),at(b,width/2),at(b,-width/2)],off,uvFn);return}
  const ps=subdivide(a,b,mobile&&lod!=='near'?5.6:2.8);let last:V[]|null=null
  for(const p of ps){const row=[-width/2+shift,width/2+shift].map(q=>{const x=p[0]+nx*q,z=p[1]+nz*q;return [x,g(x,z)+off,z] as V});if(last){const v=[last[0],last[1],row[1],row[0]];transportTri(batch,v[0],v[1],v[2],off,uvFn);transportTri(batch,v[0],v[2],v[3],off,uvFn)}last=row}
 }
 function disk(batch:Batch,p:Point,radius:number,off:number){
  if(compactTransport){transportPolygon(batch,Array.from({length:12},(_,i):Point=>[p[0]+Math.cos(i*Math.PI/6)*radius,p[1]+Math.sin(i*Math.PI/6)*radius]),off,flatUV);return}
  const a:V=[p[0],g(...p)+off,p[1]];for(let i=0;i<12;i++){const verts=[i,i+1].map(n=>{const x=p[0]+Math.cos(n*Math.PI/6)*radius,z=p[1]+Math.sin(n*Math.PI/6)*radius;return [x,g(x,z)+off,z] as V});transportTri(batch,a,verts[0],verts[1],off,flatUV)}
 }
 if(parts.base){for(const road of roads){const width=road.width||6,as=road.surface==='gravel'?batches.gravel:batches.asphalt,isMain=road.type==='main'||width>=9
 for(let i=0;i<road.points.length-1;i++){const a=road.points[i],b=road.points[i+1],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.1)continue
 if(road.name&&road.type!=='lane'&&Math.hypot(...a)<1200){
  if(regional&&roadIndex&&!road.bridge){
   const tx=(b[0]-a[0])/d,tz=(b[1]-a[1])/d,sections=subdivide(a,b,mobile&&lod!=='near'?4.4:2.2)
   // Raise local pedestrian surfaces just above the road, skipping intersecting carriageways.
   for(let k=1;k<sections.length;k++)for(const side of [-1,1]){
    const p=sections[k-1],q=sections[k],offset=side*(width/2+.75),mid:Point=[(p[0]+q[0])/2,(p[1]+q[1])/2]
    const clear=[p,mid,q].every(pt=>roadIndex.clearance(pt[0]-tz*side*(width/2+.13),pt[1]+tx*side*(width/2+.13),6)>.035&&!index.blocked(pt[0]-tz*offset,pt[1]+tx*offset,.35)&&railClear(crossings,pt[0]-tz*offset,pt[1]+tx*offset,2.1))
    if(clear){const uv=(v:V)=>sidewalkUV(v,tx,tz);strip(batches.sidewalk,p,q,1.5,.28,offset,uv);if(lod==='near'&&!drivewayMouth(w,mid[0]-tz*side*(width/2+.12),mid[1]+tx*side*(width/2+.12),road.name)){
     strip(batches.curb,p,q,.16,.32,side*(width/2+.12),uv)
     const edge=side*(width/2+.04),v=[p,q].map(a=>{const x=a[0]-tz*edge,z=a[1]+tx*edge;return [x,g(x,z)+.32,z] as V}),bottom=v.map(a=>[a[0],a[1]-.075,a[2]] as V);batches.curb.quad(bottom[0],bottom[1],v[1],v[0],[uv(bottom[0]),uv(bottom[1]),uv(v[1]),uv(v[0])],white)
    }}
   }
  }else if(!regional){strip(batches.concrete,a,b,1.5,.18,width/2+.75);strip(batches.concrete,a,b,1.5,.18,-width/2-.75)}
 }
 if(regional&&road.type!=='lane'&&road.surface!=='gravel'){strip(batches.gravel,a,b,width+1.15,.13)}
 if(compactTransport&&as===batches.asphalt){
  const tx=(b[0]-a[0])/d,tz=(b[1]-a[1])/d,bands=roadBands(lod),at=(p:Point,q:number):Point=>[p[0]-tz*q*width,p[1]+tx*q*width]
  const tint=(p:V)=>pavementTint(p[0],p[2],lod==='far'?0:((p[0]-a[0])*-tz+(p[2]-a[1])*tx)/width)
  for(let j=1;j<bands.length;j++)transportPolygon(as,[at(a,bands[j-1]),at(a,bands[j]),at(b,bands[j]),at(b,bands[j-1])],.25,flatUV,tint)
 }
 else if(regional&&as===batches.asphalt){const surface=roadSurface(a,b,width,lod,g);if(surface){const {rows,bands}=surface;for(let k=1;k<rows.length;k++)for(let j=1;j<bands.length;j++){const v=[rows[k-1][j-1],rows[k-1][j],rows[k][j],rows[k][j-1]];const tint=(p:V)=>pavementTint(p[0],p[2],lod==='far'?0:((p[0]-a[0])*-surface.tz+(p[2]-a[1])*surface.tx)/width);transportTri(as,v[0],v[1],v[2],.25,flatUV,tint);transportTri(as,v[0],v[2],v[3],.25,flatUV,tint)}}}
 else strip(as,a,b,width,.25);disk(as,a,width/2,.25)
 if(regional&&isMain&&road.surface!=='gravel'){
  const ux=(b[0]-a[0])/d,uz=(b[1]-a[1])/d,sections=crossings.some(c=>distSegment(c.x,c.z,a,b)<35)?subdivide(a,b,1.8):[a,b]
  for(let k=1;k<sections.length;k++)for(const offset of [width/2-.28,-width/2+.28]){const p=sections[k-1],q=sections[k]
   if([p,q,[(p[0]+q[0])/2,(p[1]+q[1])/2]].every(v=>railClear(crossings,v[0]-uz*offset,v[1]+ux*offset)))strip(batches.white,p,q,.09,.28,offset)}
 }
 if(isMain&&road.name){const u=(b[0]-a[0])/d,v=(b[1]-a[1])/d;for(let q=2;q<d-2;q+=8){const len=Math.min(d-q-1,3.8),p:Point=[a[0]+u*q,a[1]+v*q],e:Point=[a[0]+u*(q+len),a[1]+v*(q+len)];if([p,e,[(p[0]+e[0])/2,(p[1]+e[1])/2]].every(v=>railClear(crossings,v[0],v[1])))strip(batches.yellow,p,e,.11,.30)}
 for(let q=12;q<d-8;q+=35){const x=a[0]+u*q-v*(width/2+1.2),z=a[1]+v*q+u*(width/2+1.2),y=g(x,z);if(index.blocked(x,z,.2)||yardClear.blocked(x,z,.25))continue;lamps.push({p:[x,y+2.75,z],s:[.075,5.5,.075]});if(lod!=='far')obstacles.push({x,z,r:.075});lampHeads.push({p:[x,y+5.45,z],s:[.6,.15,.24],ry:Math.atan2(-v,u)})}}
 }disk(as,road.points.at(-1)!,width/2,.25)}
 for(const line of rails)for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1];if(regional){strip(batches.gravel,a,b,4.75,.026);strip(batches.gravel,a,b,3.95,.061)}strip(batches.gravel,a,b,3.4,.095);for(const offset of [-.74,.74]){if(regional&&lod!=='far')strip(batches.rail,a,b,.15,.175,offset);strip(batches.rail,a,b,.09,.199,offset)}}}
 if(parts.base&&regional&&local&&roadIndex&&lod!=='far'){for(const wear of planStreetWear(w,local,index,roadIndex))for(const t of streetWearTriangles(wear,lod,g,true))batches.streetWear.tri(...t.vertices,t.vertices.map(p=>flatUV(p)),new T.Color().setRGB(t.tone*.105,t.tone*.105,t.tone*.11))}
 const yardSurfaces=new SpatialIndex([...(local?.water??[]),...(local?.parking??[]),...(local?.parks??[])])
 const localNames=regional&&local&&roadIndex&&lod==='near'?planPlaceLabels(local.buildings,roadIndex,!!materials.shopWindow):[],namedFronts=new Set(localNames.filter(l=>l.styleIndex!==undefined).map(l=>l.anchor.join(',')))
 const signatureTrim=new Batch(),architecturalShingles=new Batch(),foundationShade=new Batch(),canopyMesh=new Batch(),shopWindows=new Batch(),shopSigns=new Batch(),domesticWindows=new Batch(),roofDetails:Inst[]=[],townDetails:Inst[]=[],displayWindows:Inst[]=[];
 const heritage=new Heritage(), entryLamps:Inst[]=[],gardens:Inst[]=[],details:Inst[]=[], frames:Inst[]=[],windows:Inst[]=[],litWindows:Inst[]=[],doors:Inst[]=[],towers:Inst[]=[],towerRoofs:Inst[]=[],clockFaces:Inst[]=[]
 const signatureStats:{id:string;porch:boolean;wrap:boolean;dormers:number;turret:boolean}[]=[]
 const houseColors=[0xe1d8c3,0xc2ccd0,0xd2c3a3,0x9c9e8f,0xe4e0d3,0xc2ac93],brickColors=[0xa66d53,0xa8705b,0xb98370,0xb69a84]
 for(const b of parts.buildings){const p=b.points;if(p.length<3)continue;const profile=profileFor(b),massing=landmarkMassing(b),mid=center(p),base=g(...mid),plan=regional&&!profile?townscapePlan(b,w.districtField?districtAt(w.districtField,...mid):'mixed'):undefined,floor=plan?.wallHeight??massing.wallHeight,top=base+floor,r=seeded(featureSeed(...mid,1266))
 // The armoury's stone entry, brick hall and exact gambrel roof share the existing textured surface batches.
 if(profile?.kind==='armoury'){
  const front=streetEdge(b,w),mass=armouryMass(b,front)
  if(mass){
   const bottom=Math.min(base,...p.map(v=>g(...v)))-.50
   for(const f of mass.surfaces){
    const v=f.vertices.map(q=>[q[0],q[1]===0?bottom:base+q[1],q[2]] as V)
    const dx=v[1][0]-v[0][0],dz=v[1][2]-v[0][2],length=Math.hypot(dx,dz)||1
    const uv=v.map(q=>f.kind==='roof'?flatUV(q,2):[((q[0]-v[0][0])*dx+(q[2]-v[0][2])*dz)/length/2,(q[1]-base)/2] as Point)
    const col=new T.Color(f.kind==='roof'?profile.roofColor:f.kind==='brick'?0xa56f5b:profile.stone)
    if(v.length===4)batches[f.kind].quad(v[0],v[1],v[2],v[3],uv,col)
    else batches[f.kind].tri(v[0],v[1],v[2],uv,col)
   }
   if(mobile)for(let j=0;j<p.length;j++){const a=p[j],c=p[(j+1)%p.length];occluders.push({ax:a[0],az:a[1],bx:c[0],bz:c[1],bottom,top:base+mass.eave})}
   heritage.armoury(b,base,front,lod==='near',lod==='far')
   continue
  }
 }
 const residentialPlot=plotFor(w,b)
 const signature=regional&&!profile&&plan&&plan.rise>1.5?signatureFor(b):undefined
 const signatureRecord=signature?{id:signature.id,porch:false,wrap:false,dormers:0,turret:false}:null;if(signatureRecord)signatureStats.push(signatureRecord)
 const originalArch=plan?.architecture??(regional?architectureFor(b):undefined),arch=signature&&originalArch?{...originalArch,storeys:2}:originalArch
 const originalHouse=arch&&!profile?houseDesign(b,arch,floor,w.districtField?districtAt(w.districtField,...mid):'mixed'):null,house=signature&&originalHouse?signatureHouse(originalHouse,signature):originalHouse
 const wallKind=profile?.kind==='museum'?'siding':profile?.kind==='market'?'brick':!profile&&arch?arch.finish:b.material==='sandstone'?'sandstone':b.material==='brick'?'brick':'siding',wall=batches[wallKind],col=Array.isArray(b.color)?new T.Color().setRGB(b.color[0]/255,b.color[1]/255,b.color[2]/255,T.SRGBColorSpace):new T.Color((wallKind==='siding'?houseColors:brickColors)[Math.floor(r()*(wallKind==='siding'?houseColors.length:brickColors.length))])
 if(arch&&!profile&&!Array.isArray(b.color))col.setHex(house?.color??arch.wallColor);if(profile)col.setHex(profile.stone);if(signature)col.setHex(signature.wall);else if(residentialPlot&&house&&wallKind==='siding'&&!Array.isArray(b.color)&&featureSeed(...mid,2808)%3===0)col.setHex([0xd5cbb1,0xb4c6be,0xa5b6c5,0xc7baa6,0xb99886,0xb4bba1][featureSeed(...mid,2807)%6])
 const roofColor=Array.isArray(b.roofColor)?new T.Color().setRGB(b.roofColor[0]/255,b.roofColor[1]/255,b.roofColor[2]/255,T.SRGBColorSpace):new T.Color([0x5e6062,0x494d50,0x71655a,0x59606b][Math.floor(r()*4)])
 if(arch&&!Array.isArray(b.roofColor))roofColor.setHex(house?.roof??arch.roofColor);if(profile)roofColor.setHex(profile.roofColor);if(signature)roofColor.setHex(signature.roof)
 const sign=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0)>0?1:-1
 const front=signature?.front??(profile?streetEdge(b,w):roadIndex?facingEdge(b,roadIndex):-1);
 const roofBatch=plan?.style==='metal'?batches.roofMetal:plan?.style==='membrane'?batches.roofMembrane:batches.roof,axes=plan?roofAxes(b):undefined
 const uvRoof=(p:V):Point=>axes?roofTextureUV(axes,p[0],p[2]):flatUV(p,2)
 if(plan){for(const q of [...roofStamps(b,plan,lod),...(lod==='far'||signature?[]:eaveTrim(b,plan))])roofDetails.push({p:[q.x,top+q.y,q.z],s:[q.w,q.h,q.d],ry:q.angle,color:new T.Color(q.color)})}
 const storeys=arch?.storeys??Math.min(5,Math.max(1,b.storeys||Math.round(floor/3.15)))
 for(let j=0;j<p.length;j++){const a=p[j],c=p[(j+1)%p.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue
 const edgeBottom=Math.min(g(...a),g(...c),base)-.5
 if(mobile)occluders.push({ax:a[0],az:a[1],bx:c[0],bz:c[1],bottom:edgeBottom,top})
 const foot=house?Math.min(top-.35,base+house.foundation):edgeBottom
 if(house&&foot>edgeBottom+.05){const v:V[]=[[a[0],edgeBottom,a[1]],[c[0],edgeBottom,c[1]],[c[0],foot,c[1]],[a[0],foot,a[1]]],uv:Point[]=[[0,0],[len/2,0],[len/2,(foot-edgeBottom)/2],[0,(foot-edgeBottom)/2]];batches.concrete.quad(v[0],v[1],v[2],v[3],uv,white)}
 const bands=regional&&!profile?wallBands(foot,base,top,lod,featureSeed(...mid,918+j)).filter((q,i)=>i===0||q.y>foot+.025): [{y:edgeBottom,tone:1},{y:top,tone:1}]
 // Preserve exact wall envelope and UV course continuity between the coloured bands.
 for(let k=1;k<bands.length;k++){const lower=bands[k-1],upper=bands[k],v:V[]=[[a[0],lower.y,a[1]],[c[0],lower.y,c[1]],[c[0],upper.y,c[1]],[a[0],upper.y,a[1]]],uv:Point[]=[[0,(lower.y-edgeBottom)/2],[len/2,(lower.y-edgeBottom)/2],[len/2,(upper.y-edgeBottom)/2],[0,(upper.y-edgeBottom)/2]],tone=(n:number,y:number):[number,number,number]=>{const bake=mobile?.76+.24*Math.min(1,Math.max(0,(y-edgeBottom)/1.5)):1;return [col.r*n*bake,col.g*n*bake,col.b*n*bake]}
 if(bands.length===2&&!mobile)wall.quad(v[0],v[1],v[2],v[3],uv,col);else wall.shaded(v,uv,[tone(lower.tone,lower.y),tone(lower.tone,lower.y),tone(upper.tone,upper.y),tone(upper.tone,upper.y)])}
 const nx=dz/len*sign,nz=-dx/len*sign,ry=Math.atan2(nx,nz)
 // Low-cost baked contact gradient under walls. No shadow map or extra lights.
 if(house&&mobile&&lod!=='far'&&roadIndex&&materials.foundationShade&&len>1){
  const rows=subdivide(a,c,2.5),depth=.94
  for(let k=1;k<rows.length;k++){
   const p=rows[k-1],q=rows[k],point=(p:Point,d:number):V=>{const x=p[0]+nx*d,z=p[1]+nz*d;return [x,g(x,z)+.087,z]}
   const v=[point(p,.05),point(q,.05),point(q,depth),point(p,depth)] as V[]
   if(v.slice(2).some(p=>index.blocked(p[0],p[2],.15)||roadIndex.clearance(p[0],p[2],14)<1.2||(local?.water??[]).some(w=>inPolygon(p[0],p[2],w.points))))continue
   foundationShade.quad(v[0],v[1],v[2],v[3],[[0,0],[1,0],[1,1],[0,1]],white)
  }
 }
 if(profile&&lod!=='far'){
  const panel=(kind:'shop'|'window',u:number,y:number,w:number,h:number,d:number,cell:number)=>{
   if(kind==='shop'?!materials.shopWindow:!materials.houseWindow)return false
   const at=(x:number,y:number):V=>[a[0]+dx/len*x+nx*d,base+y,a[1]+dz/len*x+nz*d]
   const coords=[at(u-w/2,y-h/2),at(u+w/2,y-h/2),at(u+w/2,y+h/2),at(u-w/2,y+h/2)] as V[]
   ;(kind==='shop'?shopWindows:domesticWindows).quad(coords[0],coords[1],coords[2],coords[3],atlasUV(cell,kind==='shop'?SHOP_GLASS_ATLAS:HOUSE_GLASS_ATLAS,sign),white);return true
  }
  heritage.facade(b,a,c,base,top,nx,nz,j===front,lod==='near',panel);continue
 }
 if(lod==='far')continue
 if(arch&&!profile){
  const trim=new T.Color(house?.trim??arch.trimColor),baseTrim=new T.Color(0x8e8d82),frontWall=j===front
  const at=(u:number,h:number,d:number):V=>[a[0]+dx/len*u+nx*d,base+h,a[1]+dz/len*u+nz*d]
  const detail=(u:number,h:number,d:number,s:V,color:T.Color)=>details.push({p:at(u,h,d),s,ry,color})
  if(lod==='near'){
   // Foundation, fascia and corner boards make wall massing read as an assembled structure.
   if(!house)detail(len/2,.22,.035,[len,.42,.14],baseTrim)
   else detail(len/2,house.foundation+.045,.04,[len,.09,.12],trim)
   detail(len/2,floor-.095,.065,[len,.19,.26],trim)
   if(arch.kind==='house'){detail(.075,floor/2,.06,[.15,Math.max(.15,floor-.22),.15],trim);detail(len-.075,floor/2,.06,[.15,Math.max(.15,floor-.22),.15],trim)}
   // Deep stacked eaves and dentil blocks use the existing instanced trim batch.
   if(house&&(signature||house.family==='victorian')&&len>3){
    detail(len/2,floor-.25,.105,[len,.10,.29],trim)
    if(signature){detail(len/2,floor-.42,.075,[len,.14,.19],new T.Color(signature.accent));detail(len/2,floor-.06,.19,[len+.13,.13,.30],trim)}
    if(frontWall||signature)for(let u=.36;u<len-.28;u+=signature?.style==='second-empire'?.62:1.16)detail(u,floor-.39,.14,[.13,.19,.19],trim)
   }
   if(arch.kind==='industrial')for(let u=3;u<len-2;u+=6)detail(u,floor/2,.035,[.12,floor,.13],new T.Color(0x8b9598))
  }
  const basicOpenings=house?houseOpenings(house,arch,len,floor,frontWall,j):facadeOpenings(arch,len,floor,frontWall,j),originalOpenings=signature&&frontWall?signatureOpenings(signature,basicOpenings,floor):basicOpenings,townOpenings=plan?townscapeOpenings(arch,len,floor,frontWall,originalOpenings):originalOpenings
  const openings=regional&&frontWall&&materials.shopWindow?shopOpenings(arch,len,floor,frontWall,townOpenings):townOpenings
  const storefront=regional&&frontWall&&materials.shopWindow?shopPlan(b,arch,len,floor,openings,lod):null
  if(storefront){
   for(const panel of storefront.panels){if(panel.kind==='sign'&&namedFronts.has(mid.join(',')))continue;const {u,y,w,h,d}=panel,coords=[at(u-w/2,y-h/2,d),at(u+w/2,y-h/2,d),at(u+w/2,y+h/2,d),at(u-w/2,y+h/2,d)] as V[],dest=panel.kind==='sign'?shopSigns:shopWindows
    dest.quad(coords[0],coords[1],coords[2],coords[3],atlasUV(panel.cell,panel.kind==='sign'?SHOP_SIGN_ATLAS:SHOP_GLASS_ATLAS,sign),white)}
   for(const q of storefront.relief)townDetails.push({p:at(q.u,q.y,q.d),s:[q.w,q.h,q.depth],ry,color:new T.Color(q.color)})
  }
  if(plan&&!storefront)for(const q of facadeBlocks(arch,len,floor,frontWall,openings,lod))townDetails.push({p:at(q.u,q.y,q.d),s:[q.w,q.h,q.depth],ry,color:new T.Color(q.color)})
  const canopyPositions=new Set<number>()
  if(plan&&frontWall&&roadIndex){
   for(const q of canopyPlan(arch,len,floor,openings,featureSeed(...mid,1412))){
    const samples=[q.u-q.w/2,q.u,q.u+q.w/2].map(u=>at(u,0,q.depth+.08))
    if(samples.some(p=>index.blocked(p[0],p[2],.22)||roadIndex.clearance(p[0],p[2],16)<.65))continue
    canopyPositions.add(q.u)
    const n=lod==='near'?q.stripes:1
    for(let k=0;k<n;k++){
     const u=q.u-q.w/2+k*q.w/n,v=u+q.w/n,col=new T.Color(k%2?q.accent:q.color),a=at(u,q.y+.16,.20),b=at(v,q.y+.16,.20),c=at(v,q.y-q.drop,q.depth),d=at(u,q.y-q.drop,q.depth)
     canopyMesh.quad(a,b,c,d,[[0,0],[1,0],[1,1],[0,1]],col)
     canopyMesh.quad(d,c,at(v,q.y-q.drop-.16,q.depth),at(u,q.y-q.drop-.16,q.depth),[[0,0],[1,0],[1,1],[0,1]],col)
    }
   }
  }
  const commercialAtlas=!!materials.houseWindow&&commercialAtlasEligible(arch)&&!house
  const commercialPlan=(o:typeof openings[number])=>commercialAtlas?commercialWindowPlan(arch,o,len,floor,frontWall,lod,featureSeed(...mid,Math.round(o.u*97+o.y*997+j*173))):null
  if(lod==='near')for(const q of facadeCraft(arch,len,floor,frontWall&&!storefront,house&&materials.houseWindow?[]:openings.filter(o=>(!storefront||o.kind!=='display')&&!commercialPlan(o))))detail(q.u,q.y,q.d,[q.w,q.h,q.depth],new T.Color(q.color))
  // A single full-size trim atlas quad carries opaque frames and recessed glass/panels.
  const domesticAtlas=!!house&&!!materials.houseWindow
  if(house&&frontWall&&roadIndex){
   const porch=(signature?signaturePorch(signature,house,len,floor,openings):null)??porchPlan(house,len,floor,openings)
   if(porch){
    const {u,w,depth,floor:deck,roof,drop,covered,steps}=porch,start=at(u,0,.25),end=depth+.7
    const samples:V[]=[]
    for(let q=u-w/2;q<=u+w/2+.01;q+=Math.min(.5,w/3))for(let d=.23;d<=end+.01;d+=.35)samples.push(at(q,0,d))
    samples.push(at(u-w/2,0,end),at(u+w/2,0,end))
    const clear=samples.every(p=>!index.blocked(p[0],p[2],.15)&&roadIndex!.clearance(p[0],p[2],24)>1.05&&Math.abs(g(p[0],p[2])-base)<(signature?.72:.50)&&(!signature||!yardSurfaces.blocked(p[0],p[2],.15))&&!(local?.water??[]).some(w=>inPolygon(p[0],p[2],w.points))&&!(local?.trees??[]).some(t=>Math.hypot(p[0]-t[0],p[2]-t[1])<.42))
    if(clear){
     if(signatureRecord)signatureRecord.porch=covered
     const deckColor=new T.Color(0x92897b),roofTone=roofColor.clone(),deckHeight=Math.max(deck,.12)
     detail(u,deckHeight-.10,depth/2,[w,.20,depth],deckColor)
     // Low masonry stair: the entry placement and its height are tied to the door threshold.
     const door=openings.find(o=>o.kind==='door')!,stepW=Math.min(1.34,w-.1)
     for(let i=0;i<steps;i++){const h=deckHeight*(steps-i)/steps;detail(door.u,h/2,depth+.15+i*.20,[stepW,h,.30],deckColor)}
     if(covered){
      const uv:Point[]=[[0,0],[w/2,0],[w/2,depth/2],[0,depth/2]],v=[at(u-w/2-.06,roof,.10),at(u+w/2+.06,roof,.10),at(u+w/2+.06,roof-drop,depth+.09),at(u-w/2-.06,roof-drop,depth+.09)] as V[]
      roofBatch.quad(v[0],v[1],v[2],v[3],uv,roofTone)
      detail(u,roof-drop-.06,depth+.08,[w+.14,.14,.15],trim)
      for(const side of [-1,1]){
       const h=roof-drop-deckHeight;detail(u+side*(w/2-.14),deckHeight+h/2,depth-.10,[.12,h,.12],trim)
       if(lod==='near'){
        // Rail bays leave the stair/door clear. Top rails and pickets use existing instanced boxes.
        const outer=u+side*(w/2-.14),inner=door.u+side*(stepW/2+.10),length=Math.abs(outer-inner)
        if((outer-inner)*side>.25){
         detail((outer+inner)/2,deckHeight+.86,depth-.10,[length,.075,.09],trim)
         detail((outer+inner)/2,deckHeight+.22,depth-.10,[length,.06,.08],trim)
         for(let t=.17;t<length-.08;t+=.24)detail(inner+side*t,deckHeight+.53,depth-.10,[.035,.62,.045],trim)
        }
       }
      }
      if(signature){
       // Intermediate turned-post approximations and layered cap/base details.
       const h=roof-drop-deckHeight
       for(let k=u-w/2+.16;k<=u+w/2-.12;k+=Math.max(1.55,w/5)){
        if(Math.abs(k-door.u)<stepW/2+.14)continue
        detail(k,deckHeight+h/2,depth-.10,[.145,h,.145],trim)
        detail(k,deckHeight+.13,depth-.10,[.25,.24,.25],trim)
        detail(k,roof-drop-.19,depth-.10,[.23,.24,.23],trim)
        if(lod==='near')detail(k,roof-drop-.37,depth-.10,[.19,.22,.19],new T.Color(signature.accent))
        const pos=at(k,0,depth-.1);obstacles.push({x:pos[0],z:pos[2],r:.11})
       }
       detail(u,roof-drop-.17,depth+.11,[w+.15,.095,.19],new T.Color(signature.accent))
       if(signature.style==='classical'||signature.style==='queen-anne'){
        const hw=Math.min(w*.36,1.55),h=roof-drop,pa=at(door.u-hw,h,depth+.13),pb=at(door.u+hw,h,depth+.13),pr=at(door.u,roof+.06,depth+.13)
        signatureTrim.tri(pa,pb,pr,[[0,0],[1,0],[.5,.5]],trim)
        const i=.78,pi=[at(door.u-hw*i,h+.045,depth+.145),at(door.u+hw*i,h+.045,depth+.145),at(door.u,roof-.035,depth+.145)] as V[]
        architecturalShingles.tri(pi[0],pi[1],pi[2],[[0,0],[1,0],[.5,.5]],new T.Color(signature.accent))
       }
       // A short side veranda and corner return are attempted only at the Queen Anne model.
       if(signature.style==='queen-anne'){
        const f=frontFrame(b,front),side=frontFrame(b,(front+p.length-1)%p.length),sw=Math.min(4.4,side.len-.25),safe=(x:number,z:number)=>!index.blocked(x,z,.12)&&roadIndex!.clearance(x,z,25)>1.55&&!yardSurfaces.blocked(x,z,.18)&&Math.abs(g(x,z)-base)<.65&&!(local?.trees??[]).some(t=>Math.hypot(t[0]-x,t[1]-z)<.62)
        const a=f.at(0,0,.0),outer=[a[0]+(f.nx+side.nx)*depth,a[2]+(f.nz+side.nz)*depth] as Point
        const corner:Point[]=[[a[0]+f.nx*depth,a[2]+f.nz*depth],[a[0]+side.nx*depth,a[2]+side.nz*depth],outer]
        let wrap=sw>2.3&&corner.every(q=>safe(...q))&&u-w/2<.85
        for(let t=side.len-sw;t<side.len;t+=.43)for(let d=.24;d<=depth+.1;d+=.37){const q=side.at(t,0,d);if(!safe(q[0],q[2]))wrap=false}
        if(wrap){
         if(signatureRecord)signatureRecord.wrap=true
         const sat=(u:number,h:number,d:number):V=>{const q=side.at(u,h,d);q[1]+=base;return q},angle=Math.atan2(side.nx,side.nz),left=side.len-sw,right=side.len
         const deckColor=new T.Color(0x92897b),deckMesh=[sat(left,deckHeight,0),sat(right,deckHeight,0),sat(right,deckHeight,depth),sat(left,deckHeight,depth)] as V[]
         signatureTrim.quad(deckMesh[0],deckMesh[1],deckMesh[2],deckMesh[3],deckMesh.map(q=>flatUV(q,1.5)),deckColor)
         const rv=[sat(left,roof,0),sat(right,roof,0),sat(right,roof-drop,depth),sat(left,roof-drop,depth)] as V[]
         roofBatch.quad(rv[0],rv[1],rv[2],rv[3],rv.map(uvRoof),roofTone)
         const v=(q:Point,y:number):V=>[q[0],base+y,q[1]],sq=[v([a[0],a[2]],deckHeight),v(corner[0],deckHeight),v(outer,deckHeight),v(corner[1],deckHeight)] as V[]
         signatureTrim.quad(sq[0],sq[1],sq[2],sq[3],sq.map(q=>flatUV(q,1.5)),deckColor)
         const cap=[v([a[0],a[2]],roof),v(corner[0],roof-drop),v(outer,roof-drop),v(corner[1],roof-drop)] as V[]
         roofBatch.quad(cap[0],cap[1],cap[2],cap[3],cap.map(uvRoof),roofTone)
         for(const t of [left+.14,(left+right)/2,right-.12]){const q=sat(t,deckHeight+h/2,depth-.10);details.push({p:q,s:[.15,h,.15],ry:angle,color:trim});obstacles.push({x:q[0],z:q[2],r:.11})}
         details.push({p:sat((left+right)/2,deckHeight+.84,depth-.10),s:[sw,.095,.095],ry:angle,color:trim},{p:sat((left+right)/2,roof-drop-.08,depth+.01),s:[sw,.15,.17],ry:angle,color:trim})
         if(lod==='near')for(let t=left+.21;t<right-.13;t+=.24)details.push({p:sat(t,deckHeight+.45,depth-.10),s:[.04,.69,.045],ry:angle,color:trim})
         details.push({p:v(outer,deckHeight+h/2),s:[.15,h,.15],color:trim});obstacles.push({x:outer[0],z:outer[1],r:.11})
        }
       }
      }
     }
    }
   }
  }
  // Three-sided bay and miniature roof use the same siding, roof and sash batches.
  // Render in both residential LODs to avoid popping; keep inferred extensions off roads.
  let bay=!signature&&house&&domesticAtlas&&frontWall&&roadIndex?bayPlan(house,len,floor,openings,featureSeed(...mid,0x52a8)):null
  const exteriorClear=(u:number,d:number)=>{
   const v=at(u,0,d),x=v[0],z=v[2],bounds=local?.cellBounds
   return !!roadIndex&&(!bounds||(x>bounds[0]+.2&&z>bounds[1]+.2&&x<bounds[2]-.2&&z<bounds[3]-.2))&&!index.blocked(x,z,.15)&&!yardSurfaces.blocked(x,z,.22)&&roadIndex.clearance(x,z,26)>1.85&&Math.abs(g(x,z)-base)<.75&&!(local?.trees??[]).some(t=>Math.hypot(t[0]-x,t[1]-z)<.57)&&!(local?.rails??[]).some(l=>l.slice(1).some((q,k)=>distSegment(x,z,l[k],q)<2.5))
  }
  if(bay){
   const {u,w,face,depth,bottom,top,cap,window}=bay
   if(![-w/2,0,w/2].every(t=>exteriorClear(u+t,depth+.18)))bay=null
   else {
    const shape:[number,number][]=[[u-w/2,.045],[u-face/2,depth],[u+face/2,depth],[u+w/2,.045]],uv:Point[]=[[0,0],[1,0],[1,1],[0,1]]
    for(let k=0;k<3;k++){
     const [a,ad]=shape[k],[b,bd]=shape[k+1],v=[at(a,bottom,ad),at(b,bottom,bd),at(b,top,bd),at(a,top,ad)] as V[]
     wall.quad(v[0],v[1],v[2],v[3],[[0,0],[(b-a)/2,0],[(b-a)/2,(top-bottom)/2],[0,(top-bottom)/2]],col)
     const pad=k===1?.11:.08,lo=window.y-window.h/2-.08,hi=window.y+window.h/2+.08
     const pa=a+(b-a)*pad,pb=b-(b-a)*pad,da=ad+(bd-ad)*pad+.035,db=bd-(bd-ad)*pad+.035
     const vv=[at(pa,lo,da),at(pb,lo,db),at(pb,hi,db),at(pa,hi,da)] as V[]
     domesticWindows.quad(vv[0],vv[1],vv[2],vv[3],atlasUV(windowCell(house!,featureSeed(...mid,0x34fa+k),k===1),HOUSE_GLASS_ATLAS,sign),white)
     const capV=[at(a,top,ad+.07),at(b,top,bd+.07),at(b,cap,.03),at(a,cap,.03)] as V[]
     roofBatch.quad(capV[0],capV[1],capV[2],capV[3],capV.map(uvRoof),roofColor)
     // Close the underside and add visible continuous sill.
     const bottomV=[at(a,bottom,ad),at(b,bottom,bd),at(b,bottom,.015),at(a,bottom,.015)] as V[]
     wall.quad(bottomV[0],bottomV[1],bottomV[2],bottomV[3],uv,col)
    }
    detail(u,bottom+.04,depth-.04,[face+.14,.11,.18],trim)
    detail(u,top-.07,depth-.04,[face+.17,.12,.18],trim)
    const c=at(u,0,depth*.52);obstacles.push({x:c[0],z:c[2],halfX:face*.5,halfZ:depth*.49,angle:ry})
   }
  }
  if(!residentialPlot&&!signature&&house&&frontWall&&roadIndex&&local&&lod==='near'){
   for(const bed of gardenPlan(house,len,openings,featureSeed(...mid,0x44a1),exteriorClear,bay)){
    const {u,d,w,depth}=bed,v=[at(u-w/2,0,d-depth/2),at(u+w/2,0,d-depth/2),at(u+w/2,0,d+depth/2),at(u-w/2,0,d+depth/2)] as V[],color=new T.Color(0x5b4b3a)
    transportTri(batches.streetWear,v[0],v[1],v[2],.112,flatUV,()=>[color.r,color.g,color.b])
    transportTri(batches.streetWear,v[0],v[2],v[3],.112,flatUV,()=>[color.r,color.g,color.b])
    const rr=seeded(featureSeed(...mid,Math.round(u*100)))
    for(let k=0;k<Math.floor(w/.45);k++){const q=at(u-w/2+.27+k*.45,0,d+(rr()-.5)*.22),h=.22+rr()*.22
     gardens.push({p:[q[0],g(q[0],q[2])+h*.72,q[2]],s:[.25+rr()*.11,h,.26],ry:rr()*6.28,color:new T.Color().setHSL(.22+rr()*.08,.34+rr()*.18,.28+rr()*.11)})
     if(rr()<.65)for(let n=0;n<3;n++){const t=rr()*6.28;gardens.push({p:[q[0]+Math.cos(t)*.14,g(q[0],q[2])+h*1.63,q[2]+Math.sin(t)*.14],s:[.075,.057,.075],ry:t,color:new T.Color([0xdab071,0xe3bec2,0xe3ded0,0xc28e9e][Math.floor(rr()*4)])})}
    }
    const c=at(u,0,d);obstacles.push({x:c[0],z:c[2],halfX:w*.5,halfZ:depth*.5,angle:ry})
   }
  }
  for(const o of openings){
   if(bay?.window===o)continue
   const door=o.kind==='door'||o.kind==='garage',display=o.kind==='display',y=o.y,u=o.u
   if(display&&storefront?.panels.some(p=>p.kind==='glass'&&p.u===u))continue
   const commercial= commercialPlan(o)
   if(commercial){const {w,h,depth,cell,sill,lintel}=commercial,coords=[at(u-w/2,y-h/2,depth),at(u+w/2,y-h/2,depth),at(u+w/2,y+h/2,depth),at(u-w/2,y+h/2,depth)] as V[]
    domesticWindows.quad(coords[0],coords[1],coords[2],coords[3],atlasUV(cell,HOUSE_GLASS_ATLAS,sign),white)
    const stone=new T.Color(arch.finish==='brick'?0xada38e:arch.finish==='sandstone'?0xc6b99e:arch.trimColor)
    if(sill)detail(u,y-h/2+.045,.105,[w+.03,.082,.235],stone)
    if(lintel&&arch.finish==='sandstone')detail(u,y+h/2-.024,.095,[w,.075,.185],stone)
    continue
   }
   if(domesticAtlas&&(o.kind==='window'||o.kind==='door')){
    const padding=o.kind==='door'?.13:.14,w=Math.min(o.w+padding*2,2*Math.min(u,len-u)-.035),h=Math.min(o.h+padding*2,2*Math.min(y,floor-y)-.035)
    const cell=o.kind==='door'?doorCell(house!):windowCell(house!,featureSeed(...mid,Math.round(u*101+y*1000+j*733)),o.w>1.35)
    const coords=[at(u-w/2,y-h/2,.07),at(u+w/2,y-h/2,.07),at(u+w/2,y+h/2,.07),at(u-w/2,y+h/2,.07)] as V[]
    domesticWindows.quad(coords[0],coords[1],coords[2],coords[3],atlasUV(cell,HOUSE_GLASS_ATLAS,sign),white)
    if(o.kind==='window'){
     if(lod==='near'&&frontWall&&house!.family!=='simple'){
      detail(u,y-h/2-.025,.09,[w+.14,.067,.21],trim)
      if(house!.family==='victorian'||house!.family==='classical')detail(u,y+h/2+.045,.09,[w+.18,.095,.19],trim)
      if(house!.family==='vernacular'&&w<1.55&&featureSeed(...mid,0x34a)%3===0&&u-w/2>.45&&u+w/2<len-.45)
       for(const side of [-1,1])detail(u+side*(w/2+.12),y,.045,[.22,h*.95,.085],new T.Color([0x526760,0x57626b,0x65594f][featureSeed(...mid,0x32a)%3]))
     }
     continue
    }
   }
   if(lod==='near'&&!domesticAtlas)detail(u,y,.075,[o.w+.14,o.h+.16,.14],trim)
   const item={p:at(u,y,.17),s:[o.w,o.h,.055] as V,ry}
   // Domestic doors still run the frontage/path code below, but not box geometry.
   if(residentialPlot&&frontWall&&o.kind==='door'&&house){
    const h=Math.min(floor-.35,o.y+.29),u0=o.u+o.w/2+.28,u1=o.u-o.w/2-.28
    const lampU=[u0,u1].find(k=>k>.18&&k<len-.18&&!openings.some(a=>a!==o&&Math.abs(a.u-k)<a.w/2+.18&&Math.abs(a.y-h)<a.h/2+.16))
    if(lampU!==undefined){detail(lampU,h,.12,[.20,.36,.20],new T.Color(0x4c514b));entryLamps.push({p:at(lampU,h,.245),s:[.13,.225,.15],ry});detail(lampU,h+.16,.18,[.24,.055,.25],new T.Color(0x38403a))}
   }
   if(domesticAtlas&&lod==='mid')continue
   if(lod==='mid'){
    // One quad (two triangles) instead of a six-sided box at this distance. Preserve opening layout and night lights.
    const dest=door?batches.door:display?batches.displayGlass:featureSeed(item.p[0],item.p[2],Math.round(y*100))%100<20?batches.litGlass:batches.glass
    const coords=[at(u-o.w/2,y-o.h/2,.16),at(u+o.w/2,y-o.h/2,.16),at(u+o.w/2,y+o.h/2,.16),at(u-o.w/2,y+o.h/2,.16)] as V[]
    dest.quad(coords[0],coords[1],coords[2],coords[3],[[0,0],[1,0],[1,1],[0,1]],white);continue
   }
   if(door){
    const doorColor=new T.Color(o.kind==='garage'?0x969d99:arch.kind==='house'?(featureSeed(...mid,649)%3===0?0x4b635a:0x745448):0x505c5c)
    if(!domesticAtlas)details.push({...item,color:doorColor})
    if(lod==='near'&&o.kind==='garage'&&arch.kind!=='industrial')for(let h=-o.h/2+.25;h<o.h/2;h+=.4)detail(u,y+h,.21,[o.w,.024,.025],new T.Color(0x66716f))
    // Visual interpretation only: short loading/service surfaces for source-tagged buildings.
    if(lod==='near'&&frontWall&&roadIndex&&local?.cellBounds&&arch.basis==='source-tag'&&['industrial','commercial'].includes(arch.kind)){
     const q=at(u,0,.55),start:Point=[q[0],q[2]],width=arch.kind==='industrial'?Math.min(o.w+.6,5):Math.min(2.2,len*.6),bounds=local.cellBounds
     const approach=serviceApproach(start,[nx,nz],width,(x,z)=>roadIndex.clearance(x,z,40),(x,z)=>x<bounds[0]+.2||z<bounds[1]+.2||x>bounds[2]-.2||z>bounds[3]-.2||index.blocked(x,z,.25)||(local.water??[]).some(p=>inPolygon(x,z,p.points))||Math.abs(g(x,z)-g(...start))>1.6||local.trees.some(p=>Math.hypot(p[0]-x,p[1]-z)<.65))
     if(approach)strip(arch.kind==='industrial'?batches.gravel:batches.concrete,approach[0],approach[1],width,.12)
    }
    if(lod==='near'&&o.kind==='door'){
     if(!domesticAtlas)detail(u+o.w*.31,y-.1,.235,[.055,.065,.07],new T.Color(0xb7a06a))
     // Inferred front entrance decoration only where there is outdoor clearance.
     if(arch.kind==='house'&&frontWall&&roadIndex){
      const doorStart=at(u,0,signature?2.25:.65),start:Point=[doorStart[0],doorStart[2]]
      const path=entrancePath(start,[nx,nz],(x,z)=>roadIndex!.clearance(x,z,48),(x,z)=>index.blocked(x,z,.53)||(local?.water??[]).some(p=>inPolygon(x,z,p.points))||Math.abs(g(x,z)-g(...start))>2.1)
      if(!residentialPlot&&path&&!(local?.trees??[]).some(p=>distSegment(p[0],p[1],path[0],path[1])<.83))strip(batches.concrete,path[0],path[1],.88,.105)
      // Foundational planting is confined near the facade; no invented parcel boundaries.
      for(const side of (signature||residentialPlot?[]:[-1,1]))for(const d of [1.65,2.5]){const k=u+side*d;if(k<.65||k>len-.65)continue;const p=at(k,0,.77)
       if(index.blocked(p[0],p[2],.52)||roadIndex.clearance(p[0],p[2])<2.0||(local?.water??[]).some(a=>inPolygon(p[0],p[2],a.points)))continue
       const r=seeded(featureSeed(p[0],p[2],42)),h=.31+r()*.22;gardens.push({p:[p[0],g(p[0],p[2])+h*.79,p[2]],s:[.45+r()*.19,h,.44+r()*.18],ry:r()*6.28,color:new T.Color().setHSL(.20+r()*.07,.32+r()*.15,.25+r()*.12)})
      }
      const p1=at(u,0,.8),p2=at(u,0,1.65),clear=[p1,p2,at(u-(arch.porch?1.15:.68),0,1.45),at(u+(arch.porch?1.15:.68),0,1.45)].every(p=>!index.blocked(p[0],p[2],.18)&&roadIndex!.clearance(p[0],p[2])>.45&&Math.abs(g(p[0],p[2])-base)<.65)
      if(clear&&!house){
       const gy=g(p1[0],p1[2]),platform=Math.max(base+.1,gy+.14)
       details.push({p:[p1[0],platform-.07,p1[2]],s:[arch.porch?2.4:1.5,.14,1.45],ry,color:new T.Color(0x97846d)})
       const frontStep=at(u,0,1.75);details.push({p:[frontStep[0],g(frontStep[0],frontStep[2])+.10,frontStep[2]],s:[1.35,.2,.5],ry,color:baseTrim})
       if(arch.porch&&floor>3.1){
        const canopy=at(u,2.48,.73);details.push({p:canopy,s:[2.5,.19,1.65],ry,color:trim})
        for(const side of [-1,1])detail(u+side*1.04,1.31,1.42,[.13,2.38,.13],trim)
       }
      }
     }
    }
   }else{
    (display&&plan?displayWindows:featureSeed(item.p[0],item.p[2],Math.round(y*100))%100<20?litWindows:windows).push(item)
    if(lod==='near'){
     detail(u,y-o.h/2-.035,.18,[o.w+.26,.105,.23],trim)
     detail(u,y,.205,[.045,o.h,.032],trim);detail(u,y+.02,.205,[o.w,.05,.032],trim)
     if(arch.shutters&&frontWall&&!display&&len>o.w+2.0){const shutter=new T.Color(featureSeed(...mid,12)%2?0x455b52:0x687481);for(const side of [-1,1])detail(u+side*(o.w/2+.2),y,.08,[.3,o.h,.09],shutter)}
     if(display&&!canopyPositions.has(u))detail(u,y+o.h/2+.17,.38,[o.w+.24,.14,.70],new T.Color(0x5f746b))
     if(frontWall&&arch.kind==='house'&&!display&&featureSeed(item.p[0],item.p[2],563)%3===0){
      const curtain=new T.Color(featureSeed(item.p[0],item.p[2],114)%2?0xb6a28b:0xd2c5af)
      // Recess-look fabric at upper corners, not an interior simulation.
      for(const side of [-1,1])detail(u+side*o.w*.35,y+o.h*.15,.207,[o.w*.20,o.h*.63,.018],curtain)
     }
     if(frontWall&&arch.kind==='house'&&arch.pattern==='wide'&&!display)for(const side of [-1,1])detail(u+side*o.w*.27,y,.224,[.037,o.h,.022],trim)
    }
   }
  }
  continue
 }
 const central=lod==='near'&&Math.hypot(mid[0],mid[1])<235&&wallKind!=='siding'
 if(central&&len>1.5){const trim=col.clone().lerp(new T.Color(0xc9bd9f),.65);details.push({p:[(a[0]+c[0])/2+nx*.11,top-.13,(a[1]+c[1])/2+nz*.11],s:[len,.25,.30],ry,color:trim});if(storeys>1)details.push({p:[(a[0]+c[0])/2+nx*.06,base+floor/storeys,(a[1]+c[1])/2+nz*.06],s:[len,.13,.18],ry,color:trim})}
 if(len>2.8){const n=Math.min(14,Math.max(1,Math.floor(len/(lod==='near'?3.2:5.3))));for(let k=0;k<n;k++){const f=(k+.5)/n;const x=a[0]+dx*f,z=a[1]+dz*f
 for(let s=0;s<storeys;s++){const h=base+(s+.54)*floor/storeys,wh=Math.min(1.5,floor/storeys*.57),ww=Math.min(1.25,len/n*.45)
 const entry=j===0&&k===0&&s===0&&floor>3
 if(entry){doors.push({p:[x+nx*.14,base+1.1,z+nz*.14],s:[1,2.15,.10],ry});continue}
 if(lod==='near')frames.push({p:[x+nx*.08,h,z+nz*.08],s:[ww+.18,wh+.19,.12],ry});(featureSeed(x,z,Math.round(h*100))%100<23?litWindows:windows).push({p:[x+nx*.15,h,z+nz*.15],s:[ww,wh,.05],ry})
 if(central){frames.push({p:[x+nx*.19,h,z+nz*.19],s:[.055,wh,.045],ry},{p:[x+nx*.19,h,z+nz*.19],s:[ww,.055,.045],ry});details.push({p:[x+nx*.12,h-wh/2-.065,z+nz*.12],s:[ww+.32,.12,.30],ry,color:col.clone().lerp(new T.Color(0xcab79a),.7)})}}
 }}
 }
 // Preserve footprint triangulation, support measured quadrilateral gable and hip roof shapes.
 if(signature&&plan&&house){
  const shape=signatureRoof(b,signature,plan.rise),f=frontFrame(b,signature.front),lift=(v:V):V=>[v[0],top+v[1],v[2]],trim=new T.Color(signature.trim),accent=new T.Color(signature.accent)
  const wallUV=(v:V):Point=>[((v[0]-f.a[0])*f.ux+(v[2]-f.a[1])*f.uz+(v[0]-f.a[0])*f.nx+(v[2]-f.a[1])*f.nz)/2,(v[1]-top)/2]
  const tri=(dst:Batch,verts:V[],color:T.Color,roofed=false)=>{const v=verts.map(lift);dst.tri(v[0],v[1],v[2],v.map(roofed?uvRoof:wallUV),color)}
  const quad=(dst:Batch,verts:V[],color:T.Color,roofed=false)=>{const v=verts.map(lift);dst.quad(v[0],v[1],v[2],v[3],v.map(roofed?uvRoof:wallUV),color)}
  const sash=(v:V[],salt:number)=>{if(materials.houseWindow){const q=v.map(lift);domesticWindows.quad(q[0],q[1],q[2],q[3],atlasUV(windowCell(house,featureSeed(...mid,salt),false),HOUSE_GLASS_ATLAS,f.sign),white)}}
  for(const v of shape.roof)tri(roofBatch,v,roofColor,true)
  for(const v of shape.gable)tri(signature.style==='maritime'?wall:architecturalShingles,v,signature.style==='maritime'?col:accent)
  const ornament=(v:V[],color:T.Color)=>quad(signatureTrim,v,color)
  if(lod!=='far')for(const [i,d] of signatureDormers(b,signature,shape).entries()){
   if(signatureRecord)signatureRecord.dormers++
   const a=d.front,q=d.back
   quad(wall,a,col);quad(wall,[a[0],q[0],q[3],a[3]],col);quad(wall,[a[1],q[1],q[2],a[2]],col)
   // Close the rear, with side cheeks anchored exactly to the sampled roof facets.
   quad(wall,q,col);tri(architecturalShingles,[a[3],a[2],d.ridge],accent)
   quad(roofBatch,[a[3],q[3],d.backRidge,d.ridge],roofColor,true);quad(roofBatch,[d.ridge,d.backRidge,q[2],a[2]],roofColor,true)
   sash(d.window,0x7b01+i)
   // Individually colored rake, apron and cornice strips around the visible dormer.
   const project=(v:V,h:number):V=>[v[0]+f.nx*.044,v[1]+h,v[2]+f.nz*.044]
   for(const [l,r] of [[a[0],a[1]],[a[3],a[2]],[a[3],d.ridge],[d.ridge,a[2]]])ornament([project(l,-.045),project(r,-.045),project(r,.045),project(l,.045)],trim)
  }
  const tower=signatureTurret(b,signature,plan.rise)
  if(tower&&signatureRecord)signatureRecord.turret=true
  if(tower)for(let i=0;i<8;i++){
   const j=(i+1)%8,a=tower.base,e=tower.eave
   quad(architecturalShingles,[a[i],a[j],e[j],e[i]],accent)
   tri(roofBatch,[e[i],e[j],tower.tip],roofColor,true)
   if(lod!=='far'){
    sash(tower.windows[i],0x7b40+i)
    const c=center(e.map(v=>[v[0],v[2]] as Point)),trimPoint=(v:V,h:number):V=>[c[0]+(v[0]-c[0])*1.04,v[1]+h,c[1]+(v[2]-c[1])*1.04]
    ornament([trimPoint(e[i],-.12),trimPoint(e[j],-.12),trimPoint(e[j],.015),trimPoint(e[i],.015)],trim)
   }
  }
 }else if(plan?.basis==='inferred'){
  for(const v of interpretedRoof(b,plan,top,lod))roofBatch.tri(v[0],v[1],v[2],v.map(uvRoof),roofColor)
 }else if(massing.roof){
  for(const v of footprintRoof(p,top,massing.roof,lod==='near'?12:lod==='mid'?7:4))batches.roof.tri(v[0],v[1],v[2],v.map(v=>flatUV(v,2)),roofColor)
 }else if(p.length===4&&b.roofHeight>.3&&b.roof!=='flat'){
 const corners=p.map(a=>[a[0],top,a[1]] as V);let c=corners
 const l0=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),l1=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])
 if((l0<l1)!==b.ridgeAcross)c=[corners[1],corners[2],corners[3],corners[0]]
 const midpoint=(a:V,b:V):V=>[(a[0]+b[0])/2,top+bRoof,(a[2]+b[2])/2];const bRoof=b.roofHeight
 let q=midpoint(c[0],c[3]),s=midpoint(c[1],c[2]);if(b.roof==='hip'){const oldQ=q; q=[T.MathUtils.lerp(q[0],s[0],.23),q[1],T.MathUtils.lerp(q[2],s[2],.23)];s=[T.MathUtils.lerp(s[0],oldQ[0],.23),s[1],T.MathUtils.lerp(s[2],oldQ[2],.23)]}
 const roof=roofBatch
 const eaves=!plan&&arch?.kind==='house'?c.map(v=>{const dx=v[0]-mid[0],dz=v[2]-mid[1],d=Math.hypot(dx,dz)||1;return [v[0]+dx/d*.23,v[1]-.09,v[2]+dz/d*.23] as V}):c
 for(const v of [[eaves[0],eaves[1],s,q],[eaves[2],eaves[3],q,s]] as V[][])roof.quad(v[0],v[1],v[2],v[3],v.map(uvRoof),roofColor)
 for(const v of (b.roof==='hip'?[[eaves[3],eaves[0],q],[eaves[1],eaves[2],s]]:[[c[3],c[0],q],[c[1],c[2],s]]) as V[][])(b.roof==='hip'?roof:wall).tri(v[0],v[1],v[2],b.roof==='hip'?v.map(uvRoof):[[0,0],[Math.hypot(v[1][0]-v[0][0],v[1][2]-v[0][2])/2,0],[Math.hypot(v[1][0]-v[0][0],v[1][2]-v[0][2])/4,(v[2][1]-top)/2]],b.roof==='hip'?roofColor:col)
 if(house&&b.roof==='gable'&&materials.houseWindow&&lod!=='far'){
  for(const [A,B,R] of [[c[3],c[0],q],[c[1],c[2],s]]){
   const dx=B[0]-A[0],dz=B[2]-A[2],width=Math.hypot(dx,dz),attic=atticWindow(house,width,bRoof,lod);if(!attic)continue
   const x=(A[0]+B[0])/2,z=(A[2]+B[2])/2,nx=dz/width*sign,nz=-dx/width*sign
   const at=(u:number,h:number):V=>[x+dx/width*u+nx*.055,top+h,z+dz/width*u+nz*.055]
   const {w,h,y}=attic,coords=[at(-w/2,y-h/2),at(w/2,y-h/2),at(w/2,y+h/2),at(-w/2,y+h/2)]
   domesticWindows.quad(coords[0],coords[1],coords[2],coords[3],atlasUV(windowCell(house,featureSeed(x,z,94),false),HOUSE_GLASS_ATLAS,sign),white)
  }
 }
 if(arch?.chimney&&lod!=='far'){const v=q.map((a,i)=>T.MathUtils.lerp(a,s[i],.35)) as V;details.push({p:[v[0],v[1]+.36,v[2]],s:[.55,1.15,.62],color:new T.Color(0x906b58)},{p:[v[0],v[1]+.97,v[2]],s:[.67,.14,.74],color:new T.Color(0x554b42)})}
 }else for(const tri of triangulate(p)){const v=tri.map(i=>[p[i][0],top,p[i][1]] as V);roofBatch.tri(v[0],v[1],v[2],v.map(uvRoof),roofColor)}
 if(profile&&front>=0)heritage.roof(b,base,top,front,lod==='near')
 else if(b.tower||b.steeple==='twin'||b.steeple==='turret'){const count=b.steeple==='twin'?2:1;for(let n=0;n<count;n++){const x=mid[0]+(n-(count-1)/2)*5,z=mid[1],h=b.tower?8:6;towers.push({p:[x,top+h/2,z],s:[3.8,h,3.8],color:col});towerRoofs.push({p:[x,top+h+1.9,z],s:[2.8,3.8,2.8],color:roofColor});if(b.tower){clockFaces.push({p:[x,top+h-1.25,z+1.94],s:[1.2,1.2,.06],color:new T.Color(0xe5d9b4)})}}}
 }
 for(const [kind,b] of Object.entries(batches)){if(!b.p.length)continue;const mesh=b.mesh(materials[kind as keyof typeof materials]??(kind==='sidewalk'||kind==='curb'?materials.concrete:kind==='streetWear'?materials.asphalt:kind.startsWith('roof')?materials.roof:kind==='displayGlass'?materials.glass:materials.siding));mesh.name=kind==='glass'||kind==='displayGlass'||kind==='litGlass'||kind==='door'?'mid-facade-'+kind:'surface-'+kind;mesh.castShadow=lod==='near'&&['sandstone','brick','siding','stucco','metalSiding','roof','roofMetal','roofMembrane'].includes(kind);layer.add(mesh)}
 const box=new T.BoxGeometry(1,1,1),column=new T.CylinderGeometry(1,1,1,7)
 const add=(geom:T.BufferGeometry,mat:T.Material,items:Inst[],shadow=lod==='near')=>{if(items.length)layer.add(instances(geom,mat,items,shadow))}
 const plain=new T.MeshStandardMaterial({roughness:.9})
 if(roofDetails.length){const m=instances(box,plain,roofDetails,lod==='near');m.name='townscape-roof-relief';layer.add(m)}
 if(townDetails.length){const m=instances(box,plain,townDetails,false);m.name='townscape-facade-relief';layer.add(m)}
 if(canopyMesh.p.length){const m=canopyMesh.mesh(new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide}));m.name='townscape-canopies';m.castShadow=lod==='near';layer.add(m)}
 if(foundationShade.p.length&&materials.foundationShade){const m=foundationShade.mesh(materials.foundationShade);m.name='house-foundation-contact';m.castShadow=false;m.receiveShadow=false;m.renderOrder=1;layer.add(m)}
 if(signatureTrim.p.length){const m=signatureTrim.mesh(materials.streetWear??materials.siding);m.name='signature-painted-trim';m.castShadow=lod==='near';layer.add(m)}
 if(architecturalShingles.p.length){const m=architecturalShingles.mesh(materials.cedarShingle??materials.siding);m.name='signature-architectural-shingles';m.castShadow=lod==='near';layer.add(m)}
 if(domesticWindows.p.length){const m=domesticWindows.mesh(materials.houseWindow);m.name='mid-facade-domestic-glazing';m.castShadow=false;layer.add(m)}
 if(shopWindows.p.length){const m=shopWindows.mesh(materials.shopWindow);m.name='townscape-storefront-glazing';m.castShadow=false;layer.add(m)}
 if(shopSigns.p.length){const m=shopSigns.mesh(materials.shopSign);m.name='craft-storefront-signs';m.castShadow=false;layer.add(m)}
 if(displayWindows.length){const m=instances(box,materials.displayGlass??materials.glass,displayWindows,false);m.name=shopWindows.p.length?'townscape-storefront-glazing-fallback':'townscape-storefront-glazing';layer.add(m)}
 if(entryLamps.length){const m=instances(box,materials.lamp,entryLamps,false);m.name='residential-entry-lanterns';layer.add(m)}
 add(box,materials.frame,frames);add(box,materials.glass,windows,false);add(box,materials.litGlass,litWindows,false);add(box,materials.door,doors)
 add(column,materials.metal,lamps,true);if(lampHeads.length){const heads=instances(box,materials.lamp,lampHeads,true);heads.name='streetlight-heads';layer.add(heads)}
 add(box,plain,towers);if(towerRoofs.length)add(new T.ConeGeometry(1,1,5),plain,towerRoofs);add(box,plain,clockFaces)
 heritage.addTo(layer,lod==='near')
 const benchSlats:Inst[]=[],benchLegs:Inst[]=[],memorial:Inst[]=[]
 const square=w.parks.find(p=>p.name==='Victoria Square')
 const monument=w.landmarks.find(p=>p.kind==='cenotaph')
 if((parts.monument??parts.base)&&square&&monument){
  const {x,z}=monument,y=g(x,z);obstacles.push({x,z,halfX:1.65,halfZ:1.65,angle:0})
  // Path layout is illustrative, not survey data; monument location is inherited.
  if(!regional){const paths:Point[][]=[[[x,z],[-17,-6],[-9,7]],[[x,z],[-24,-29]],[[x,z],[-53,-10],[-62,-6]]]
  const pathBatch=new Batch();for(const path of paths)for(let i=1;i<path.length;i++)strip(pathBatch,path[i-1],path[i],1.7,.17)
  disk(pathBatch,[x,z],3.5,.18);const mesh=pathBatch.mesh(materials.concrete);mesh.castShadow=false;layer.add(mesh)}
  const stone=new T.Color(0xa8a6a0)
  for(const [i,sz] of [3.3,2.6,2.1,1.48].entries())memorial.push({p:[x,y+.16+i*.25,z],s:[sz,.25,sz],color:stone})
  memorial.push({p:[x,y+2.28,z],s:[.82,2.65,.82],color:new T.Color(0xc0bbb0)},{p:[x,y+3.72,z],s:[1.03,.28,1.03],color:stone},{p:[x,y+4.04,z],s:[.73,.36,.73],color:stone})
  for(const side of [-1,1])memorial.push({p:[x,y+1.85,z+side*.425],s:[.59,.97,.035],color:new T.Color(0x56534b)})
  if(!regional)for(const [bx,bz,ry] of [[-26,-12,.35],[-44,-9,-.5],[-21,-23,.5],[-35,-25,-.3]]){if(index.blocked(bx,bz,1))continue;obstacles.push({x:bx,z:bz,halfX:.85,halfZ:.34,angle:ry});const by=g(bx,bz),at=(u:number,h:number,d:number):V=>[bx+Math.cos(ry)*u+Math.sin(ry)*d,by+h,bz-Math.sin(ry)*u+Math.cos(ry)*d]
    for(let i=0;i<4;i++)benchSlats.push({p:at(0,.48,-.23+i*.14),s:[1.7,.065,.12],ry},{p:at(0,.65+i*.10,-.30),s:[1.7,.075,.07],ry})
    for(const u of [-.67,.67])benchLegs.push({p:at(u,.26,0),s:[.075,.5,.55],ry},{p:at(u,.64,-.28),s:[.07,.74,.07],ry})
  }
  add(box,new T.MeshStandardMaterial({roughness:.86}),memorial);if(benchSlats.length)add(box,new T.MeshStandardMaterial({color:0x87694c,roughness:.8}),benchSlats);add(box,materials.metal,benchLegs)
 }
 add(box,plain,details,!regional&&lod==='near')
 const trunks:Inst[]=[],branches:Inst[]=[],leaves:Inst[]=[],needles:Inst[]=[],leafCards:Inst[]=[],broadShells:Inst[]=[],needleShells:Inst[]=[],woodParts:Inst[]=[],broadImpostors:Inst[]=[],needleImpostors:Inst[]=[],mobileCrowns:Inst[]=[],mobileSpruces:Inst[]=[],contact=new Batch()
 const naturalCrowns=new Map<TreeForm,Inst[]>(),naturalWood=new Map<TreeForm,Inst[]>(),natural=!!materials.naturalCanopy&&!!materials.naturalNeedle
 const bark=materials.bark??new T.MeshStandardMaterial({color:0x63533d,roughness:1})
 // An irregular crown geometry is reused, with multi-scale colour and placement variation.
 const crown=new T.IcosahedronGeometry(1,lod==='far'||regional&&lod==='mid'||mobile?0:1),cp=crown.attributes.position
 for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),f=regional?Math.min(CROWN_ENVELOPE,1+.07*Math.sin(x*15+y*8)*Math.cos(z*12-y*13)+.043*Math.sin(z*10+x*7)):1+.11*Math.sin(x*18+y*8)*Math.cos(z*12-y*13)+.09*Math.sin(z*16+x*7);cp.setXYZ(i,x*f,y*f,z*f)}
 crown.computeVertexNormals();const normals=crown.attributes.normal;for(let i=0;i<cp.count;i++){const n=new T.Vector3(cp.getX(i),cp.getY(i),cp.getZ(i)).normalize();if(regional&&lod==='near')n.lerp(new T.Vector3(normals.getX(i),normals.getY(i),normals.getZ(i)),.28).normalize();normals.setXYZ(i,n.x,n.y,n.z)}
 let treeCount=0
 for(const [x,z,h] of parts.trees){
  const r=seeded(featureSeed(x,z,7843)),y=g(x,z),radius=h*(.24+r()*.11),dense=Math.hypot(x,z)<270,conifer=r()<(regional&&woodlandAt(w.terrain,x,z)?.31:.12)
  treeCount++;
  if(regional){
   const plan=planTree([x,z,h],!!woodlandAt(w.terrain,x,z),natural&&lod!=='far'?'far':mobile&&lod==='near'?'mid':lod);
   if(mobile&&lod==='far'&&materials.mobileBroadTree&&materials.mobileNeedleTree){const c=plan.crowns[0]?.color??[.245,.43,.29];(plan.form==='conifer'?needleImpostors:broadImpostors).push({p:[x,y,z],s:[plan.radius,h,plan.radius],ry:r()*Math.PI,color:new T.Color().setHSL(...c)});continue}if(lod!=='far')obstacles.push({x,z,r:plan.trunkRadius})
   if(natural&&lod!=='far'){
    const t=naturalTree([x,z,h],!!woodlandAt(w.terrain,x,z),plan),v:Inst={p:[x,y,z],s:[t.radius,h,t.radius],ry:t.angle,color:t.color}
    const crowns=naturalCrowns.get(t.form)??[],wood=naturalWood.get(t.form)??[]
    crowns.push(v);wood.push({...v,color:t.bark});naturalCrowns.set(t.form,crowns);naturalWood.set(t.form,wood)
   }else{
   for(const p of plan.wood){const vec=new T.Vector3(p.b[0]-p.a[0],p.b[1]-p.a[1],p.b[2]-p.a[2]);woodParts.push({p:[x+(p.a[0]+p.b[0])/2,y+(p.a[1]+p.b[1])/2,z+(p.a[2]+p.b[2])/2],s:[p.radius,vec.length(),p.radius],q:new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vec.normalize()),color:new T.Color().setHSL(...p.color)})}
   for(const p of [...plan.crowns,...plan.cards]){const v:Inst={p:[x+p.p[0],y+p.p[1],z+p.p[2]],s:p.s,ry:p.ry,color:new T.Color().setHSL(...p.color)}
    if(!mobile&&lod==='near'&&!p.card&&materials.canopyLeaves&&materials.needleLeaves){
     const isNeedle=p.shape==='needle';(isNeedle?needleShells:broadShells).push(v)
     if(!isNeedle)leaves.push({...v,s:[p.s[0]*.66,p.s[1]*.70,p.s[2]*.66] as V,color:v.color!.clone().multiplyScalar(.75)})
    }else if(mobile&&lod==='near'&&!p.card&&materials.mobileCanopy&&materials.mobileSpruce){
     (p.shape==='needle'?mobileSpruces:mobileCrowns).push({...v,color:v.color!.clone().multiplyScalar(1.24)})
     // A recessed core prevents see-through seams but no longer defines the silhouette.
     if(p.shape==='crown')leaves.push({...v,s:[p.s[0]*.56,p.s[1]*.65,p.s[2]*.56],color:v.color!.clone().multiplyScalar(.82)})
    }else {
     (p.card?leafCards:p.shape==='needle'?needles:leaves).push(v)
     // Two small textured card silhouettes per low-poly mobile broadleaf crown.
     if(mobile&&lod==='near'&&!p.card&&p.shape==='crown'&&materials.leafCards){
      for(const a of [p.ry,p.ry+Math.PI/2])leafCards.push({...v,ry:a,s:[p.s[0]*1.07,p.s[1]*1.03,1],color:v.color!.clone().multiplyScalar(1.10)})
     }
    }
   }
   }
   // Soft canopy contact shading, terrain-following and independent of shadow maps.
   if(lod==='near'&&materials.treeContact&&roadIndex){const requested=natural?Math.min(3.8,Math.max(.45,plan.radius*.87)):Math.min(1.35,Math.max(.32,h*.095)),rad=Math.min(requested,Math.max(.32,roadIndex.clearance(x,z,16)-1.85)),clear=roadIndex.clearance(x,z,16)>rad+1.8&&!index.blocked(x,z,rad+.3)&&!yardClear.blocked(x,z,rad+.25)&&!yardSurfaces.blocked(x,z,rad+.25)
    if(clear){const at=(a:number,r:number):V=>{const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;return [px,g(px,pz)+.078,pz]},v=at(0,0);for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+1)*Math.PI/6;const q=at(b,rad),t=at(a,rad);if(natural)transportTri(contact,v,q,t,.078,p=>[.5+(p[0]-x)/(2*rad),.5+(p[2]-z)/(2*rad)]);else contact.tri(v,q,t,[[.5,.5],[.5+Math.cos(b)*.5,.5+Math.sin(b)*.5],[.5+Math.cos(a)*.5,.5+Math.sin(a)*.5]],white)}}
   }
   continue
  }
  const rotation=r()*6.28,baseHue=.19+r()*.095,baseSat=.37+r()*.23,baseLight=.18+r()*.15
  if(regional&&conifer){
  const c=new T.Color().setHSL(.29+r()*.045,.36+r()*.1,.21+r()*.065)
  if(lod==='far'){needles.push({p:[x,y+h*.60,z],s:[radius*.83,h*.40,radius*.83],ry:rotation,color:c});continue}
  obstacles.push({x,z,r:Math.max(.08,h*.024)});trunks.push({p:[x,y+h*.37,z],s:[Math.max(.08,h*.024),h*.74,Math.max(.08,h*.024)],ry:rotation})
  const count=lod==='mid'?2:4
  for(let n=0;n<count;n++){const f=n/(count-1),height=h*(.30-.105*f),lift=h*(.44+.36*f),spread=radius*(.89-.58*f);needles.push({p:[x,y+lift,z],s:[spread,height,spread],ry:rotation+n*.7,color:c.clone().multiplyScalar(.88+.18*f)})}
  continue
 }
 if(lod==='far'){leaves.push({p:[x,y+h*.69,z],s:[radius,h*.31,radius],ry:rotation,color:new T.Color().setHSL(baseHue,baseSat,baseLight)});continue}
  obstacles.push({x,z,r:Math.max(.065,h*.023)});trunks.push({p:[x,y+h*.39,z],s:[Math.max(.065,h*.023),h*.78,Math.max(.065,h*.023)],ry:rotation})
  const count=lod==='mid'?3:regional?(dense?8:5):dense?9:5
  for(let i=0;i<count;i++){
   const angle=i*2.399+r()*.5,lift=i===0?.86:.55+r()*.28,spread=i===0?0:radius*(.38+r()*.34),scale=radius*(.48+r()*.25),c=new T.Color().setHSL(baseHue+(r()-.5)*.024,baseSat,baseLight+(r()-.5)*.09)
   leaves.push({p:[x+Math.cos(angle)*spread,y+h*lift,z+Math.sin(angle)*spread],s:conifer?[scale*.67,h*.20,scale*.67]:[scale,h*.19,scale*.95],ry:angle,color:c})
  }
  // Vertical branch stems support the lower crowns; extra geometry is limited to the central zone.
  if(lod==='near'&&(dense||regional&&Math.hypot(x,z)<1500))for(let i=0;i<3;i++){
   const angle=rotation+i*2.094,rr=radius*.65,dx=Math.cos(angle)*rr,dz=Math.sin(angle)*rr,dy=h*.24
   const vec=new T.Vector3(dx,dy,dz)
   branches.push({p:[x+dx/2,y+h*.40+dy/2,z+dz/2],s:[h*.012,vec.length(),h*.012],q:new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vec.normalize())})
  }
 }
 for(const form of NATURAL_FORMS){
  const crowns=naturalCrowns.get(form),wood=naturalWood.get(form)
  if(wood?.length&&lod!=='far'){const m=instances(naturalWoodGeometry(form,lod,mobile),bark,wood,lod==='near');m.name='natural-tree-wood-'+form;layer.add(m)}
  if(crowns?.length&&lod!=='far'){const m=instances(naturalCanopyGeometry(form,lod,mobile),form==='conifer'?materials.naturalNeedle:materials.naturalCanopy,crowns,lod==='near');m.name='natural-tree-crown-'+form;layer.add(m)}
 }
 if(broadImpostors.length&&materials.mobileBroadTree)add(treeImpostorGeometry(),materials.mobileBroadTree,broadImpostors,false)
 if(needleImpostors.length&&materials.mobileNeedleTree)add(treeImpostorGeometry(),materials.mobileNeedleTree,needleImpostors,false)
 if(trunks.length)add(new T.CylinderGeometry(.56,1,1,lod==='mid'?5:8),bark,trunks)
 if(woodParts.length){add(new T.CylinderGeometry(.56,1,1,lod==='mid'?5:7),bark,woodParts);layer.children.at(-1)!.name='tree-branch-wood'}
 add(column,bark,branches)
 add(crown,lod==='near'?materials.foliage:new T.MeshStandardMaterial({roughness:.93,flatShading:false}),leaves);if(leaves.length)layer.children.at(-1)!.name='tree-crowns'
 if(gardens.length)add(crown,new T.MeshStandardMaterial({roughness:.95}),gardens,false)
 if(needles.length){const needle=new T.ConeGeometry(1,2,lod==='far'?6:lod==='mid'?7:9,regional&&lod==='near'?3:1),p=needle.attributes.position;if(regional&&lod==='near'){for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),angle=Math.atan2(z,x),w=1+.075*Math.sin(angle*5+y*8);p.setXYZ(i,x*w,y,z*w)}needle.computeVertexNormals()}add(needle,lod==='near'?materials.foliage:new T.MeshStandardMaterial({roughness:.96}),needles);layer.children.at(-1)!.name='tree-needles'}
 if(broadShells.length){add(foliageShell('broadleaf'),materials.canopyLeaves,broadShells,true);layer.children.at(-1)!.name='fidelity-broadleaf-shells'}
 if(needleShells.length){add(foliageShell('conifer'),materials.needleLeaves,needleShells,true);layer.children.at(-1)!.name='fidelity-needle-boughs'}
 if(mobileCrowns.length){add(mobileCrownGeometry(),materials.mobileCanopy,mobileCrowns,false);layer.children.at(-1)!.name='mobile-leafy-crown-volumes'}
 if(mobileSpruces.length){add(mobileCrownGeometry('conifer'),materials.mobileSpruce,mobileSpruces,false);layer.children.at(-1)!.name='mobile-spruce-bough-volumes'}
 if(leafCards.length&&materials.leafCards){add(new T.PlaneGeometry(2,2),materials.leafCards,leafCards,false);layer.children.at(-1)!.name='tree-leaf-silhouettes'}
 if(contact.p.length&&materials.treeContact){const mesh=contact.mesh(materials.treeContact);mesh.name='tree-root-contact';mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=1;layer.add(mesh)}
 if(regional&&local?.cellBounds)layer.add(buildInfrastructure(w,local,lod))
 if(regional&&local?.cellBounds&&roadIndex&&lod!=='far'){
  const street=buildStreetscape(w,local,lod,index,roadIndex),parks=buildPublicSpaces(w,local,lod,materials),yards=buildResidentialYards(w,local,lod,materials,roadIndex,mobile),yardExclusions=yards.userData.exclusions as Obstacle[]
  const marks=buildRoadMarks(w,local,lod,index,roadIndex,[...obstacles,...yardExclusions,...street.userData.obstacles??[],...parks.userData.obstacles??[]])
  const front=buildFrontages(w,local,lod,index,roadIndex,[...obstacles,...yardExclusions,...street.userData.obstacles??[],...parks.userData.obstacles??[],...marks.userData.obstacles??[]])
  const propList=[...obstacles,...yardExclusions,...street.userData.obstacles??[],...marks.userData.obstacles??[],...front.userData.obstacles??[],...parks.userData.obstacles??[]]
  layer.add(street,parks,marks,front,yards,buildCrossings(w,local,lod),buildShoreline(w,local,lod,index,roadIndex),buildVerge(w,local,lod,index,roadIndex,propList),buildForestFloor(w,local,lod,index,roadIndex,propList))

  if(lod==='near')layer.add(buildPlaceLabels(w,local.buildings,roadIndex,localNames))
 }
 layer.userData.obstacles=obstacles;layer.userData.mobileOccluders=occluders;layer.userData.buildingCount=parts.buildings.length;if(signatureStats.length)layer.userData.signatureResidences=signatureStats
 return {index,trees:treeCount,layer,heritage:parts.buildings.filter(b=>profileFor(b)).length}
}
/** Compatibility path for regression/geometry comparison; runtime uses the base plus streamed tiles. */
export function buildWorld(w:World,scene:T.Scene,materials:Materials){
 const index=new SpatialIndex(w.buildings),result=construct(w,materials,index,{base:true,buildings:w.buildings,trees:w.trees.filter(t=>renderableTree(t,index,w.roads)),lod:'near'})
 scene.add(result.layer);return result
}
export function buildBase(w:Overview,materials:Materials,index:SpatialIndex){
 return construct(w,materials,index,{base:w.version===1,monument:true,buildings:[],trees:[],lod:'near'}).layer
}
export function buildTile(w:Overview,tile:TilePayload,materials:Materials,index:SpatialIndex,lod:Lod,mobile=false){
 return construct(w,materials,index,{base:!!tile.cellBounds,monument:false,tile,buildings:tile.buildings,trees:tile.trees,lod,mobile}).layer
}
/** Geometry and local materials are owned by the chunk; shared texture materials are retained. */
export function disposeTile(layer:T.Group,materials:Materials){
 const shared=new Set<T.Material>(Object.values(materials)),geometries=new Set<T.BufferGeometry>(),local=new Set<T.Material>()
 layer.traverse(obj=>{if(!(obj instanceof T.Mesh)&&!(obj instanceof T.LineSegments))return;geometries.add(obj.geometry);for(const mat of Array.isArray(obj.material)?obj.material:[obj.material])if(!shared.has(mat))local.add(mat);if(obj instanceof T.InstancedMesh)obj.dispose()})
 layer.removeFromParent();for(const g of geometries)g.dispose();for(const mat of local){if(mat.userData.tileTexture instanceof T.Texture)mat.userData.tileTexture.dispose();mat.dispose()};layer.clear()
}


