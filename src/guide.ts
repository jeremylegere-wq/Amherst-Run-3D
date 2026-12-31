import {districtDefinition} from './districts.ts'
import {center,type Overview,type Point} from './world.ts'
import {crossingsFor} from './railway.ts'
import {regionalStudiesFor,type RegionalStudy} from './regional-studies.ts'
import type {RouteNetwork} from './routes.ts'
export type Place={id:string;name:string;kind:string;point:Point;note:string;reference?:string;trail?:boolean;regional?:RegionalStudy}
/** A small hand-curated field guide anchored only to inherited source features. */
const buildingNotes:Record<string,{display?:string;kind:string;note:string;reference?:string}>={
 'Court House':{kind:'Heritage',note:'Explore the five-bay civic façade, fan-shaped masonry detail, layered cornice and interpreted central entry. The mapped footprint anchors this original model.',reference:'https://courts.ns.ca/education/history-of-nova-scotia-courts'},
 'Old Post Office':{kind:'Heritage',note:'Look for the nine-bay Gothic-inspired façade, matching doors, slate-toned roof and copper-toned clock-tower cupola.',reference:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=7268'},
 'First Baptist Church':{kind:'Heritage',note:'Tall pointed windows, paired turrets and sandstone-inspired surfaces distinguish this model.',reference:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8260'},
 'Dominion Building':{kind:'Heritage',note:'A columned entrance and a restrained classical façade distinguish the interpreted building.',reference:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=14641'},
 'Station':{display:'Railway Station',kind:'Railway heritage',note:'The long masonry station is anchored to the mapped footprint; the roof, arched openings and canopy are original interpretations.',reference:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=4564'},
 "Trinity-St. Stephen's United Church":{kind:'Heritage',note:'Look for the square castellated tower and tall pointed openings of the interpreted exterior.',reference:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8275'},
 'County Museum':{kind:'Culture',note:'The Grove Cottage profile interprets timber cladding, a classical doorway, dormers and contrasting trim using the inherited footprint.'},
 'Armoury':{kind:'Civic landmark',note:'Twin masonry towers, a three-arch entry, balcony and gambrel-roof brick hall interpret documented exterior features.',reference:'https://www.pc.gc.ca/apps/dfhd/page_fhbro_eng.aspx?id=3734'},
 'Amherst Stadium':{kind:'Recreation',note:'The stadium is marked by its mapped footprint and name. The current model represents the exterior mass, not its interior rink.'},
 'Four Fathers Memorial Library':{kind:'Civic landmark',note:'A named civic building from the geographic snapshot. The model is generalised.'},
 "Dayle's Dept. Store":{kind:'Commercial streetscape',note:'The mapped market building has an layered timber shopfront, illustrated glazing, upper sash windows and projecting cornices. Current occupancy and façade dimensions are not verified.'},
 'Amherst Shopping Centre':{kind:'Commercial streetscape',note:'Explore this mapped commercial footprint and surrounding streets. Building materials and signs are interpretations of the source data.'},
}
export function buildGuide(w:Overview,network?:RouteNetwork):Place[]{
 const out:Place[]=[]
 for(const name of ['Victoria Square','Dickey Park','Curry Park','Amherst Rotary Park','Christie Park']){
  const p=w.parks.find(p=>p.name===name);if(!p)continue
  out.push({id:'park:'+name,name,kind:'Public space',point:center(p.points),note:name==='Victoria Square'?'The centre of this digital Amherst. The park outline and nearby memorial location come from the source map; modeled paths, benches and monument details are illustrative.':'A named park in the inherited map. Its paths, seating and planting are generated within the mapped open-space boundary; they are not a surveyed inventory of facilities.'})
 }
 const memorial=w.landmarks.find(l=>l.kind==='cenotaph')
 if(memorial)out.push({id:'memorial',name:memorial.name,kind:'Memorial',point:[memorial.x,memorial.z],note:'The inherited map identifies the memorial location. The monument geometry and its surroundings are interpretive additions.'})
 for(const [label,meta] of Object.entries(buildingNotes)){
  const b=w.buildings.find(b=>b.name===label);if(!b)continue
  out.push({id:'building:'+label,name:meta.display??label,kind:meta.kind,point:center(b.points),note:meta.note,reference:meta.reference})
 }
 const c=crossingsFor(w).find(c=>c.name==='Victoria St W')
 if(c)out.push({id:'rail:victoria',name:'Victoria Street West railway',kind:'Rail infrastructure',point:[c.x,c.z],note:'The source road and rail centrelines intersect here. The visible track deck and grooves are inferred details, not a verified inventory of operating railway crossings or signals.'})
 for(const stop of w.districtStops??[]){const d=districtDefinition(stop.kind);out.push({id:'district:'+stop.kind,name:d.label+' · '+stop.road,kind:'District trail',point:stop.point,trail:true,note:d.note+' This is a visual interpretation of mapped features, not official zoning or a surveyed facility.'})}
 for(const study of regionalStudiesFor(w,network))out.push({id:'regional:'+study.id,name:study.name,kind:'Regional study',point:study.point,note:study.note,regional:study})
 return out
}
export const discoveryRadius=85
export function nearbyPlace(places:Place[],p:Point,radius=discoveryRadius):Place|undefined{
 let best=radius,result:Place|undefined
 for(const place of places){const d=Math.hypot(place.point[0]-p[0],place.point[1]-p[1]);if(d<=best){best=d;result=place}}
 return result
}
export function readDiscoveries(value:unknown,places:Place[]):Set<string>{
 try{const parsed=typeof value==='string'?JSON.parse(value):value,valid=new Set(places.map(p=>p.id));return new Set(Array.isArray(parsed)?parsed.filter((id):id is string=>typeof id==='string'&&valid.has(id)):[])}catch{return new Set()}
}
export function bearing(from:Point,to:Point){const angle=(Math.atan2(to[0]-from[0],from[1]-to[1])*180/Math.PI+360)%360;return ['N','NE','E','SE','S','SW','W','NW'][Math.round(angle/45)%8]}

