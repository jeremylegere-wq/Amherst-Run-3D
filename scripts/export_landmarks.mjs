/** Produce standalone, editable GLB geometry from the same original runtime assemblies.
 * Run after npm run tiles; no browser, network, additional package or proprietary assets.
 */
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {buildTile,disposeTile} from '../src/geometry.ts'
import {craftedNames} from '../src/heritage.ts'
import {center,ground,SpatialIndex} from '../src/world.ts'
if(typeof globalThis.FileReader==='undefined'){
 globalThis.FileReader=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.({target:this});this.onload?.({target:this})},error=>{this.error=error;this.onerror?.({target:this});this.onloadend?.({target:this})})}
 }
}
const dir=resolve('public/world/tiles'),out=resolve(process.argv[2]??'artifacts/landmarks')
const source=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8')),w=source.overview
const raw=readFileSync(join(dir,'terrain-height.bin'));w.terrain.heights=new Int16Array(w.terrain.nx*w.terrain.nz)
for(let i=0;i<w.terrain.heights.length;i++)w.terrain.heights[i]=raw.readInt16LE(i*2)
w.terrain.woodland=readFileSync(join(dir,'woodland.bin'))
const index=new SpatialIndex(w.buildings),materials={}
for(const k of ['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage'])materials[k]=new T.MeshStandardMaterial({color:['glass','litGlass'].includes(k)?0x435258:k==='frame'?0xd2c5ae:0xffffff,vertexColors:['sandstone','brick','siding','roof','grass'].includes(k),roughness:.85,side:T.DoubleSide})
const ids=new Set(craftedNames),found=new Map(),matrix=new T.Matrix4(),transform=new T.Matrix4(),color=new T.Color()
for(const d of source.tiles){if(!d.buildings)continue;const t=JSON.parse(readFileSync(join(dir,d.id+'.json'),'utf8'));for(const b of t.buildings)if(ids.has(b.name)){if(found.has(b.name))throw Error('Ambiguous landmark: '+b.name);found.set(b.name,{tile:t,building:b})}}
mkdirSync(out,{recursive:true})
const manifest={version:1,sourceCommit:w.source.commit,description:'Original interpreted mesh geometry, not measured elevations. The web renderer supplies procedural material textures and dynamic lighting separately. Units: metres, Y-up. Meshes are exported relative to the geographic anchor.',models:[]}
const exporter=new GLTFExporter()
for(const name of craftedNames){
 const match=found.get(name);if(!match)throw Error('Missing landmark: '+name)
 const {tile,building:b}=match,[x,z]=center(b.points),y=ground(w.terrain,x,z)
 const group=buildTile(w,{id:tile.id,version:tile.version,buildings:[b],trees:[]},materials,index,'near'),asset=new T.Group()
 asset.name=name;asset.userData={sourceName:name,coordinateAnchor:[x,y,z],sourceCommit:w.source.commit,footprint:b.points,sourceHeight:b.height,interpretation:'Original procedural architectural relief, not a measured exterior'}
 group.updateMatrixWorld(true)
 // Flatten runtime instancing to portable standard mesh primitives with baked per-instance colours.
 // No external instancing extension is required to inspect or edit the resulting GLB.
 let count=0,triangles=0
 group.traverse(obj=>{
  if(!obj.isMesh)return
  const mat=obj.material.clone();mat.side=T.DoubleSide
  if(obj.isInstancedMesh){
   const pieces=[]
   for(let i=0;i<obj.count;i++){
    obj.getMatrixAt(i,matrix);transform.multiplyMatrices(obj.matrixWorld,matrix)
    const g=obj.geometry.clone();g.applyMatrix4(transform);g.translate(-x,-y,-z)
    if(obj.instanceColor){obj.getColorAt(i,color);const values=new Float32Array(g.attributes.position.count*3);for(let j=0;j<values.length;j+=3){values[j]=color.r;values[j+1]=color.g;values[j+2]=color.b}g.setAttribute('color',new T.BufferAttribute(values,3));mat.vertexColors=true}
    pieces.push(g)
   }
   if(!pieces.length){mat.dispose();return}
   const g=mergeGeometries(pieces);pieces.forEach(p=>p.dispose());if(!g)throw Error('Geometry merge failed for '+name)
   const mesh=new T.Mesh(g,mat);mesh.name=obj.name||'details-'+count++;asset.add(mesh);triangles+=(g.index?.count??g.attributes.position.count)/3
  }else{
   const g=obj.geometry.clone();g.applyMatrix4(obj.matrixWorld);g.translate(-x,-y,-z);const mesh=new T.Mesh(g,mat);mesh.name=obj.name||'surface-'+count++;asset.add(mesh);triangles+=(g.index?.count??g.attributes.position.count)/3
  }
 })
 const glb=await exporter.parseAsync(asset,{binary:true,onlyVisible:true,trs:false})
 const filename=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')+'.glb'
 const bytes=Buffer.from(glb);if(bytes.readUInt32LE(0)!==0x46546c67||bytes.readUInt32LE(8)!==bytes.length)throw Error('Invalid GLB: '+name)
 writeFileSync(join(out,filename),bytes);manifest.models.push({name,file:filename,anchor:[x,y,z],height:b.height,triangles,bytes:bytes.length})
 asset.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});disposeTile(group,materials)
 console.log(filename,bytes.length+' bytes',triangles+' triangles')
}
writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log('Exported '+manifest.models.length+' landmarks to '+out)
