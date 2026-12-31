import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SURFACE_KINDS,isSurfaceKind,sampleSurface,bakeSurface,createSurfaceTextures,packedSurfaceShader} from '../src/surface-materials.ts'
import {housePaneReflectivity} from '../src/storefront-art.ts'

test('eleven authored materials are deterministic, periodic and bounded in all channels',()=>{
 assert.equal(SURFACE_KINDS.length,11);assert.equal(isSurfaceKind('grass'),false)
 for(const kind of SURFACE_KINDS){
  assert.ok(isSurfaceKind(kind));const a=bakeSurface(kind,64,true),b=bakeSurface(kind,64,true)
  assert.deepEqual(a,b);assert.equal(a.rgba.length,64*64*4);assert.equal(a.height.length,64*64)
  const distinct=new Set(a.rgba.filter((_,i)=>i%4===0));assert.ok(distinct.size>20)
  for(const [u,v] of [[.137,.271],[-.319,1.45],[.713,.9997],[0,0]]){
   const x=sampleSurface(kind,u,v),y=sampleSurface(kind,u+2,v-3)
   for(const k of Object.keys(x)){assert.ok(x[k]>=0&&x[k]<=1);assert.ok(Math.abs(x[k]-y[k])<1e-8,kind+' '+k)}
  }
 }
})
test('clapboard lap, masonry recesses, roof shingle overlap and sidewalk joints have measurable relief',()=>{
 const lap=sampleSurface('siding',.51,.0004),board=sampleSurface('siding',.51,.041)
 assert.ok(lap.height<board.height&&lap.r<board.r)
 for(const [kind,cols,rows] of [['brick',10,30],['sandstone',6,8]]){
  const joint=sampleSurface(kind,.036,.0003),face=sampleSurface(kind,.05,.5/rows)
  assert.ok(joint.height<face.height&&joint.roughness>.965&&face.roughness<.935)
  assert.ok(sampleSurface(kind,.5/cols,.5/rows).height>joint.height)
 }
 const roof=sampleSurface('roof',.081,.94/14),roofFace=sampleSurface('roof',.081,.50/14)
 assert.ok(roof.r<roofFace.r)
 assert.ok(sampleSurface('sidewalk',.43,.001).height<sampleSurface('sidewalk',.43,.35).height)
})
test('mobile is one mipmapped sRGB packed texture; desktop uses a single-channel relief map',()=>{
 const mobile=createSurfaceTextures('siding',true),desktop=createSurfaceTextures('siding',false)
 const a=mobile.map.image,b=desktop.map.image,c=desktop.bump.image
 assert.equal(mobile.bump,undefined);assert.equal(a.width,256);assert.equal(b.width,512);assert.equal(a.data.length,256*256*4);assert.equal(c.data.length,512*512)
 assert.equal(mobile.map.colorSpace,T.SRGBColorSpace);assert.equal(desktop.bump.colorSpace,T.NoColorSpace);assert.equal(desktop.bump.format,T.RedFormat)
 assert.equal(mobile.map.wrapS,T.RepeatWrapping);assert.ok(mobile.map.generateMipmaps&&desktop.bump.generateMipmaps)
 assert.ok(a.data.some((x,i)=>i%4===3&&x<250))
 mobile.map.dispose();desktop.map.dispose();desktop.bump.dispose()
})
test('packed shader preserves opacity and derives roughness from existing fetch; neutral mortar only for masonry',()=>{
 const code='#include <map_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>',m={fragmentShader:code},a={fragmentShader:code}
 packedSurfaceShader(m,true);packedSurfaceShader(a,false)
 assert.match(m.fragmentShader,/diffuseColor\.a=1\.0/);assert.match(m.fragmentShader,/roughnessFactor\*=sampledDiffuseColor\.a/);assert.match(m.fragmentShader,/mortarMask/);assert.doesNotMatch(a.fragmentShader,/mortarMask/)
 assert.doesNotMatch(m.fragmentShader,/texture2D\(/)
})
test('house atlas reflection mask preserves frame, sash, curtains and solid door regions in all 40 cells',()=>{
 for(let i=0;i<40;i++){assert.equal(housePaneReflectivity(i,3,3),0);assert.equal(housePaneReflectivity(i,64,120),0)}
 for(let i=0;i<32;i++){assert.ok(housePaneReflectivity(i,41,47)>0);assert.equal(housePaneReflectivity(i,64,66),0);assert.ok(housePaneReflectivity(i,24,30)<=housePaneReflectivity(i,41,47))}
 for(let i=32;i<40;i++){assert.equal(housePaneReflectivity(i,64,87),0);assert.equal(housePaneReflectivity(i,64,30),0);assert.equal(housePaneReflectivity(i,45,34),i%3===1?0:.83)}
 assert.equal(housePaneReflectivity(64,41,47),0)
})
