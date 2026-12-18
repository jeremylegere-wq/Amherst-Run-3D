import {RoadIndex,SpatialIndex,distSegment,type Overview,type Point,type Road} from './world.ts'
import {RouteNetwork} from './routes.ts'
import {districtAt} from './districts.ts'
export type RegionalStudy={id:string;name:string;road:string;point:Point;anchor:Point;focus:Point;pitch:number;source:string;note:string;observation:string}
type Candidate={point:Point;anchor:Point;road:Road}
type Definition={id:string;name:string;source:string;note:string;observation:string;targets:Point[];min:number;max:number;ideal:number;pitch:number;roads?:string[]}
const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function nearestOn(p:Point,a:Point,b:Point):Point{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return [a[0]+dx*t,a[1]+dz*t]}
function roadSamples(roads:Road[]):Candidate[]{
 const out:Candidate[]=[]
 for(const road of roads){if(!road.name||road.bridge||road.type==='lane'||road.width<4||/Highway 104|Ramp|Scalehouse|Service Road/i.test(road.name))continue
  for(let i=1;i<road.points.length;i++){const a=road.points[i-1],b=road.points[i],length=dist(a,b);if(length<7)continue
   const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,n=Math.max(1,Math.ceil(length/18))
   for(let j=0;j<n;j++){const d=(j+.5)*length/n,anchor:Point=[a[0]+dx*d,a[1]+dz*d]
    for(const side of [-1,1]){const off=(road.width/2+1.6)*side;out.push({point:[anchor[0]-dz*off,anchor[1]+dx*off],anchor,road})}
   }
  }
 }
 return out
}
function waterTargets(w:Overview,candidates:Candidate[],road:string){
 // Use actual polygon-edge points, not a guessed lake centre/name or private access path.
 const on=candidates.filter(c=>c.road.name===road),out:Point[]=[]
 for(const c of on){let nearest:Point|undefined,best=145
  for(const p of w.water)for(let i=0;i<p.points.length;i++){const q=nearestOn(c.point,p.points[i],p.points[(i+1)%p.points.length]),d=dist(q,c.point);if(d<best){best=d;nearest=q}}
  if(nearest&&!out.some(q=>dist(q,nearest!)<7))out.push(nearest)
 }
 return out
}
/** Regional studies use source features and the same connected road graph as journeys.
 * Roadside positions and framing are generated; no new roads or access assertions. */
export function planRegionalStudies(w:Overview,network=new RouteNetwork(w.roads)):RegionalStudy[]{
 if(w.version!==2)return []
 const candidates=roadSamples(w.roads),roads=new RoadIndex(w.roads),buildings=new SpatialIndex(w.buildings),water=new SpatialIndex(w.water)
 const turbines=w.landmarks.filter(l=>l.kind==='turbine'),welcome=w.landmarks.find(l=>l.kind==='lighthouse')
 const bridge=w.roads.filter(r=>r.bridge&&r.name==='Nappan Rd').flatMap(r=>r.points.slice(1).map((b,i)=>[(r.points[i][0]+b[0])/2,(r.points[i][1]+b[1])/2] as Point))
 const woodland:Point[]=[];const f=w.districtField;if(f)for(let j=0;j<f.nz;j++)for(let i=0;i<f.nx;i++){const p:Point=[f.x+i*f.step,f.z+j*f.step];if(p[0]>3400&&p[0]<8000&&districtAt(f,...p)==='woodland')woodland.push(p)}
 const defs:Definition[]=[
  {id:'west-wind',name:'Western wind outlook',source:'Inherited western turbine markers and road centreline',note:'The town gives way to a broad, open landscape. The rotating turbine forms are inherited regional landmark interpretations; the roadside vantage is generated from the mapped roads.',observation:'Follow the wind farm silhouettes across the horizon. Compare the simulated afternoon light with the same outlook at dusk.',targets:turbines.filter(l=>l.x<0).map(l=>[l.x,l.z]),min:95,max:950,ideal:240,pitch:.085},
  {id:'welcome',name:'Nova Scotia welcome outlook',source:'Inherited Welcome to Nova Scotia marker',note:'The regional snapshot includes a welcome-centre marker at the western edge of the survey. This viewpoint frames the existing original lighthouse-style model rather than claiming a measured visitor-centre exterior.',observation:'Notice the transition from the dense town grid to the lower, more open road landscape beside the welcome marker.',targets:welcome?[[welcome.x,welcome.z]]:[],min:15,max:290,ideal:45,pitch:.025},
  {id:'boat-landing',name:'Boat Landing Road waterside',source:'Mapped water polygon edge and Boat Landing Rd',note:'A roadside lookout selected near an inherited water outline. The water geometry preserves the mapped boundary; bank vegetation, reflections and the lookout itself are interpretations.',observation:'Look along the water and wooded edge. Compare the open water colour under clear skies and overcast light.',targets:waterTargets(w,candidates,'Boat Landing Rd'),min:13,max:130,ideal:42,pitch:-.075,roads:['Boat Landing Rd']},
  {id:'east-woodland',name:'Eastern woodland outlook',source:'Inferred woodland district from inherited landcover and building footprints',note:'Farther east, the source-derived district field identifies areas with woodland character. The roadside composition combines mapped roads and inherited tree candidates rather than promising a particular trail or public access.',observation:'Look at how the scattered rural verge gives way to forest cover, and compare near trees with their simpler distant silhouettes.',targets:woodland,min:18,max:125,ideal:42,pitch:-.025,roads:['John Black Rd','Hastings Rd','Highway 204']},
  {id:'blair-water',name:'Blair Lake Road waterside',source:'Mapped water polygon edge and Blair Lake Rd',note:'This study pairs the source road with a nearby inherited water outline. The water feature is not assigned an unverified name, and the generated roadside viewpoint does not imply public shore access.',observation:'Explore the transition between asphalt, grassy verge and the water edge. Look for the changing terrain profile and vegetation.',targets:waterTargets(w,candidates,'Blair Lake Rd'),min:18,max:145,ideal:55,pitch:-.07,roads:['Blair Lake Rd']},
  {id:'nappan',name:'Nappan road bridge approach',source:'Nappan Rd bridge-tagged source road segments',note:'The southern road network includes mapped bridge-tagged sections. The current reconstruction follows inherited terrain and uses illustrative guardrails, not surveyed deck or structural elevations.',observation:'Follow the road alignment across the tagged span and observe how the surrounding landscape changes. The roadside camera is generated.',targets:bridge,min:15,max:105,ideal:30,pitch:-.075,roads:['Nappan Rd']},
 ]
 const result:RegionalStudy[]=[]
 const clear=(p:Point)=>p[0]>w.bounds[0]+5&&p[0]<w.bounds[2]-5&&p[1]>w.bounds[1]+5&&p[1]<w.bounds[3]-5&&!buildings.blocked(...p,.8)&&!water.blocked(...p,.8)&&roads.clearance(...p,12)>.55&&!w.rails.some(line=>line.slice(1).some((b,i)=>distSegment(...p,line[i],b)<2.7))
 for(const d of defs){
  if(!d.targets.length)continue
  const ranked:{c:Candidate;focus:Point;score:number}[]=[]
  for(const c of candidates){if(d.roads&&!d.roads.includes(c.road.name!))continue
   for(const focus of d.targets){const n=dist(c.point,focus);if(n<d.min||n>d.max)continue
    const toward=(c.point[0]-c.anchor[0])*(focus[0]-c.point[0])+(c.point[1]-c.anchor[1])*(focus[1]-c.point[1])
    // Prefer the shoulder on the subject's side of the road, so the view isn't through traffic.
    const score=Math.abs(n-d.ideal)+(toward<0?28:0)+Math.hypot(...c.point)*.001
    ranked.push({c,focus,score})
   }
  }
  ranked.sort((a,b)=>a.score-b.score||a.c.point[0]-b.c.point[0]||a.c.point[1]-b.c.point[1])
  for(const {c,focus} of ranked){if(!clear(c.point)||result.some(s=>dist(s.point,c.point)<180))continue
   const n=dist(c.point,focus),dx=(focus[0]-c.point[0])/n,dz=(focus[1]-c.point[1])/n
   let visible=true;for(let q=3;q<Math.min(n-2,70);q+=3)if(buildings.blocked(c.point[0]+dx*q,c.point[1]+dz*q,.4)){visible=false;break}
   if(!visible)continue
   const route=network.route(w.spawn,c.anchor,20);if(!route||route.endGap>12)continue
   result.push({id:d.id,name:d.name,road:c.road.name!,point:c.point,anchor:c.anchor,focus,pitch:d.pitch,source:d.source,note:d.note,observation:d.observation});break
  }
 }
 return result
}
const cache=new WeakMap<Overview,RegionalStudy[]>()
export function regionalStudiesFor(w:Overview,network?:RouteNetwork){let result=cache.get(w);if(!result){result=planRegionalStudies(w,network);cache.set(w,result)}return result}
