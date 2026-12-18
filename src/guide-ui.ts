import {bearing,discoveryRadius,nearbyPlace,readDiscoveries,type Place} from './guide.ts'
import type {Point} from './world.ts'
const byId=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E
export class GuideUI {
 readonly dialog=byId<HTMLDialogElement>('field-guide')
 private list=byId('guide-list')
 private nearby=byId<HTMLButtonElement>('nearby-place')
 private status=byId('guide-status')
 private marker=byId('waypoint-status')
 private filter=byId<HTMLSelectElement>('guide-filter')
 private select?:Place
 private nearest?:Place
 private visited:Set<string>
 private target?:Place
 private position:Point=[0,0]
 private walking=false
 private lastNear=''
 private lastMarker=''
 private places:Place[]
 private pause:()=>void
 constructor(places:Place[],pause:()=>void){
  this.places=places;this.pause=pause
  let saved:unknown=null;try{saved=localStorage.getItem('amherst-discoveries-v1')}catch{}
  this.visited=readDiscoveries(saved,places)
  this.filter.onchange=()=>{this.select=this.visiblePlaces().find(p=>p.id===this.select?.id)??this.visiblePlaces()[0];this.render()}
  byId('guide-open').onclick=()=>this.open()
  byId('guide-close').onclick=()=>this.dialog.close()
  this.nearby.onclick=()=>this.inspect()
  byId('guide-waypoint').onclick=()=>{if(this.select){this.target=this.select;this.lastMarker='';this.dialog.close();this.updateMarker()}}
  byId('guide-discover').onclick=()=>{if(this.select&&this.walking&&Math.hypot(this.position[0]-this.select.point[0],this.position[1]-this.select.point[1])<=discoveryRadius){this.discover(this.select);if(this.filter.value==='unvisited')this.filter.value=this.select.regional?'regional':this.select.trail?'district':'all';this.render()}}
  byId('waypoint-clear').onclick=()=>{this.target=undefined;this.updateMarker()}
 }
 clearWaypoint(){this.target=undefined;this.updateMarker()}
 get selectedPlace(){return this.select}
 get waypoint(){return this.target}
 get count(){return this.visited.size}
 hasVisited(id:string){return this.visited.has(id)}
 get near(){return this.nearest}
 open(place?:Place){
  this.pause();this.select=place??this.nearest??this.select??this.places[0]
  if(this.select&&!this.visiblePlaces().some(p=>p.id===this.select?.id))this.filter.value=this.select.regional?'regional':this.select.trail?'district':'all'
  if(!this.dialog.open)this.dialog.showModal()
  this.render()
 }
 inspect(){if(this.nearest&&this.walking){this.discover(this.nearest);this.open(this.nearest)}else this.open()}
 private discover(p:Place){this.visited.add(p.id);try{localStorage.setItem('amherst-discoveries-v1',JSON.stringify([...this.visited]))}catch{}}
 private visiblePlaces(){return this.places.filter(p=>this.filter.value==='district'?p.trail:this.filter.value==='regional'?p.regional:this.filter.value==='unvisited'?!this.visited.has(p.id):true)}
 private render(){
  this.status.textContent=this.visited.size+' / '+this.places.length+' places visited'
  const trail=this.places.filter(p=>p.trail);byId('trail-progress').textContent=trail.filter(p=>this.visited.has(p.id)).length+' / '+trail.length+' district stops visited'
  const regional=this.places.filter(p=>p.regional);byId('regional-progress').textContent=regional.filter(p=>this.visited.has(p.id)).length+' / '+regional.length+' regional studies visited'
  this.list.replaceChildren()
  for(const p of this.visiblePlaces()){
   const b=document.createElement('button');b.type='button';b.className='guide-entry';b.dataset.placeId=p.id;b.setAttribute('aria-pressed',String(p.id===this.select?.id))
   const title=document.createElement('span'),state=document.createElement('small');title.textContent=p.name;state.textContent=this.visited.has(p.id)?'Visited':p.kind;b.append(title,state);b.onclick=()=>{this.select=p;this.render();this.list.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({preventScroll:true})};this.list.append(b)
  }
  const p=this.select;byId('guide-detail').hidden=!p;if(!p)return
  byId('guide-place-name').textContent=p.name;byId('guide-category').textContent=p.kind
  byId('guide-note').textContent=p.note
  const study=p.regional;byId('guide-study').hidden=!study;byId('guide-view').hidden=!study
  if(study){byId('guide-source').textContent=study.source+' · '+study.road;byId('guide-observation').textContent=study.observation}

  byId('guide-distance').textContent=Math.round(Math.hypot(this.position[0]-p.point[0],this.position[1]-p.point[1]))+' m away · '+bearing(this.position,p.point)
  const ref=byId<HTMLAnchorElement>('guide-reference');ref.hidden=!p.reference;if(p.reference)ref.href=p.reference
  const discover=byId<HTMLButtonElement>('guide-discover'),visited=this.visited.has(p.id)
  discover.hidden=visited||!this.walking||Math.hypot(this.position[0]-p.point[0],this.position[1]-p.point[1])>discoveryRadius
 }
 private updateMarker(){
  const p=this.target;this.marker.hidden=!p
  if(!p)return
  const d=Math.hypot(p.point[0]-this.position[0],p.point[1]-this.position[1])
  const text=p.name+' · '+(d<1000?Math.round(d)+' m':(d/1000).toFixed(1)+' km')+' · '+bearing(this.position,p.point)
  if(text!==this.lastMarker){byId('waypoint-text').textContent=text;this.lastMarker=text}
 }
 update(position:Point,walking:boolean,started:boolean){
  this.position=position;this.walking=walking&&started;this.nearest=this.walking?nearbyPlace(this.places,position):undefined
  const p=this.nearest,key=p?p.id+'|'+this.visited.has(p.id):''
  if(key!==this.lastNear){this.nearby.hidden=!p;if(p)this.nearby.textContent='E · '+p.name+(this.visited.has(p.id)?' · Revisit':' · Discover');this.lastNear=key}
  this.updateMarker()
  if(this.dialog.open&&this.select){byId('guide-discover').hidden=this.visited.has(this.select.id)||!this.walking||Math.hypot(this.position[0]-this.select.point[0],this.position[1]-this.select.point[1])>discoveryRadius}
 }
}

