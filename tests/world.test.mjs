import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {ground, inPolygon, SpatialIndex, distSegment, landmarkView} from '../src/world.ts';
import {buildWorld} from '../src/geometry.ts';
import {heritageNames, profileFor} from '../src/heritage.ts';
const w=JSON.parse(readFileSync(new URL('../public/world/downtown.json',import.meta.url),'utf8'));
test('provenance and real-world coverage are present',()=>{
 assert.equal(w.version,1);
 assert.match(w.source.commit,/^[a-f0-9]{40}$/);
 assert.match(w.source.attribution,/OpenStreetMap/);
 assert.equal(w.buildings.length,1008);
 assert.equal(w.buildings.filter(b=>b.lidar).length,960);
 assert.equal(w.roads.length,107);
 assert.equal(w.trees.length,2367);
 assert.equal(w.terrain.heights.length,w.terrain.nx*w.terrain.nz);
 assert.ok(w.terrain.heights.every(Number.isFinite));
 assert.ok(w.buildings.some(b=>b.name==='Court House'));
 assert.ok(w.buildings.some(b=>b.name==='Old Post Office'&&b.tower));
 assert.ok(w.parks.some(p=>p.name==='Victoria Square'));
});
test('terrain interpolation honors grid values and clamps edges',()=>{
 const t={x:0,z:0,step:10,nx:2,nz:2,heights:[0,10,20,30]};
 assert.equal(ground(t,5,5),15);
 assert.equal(ground(t,-5,15),20);
 assert.equal(ground(t,10,10),30);
 assert.ok(ground(w.terrain,...w.spawn)>0);
});
test('footprint collision detects interiors and boundary radius',()=>{
 const points=[[0,0],[10,0],[10,10],[0,10]];
 const idx=new SpatialIndex([{points}]);
 assert.equal(inPolygon(4,4,points),true);
 assert.equal(idx.blocked(5,5),true);
 assert.equal(idx.blocked(-0.1,5,.2),true);
 assert.equal(idx.blocked(-5,5),false);
 assert.equal(distSegment(4,3,[0,0],[10,0]),3);
 assert.equal(new SpatialIndex(w.buildings).blocked(...w.spawn),false);
});
test('all heritage profiles resolve to unobstructed landmark viewpoints',()=>{
 const idx=new SpatialIndex(w.buildings);
 assert.equal(heritageNames.length,6);
 for(const name of heritageNames){const b=w.buildings.find(b=>b.name===name);assert.ok(b,name);assert.ok(profileFor(b));const v=landmarkView(b,w,idx);assert.ok(v,name);assert.ok(Object.values(v).every(Number.isFinite));assert.equal(idx.blocked(v.x,v.z),false);}
});
test('GPU scene geometry is finite, includes instanced detail and valid bounds',()=>{
 const scene=new T.Scene(),mat=new T.MeshStandardMaterial(),m=Object.fromEntries(['asphalt','concrete','gravel','park','water','yellow','white','rail','sandstone','brick','siding','roof','grass','glass','frame','door','metal','lamp','litGlass','foliage'].map(k=>[k,mat]));
 const result=buildWorld(w,scene,m);let vertices=0,instanced=0,meshes=0;
 scene.traverse(o=>{if(o.isMesh){meshes++;const p=o.geometry.getAttribute('position');assert.ok(p.array.every(Number.isFinite));vertices+=p.count;if(o.isInstancedMesh){assert.ok(o.instanceMatrix.array.every(Number.isFinite));instanced+=o.count}}});
 assert.ok(vertices>100000);
 assert.ok(instanced>1000);
 assert.ok(meshes<45);
 assert.equal(result.trees,1654);
 assert.equal(result.heritage,6);
 assert.ok(instanced<100000);
 console.log({vertices,instanced,meshes,trees:result.trees});
});
