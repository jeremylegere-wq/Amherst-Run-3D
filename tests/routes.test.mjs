import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {RouteNetwork,Journey,scenicTours,routePosition,pointAlong,routeInstruction} from '../src/routes.ts'
import {buildGuide} from '../src/guide.ts'
import {distSegment} from '../src/world.ts'
const rd=(name,points,bridge=0)=>({name,points,width:8,type:'side',bridge})
const a=rd('North Road',[[0,100],[0,-100]]),b=rd('East Road',[[0,0],[100,0]])
const place=(id,point)=>({id,name:id,point,kind:'Test',note:''})
test('mapped at-grade intersections split original segments, route partial edges and state correct turn direction',()=>{
 const graph=new RouteNetwork([a,b]),r=graph.route([0,50],[80,0],5)
 assert.ok(r);assert.equal(r.length,130);assert.deepEqual(r.start,[0,50]);assert.deepEqual(r.end,[80,0]);assert.deepEqual(r.points,[[0,50],[0,0],[80,0]])
 assert.deepEqual(pointAlong(r,60),[10,0]);const p=routePosition(r,[1,40]);assert.equal(p.along,10);assert.equal(p.distance,1);assert.deepEqual(routeInstruction(r,p),{street:'East Road',turn:'Right',distance:40})
 const reverse=graph.route([80,0],[0,50],5);assert.equal(reverse.length,130)
 assert.equal(graph.route([0,70],[0,25],5).length,45)
})
test('bridge interiors do not create junctions, disconnected routes fail explicitly, short digitisation gaps only at endpoints',()=>{
 const bridge=rd('Overpass',[[-100,0],[100,0]],1),g=new RouteNetwork([a,bridge])
 assert.equal(g.route([0,70],[75,0],5),null)
 const gap=new RouteNetwork([rd('First',[[0,0],[0,40]]),rd('Second',[[.9,40],[40,40]])])
 const r=gap.route([0,5],[35,40],5);assert.ok(r);assert.ok(r.legs.some(l=>l.road===-1&&l.length<=1.65))
 const far=new RouteNetwork([rd('First',[[0,0],[0,40]]),rd('Second',[[4,40],[40,40]])]);assert.equal(far.route([0,5],[35,40],3),null)
})
test('journey progress, off-route recovery, roadside arrival, explicit next stop and no aerial completion',()=>{
 const net=new RouteNetwork([a,b]),j=new Journey(net);j.begin([0,60],[place('first',[80,0]),place('second',[0,-80])],'Journey')
 j.update([80,0],false);assert.equal(j.status,'active')
 j.update([60,60],true);assert.equal(j.status,'off-route')
 j.replan([0,50]);assert.equal(j.status,'active');j.update([80,0],true);assert.equal(j.status,'arrived')
 assert.equal(j.target.id,'first');j.next([80,0]);assert.equal(j.target.id,'second');j.update([0,-80],true);assert.equal(j.status,'arrived');j.next([0,-80]);assert.equal(j.status,'complete');assert.equal(j.route,null);j.clear();assert.equal(j.status,'idle')
})
test('all six actual Amherst tours connect from the initial spawn and through every roadside anchor',()=>{
 const w=JSON.parse(readFileSync(new URL('../public/world/tiles/manifest.json',import.meta.url))).overview,g=new RouteNetwork(w.roads),tours=scenicTours(buildGuide(w))
 assert.equal(tours.length,6);assert.ok(g.edges.length>3000);assert.deepEqual(tours.map(t=>t.stops.length),[5,5,6,2,2,2])
 for(const t of tours){let from=w.spawn,total=0;for(const p of t.stops){const r=g.route(from,p.point);assert.ok(r,t.name+' → '+p.name);assert.ok(r.startGap<=150&&r.endGap<=150);assert.ok(r.points.every(p=>p.every(Number.isFinite)))
   for(const leg of r.legs){assert.ok(leg.length>0);if(leg.road<0){assert.ok(leg.length<=1.65);continue}const rd=w.roads[leg.road];assert.equal(rd.name,leg.name);assert.ok(rd.points.slice(1).some((q,i)=>distSegment(...leg.a,rd.points[i],q)<.005&&distSegment(...leg.b,rd.points[i],q)<.005))}
   total+=r.length;from=r.end
  }assert.ok(total>500);console.log('Tour length from spawn:',t.name,Math.round(total),'m')
 }
})
