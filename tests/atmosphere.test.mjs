import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {solarDirection,wrapHour,advanceHour,formatHour,sampleAtmosphere,climates,blendClimate,fogRange} from '../src/atmosphere.ts'
import {createSky,createRain,lampPool} from '../src/environment.ts'

const lat=45.826
test('solar path uses east/south metre axes, correct day-night ordering and normalized directions',()=>{
 const morning=solarDirection(6,lat),noon=solarDirection(12,lat),evening=solarDirection(18,lat),midnight=solarDirection(0,lat)
 assert.ok(morning.x>.9);assert.ok(evening.x<-.9);assert.ok(noon.z>0);assert.ok(noon.y>.8);assert.ok(midnight.y<-.3)
 for(let h=0;h<24;h+=.25){const d=solarDirection(h,lat);assert.ok(d.toArray().every(Number.isFinite));assert.ok(Math.abs(d.length()-1)<1e-9)}
})
test('simulated day wraps without dependence on wall clock',()=>{
 assert.equal(wrapHour(24),0);assert.equal(wrapHour(-1),23);assert.equal(formatHour(18.15),'18:09')
 assert.equal(advanceHour(0,240),0);assert.ok(Math.abs(advanceHour(23.98,1)-.08)<1e-8)
 assert.equal(formatHour(0),'00:00');assert.equal(formatHour(23.999),'23:59')
})
test('time and weather are independent, night has moonlight rather than sunlight below ground',()=>{
 const day=sampleAtmosphere(12,lat,climates.clear),night=sampleAtmosphere(23,lat,climates.clear),wet=sampleAtmosphere(12,lat,climates.rain),fog=sampleAtmosphere(12,lat,climates.fog)
 assert.ok(day.intensity>2);assert.equal(night.intensity,0);assert.ok(night.moonIntensity>0);assert.ok(night.night>.95);assert.ok(day.night<.01)
 assert.deepEqual(wet.direction.toArray(),day.direction.toArray())
 assert.ok(wet.intensity<day.intensity);assert.equal(wet.climate.rain,1);assert.equal(wet.climate.wet,1)
 assert.ok(fog.climate.far<wet.climate.far);assert.ok(night.stars>day.stars)
 for(const c of Object.values(climates))for(let h=0;h<24;h+=.25){const s=sampleAtmosphere(h,lat,c);assert.ok(s.lightDirection.y>0);for(const col of [s.sky,s.horizon,s.fog,s.sunColor,s.hemiSky,s.hemiGround])assert.ok(col.toArray().every(v=>Number.isFinite(v)&&v>=0));for(const n of [s.intensity,s.moonIntensity,s.ambient,s.environment,s.night,s.stars])assert.ok(Number.isFinite(n)&&n>=0)}
})
test('weather blend is continuous, bounded, and non-mutating',()=>{
 const initial={...climates.clear},mid=blendClimate(climates.clear,climates.rain,.5)
 assert.deepEqual(blendClimate(climates.clear,climates.rain,0),climates.clear)
 assert.deepEqual(blendClimate(climates.clear,climates.rain,1),climates.rain)
 assert.equal(mid.rain,.5);assert.equal(mid.wet,.5);assert.deepEqual(climates.clear,initial)
 for(const [name,v] of Object.entries(mid)){assert.ok(Number.isFinite(v));assert.ok(v>=Math.min(climates.clear[name],climates.rain[name])&&v<=Math.max(climates.clear[name],climates.rain[name]))}
})
test('fog keeps the street streaming boundary masked and extends with aerial height',()=>{
 const street=fogRange(climates.clear,750,false),air=fogRange(climates.clear,750,true),fog=fogRange(climates.fog,750,false)
 assert.equal(street.far,780);assert.ok(air.near>street.near&&air.far>street.far);assert.ok(fog.far<fogRange(climates.rain,0,false).far)
})
test('sky and precipitation use bounded mesh geometry, rain begins hidden',()=>{
 const sky=createSky(),rain=createRain()
 assert.equal(rain.visible,false);assert.ok(rain.isLineSegments)
 assert.equal(rain.geometry.attributes.position.count,1800)
 assert.equal(rain.geometry.attributes.end.count,1800)
 assert.ok(rain.geometry.attributes.position.array.every(Number.isFinite))
 assert.equal(sky.material.depthWrite,false);assert.ok(sky.material.uniforms.stars)
 rain.geometry.dispose();rain.material.dispose();sky.geometry.dispose();sky.material.dispose()
})
test('streetlights use a four-light pool, activate only at night in street mode',()=>{
 const scene=new T.Scene(),base=new T.Group(),g=new T.BoxGeometry(),mat=new T.MeshStandardMaterial(),heads=new T.InstancedMesh(g,mat,6),m=new T.Matrix4()
 heads.name='streetlight-heads';for(let i=0;i<6;i++){m.makeTranslation(i*3,5,0);heads.setMatrixAt(i,m)}base.add(heads)
 const pool=lampPool(base,scene);assert.equal(pool.count,6);assert.equal(scene.children.length,4)
 assert.equal(pool.update(0,0,0,false),0);assert.equal(pool.update(0,0,1,false),4);assert.equal(pool.update(0,0,1,true),0);assert.equal(pool.update(200,200,1,false),0)
 g.dispose();mat.dispose();heads.dispose()
})
