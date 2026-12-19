import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentationSize,visualStyle} from '../src/presentation.ts'
import {serviceApproach} from '../src/architecture.ts'

test('presentation defaults to High Fidelity and accepts four explicit styles',()=>{
 for(const s of ['fidelity','natural','cinematic','retro'])assert.equal(visualStyle(s),s)
 for(const s of [null,undefined,'',42,'unknown'])assert.equal(visualStyle(s),'fidelity')
})
test('render resolutions are capped, proportional, never upscaled and valid on narrow screens',()=>{
 assert.deepEqual(presentationSize(1100,700,'natural'),[1100,700])
 assert.deepEqual(presentationSize(1100,700,'cinematic'),[1100,700])
 assert.deepEqual(presentationSize(1100,700,'retro'),[566,360])
 assert.deepEqual(presentationSize(3840,2160,'cinematic'),[1600,900]);assert.deepEqual(presentationSize(3840,2160,'fidelity'),[2560,1440])
 assert.deepEqual(presentationSize(3840,2160,'retro'),[640,360])
 assert.deepEqual(presentationSize(160,100,'retro'),[160,100])
 assert.deepEqual(presentationSize(360,800,'retro'),[162,360])
 assert.deepEqual(presentationSize(0,0,'retro'),[1,1])
 for(const s of ['fidelity','natural','cinematic','retro'])for(const [w,h] of [[1920,1080],[320,900],[100,600],[2500,600]]){
  const [x,y]=presentationSize(w,h,s);assert.ok(x<=w&&y<=h);assert.ok(Math.abs(x-y*w/h)<=Math.max(1,w/h))
 }
})
test('service approaches stop before road edges and check their full width',()=>{
 const clear=(x,z)=>10-x
 assert.deepEqual(serviceApproach([0,0],[1,0],4,clear,()=>false),[[0,0],[8.5,0]])
 assert.equal(serviceApproach([0,0],[1,0],4,clear,(x,z)=>x<1&&z>1),null)
 assert.deepEqual(serviceApproach([0,0],[1,0],4,clear,(x,z)=>x>=3&&z>1.5),[[0,0],[2.5,0]])
 assert.deepEqual(serviceApproach([0,0],[1,0],4,()=>30,()=>false),[[0,0],[4.5,0]])
 assert.equal(serviceApproach([9.5,0],[1,0],4,clear,()=>false),null)
})

