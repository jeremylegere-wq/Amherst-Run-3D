import * as T from 'three'
import {type Building,type Point} from './world.ts'
import {armouryMass,marketBays,historicOpeningCell} from './historic-downtown.ts'
import {interiorAnchor,type RoofSpec} from './landmark-roofs.ts'
export type V=[number,number,number]
export type BuildingProfile={kind:'court'|'post'|'baptist'|'trinity'|'civic'|'station'|'market'|'museum'|'armoury';stone:number;trim:number;storeys:number;roofColor:number;roof?:RoofSpec}
const profiles:Record<string,BuildingProfile>={
 'Court House':{kind:'court',stone:0xb17a65,trim:0xc3a48b,storeys:2,roofColor:0x4c4e50,roof:{shape:'hip',rise:3.0}},
 'Old Post Office':{kind:'post',stone:0xa57866,trim:0xbeb4a0,storeys:2,roofColor:0x4b5557,roof:{shape:'hip',rise:3.4}},
 'First Baptist Church':{kind:'baptist',stone:0xa36e59,trim:0xbf9d83,storeys:1,roofColor:0x4c4f52,roof:{shape:'cross',rise:4.4}},
 'Dominion Building':{kind:'civic',stone:0xb8b5a6,trim:0xd2cec1,storeys:2,roofColor:0x5e625e},
 'Station':{kind:'station',stone:0xa87860,trim:0xc8a585,storeys:1,roofColor:0x534e4c},
 "Trinity-St. Stephen's United Church":{kind:'trinity',stone:0xa66f5a,trim:0xbca58e,storeys:1,roofColor:0x55595a,roof:{shape:'cross',rise:4.1}},
 "Dayle's Dept. Store":{kind:'market',stone:0xa66a55,trim:0xc1a18a,storeys:3,roofColor:0x55534d},
 'Armoury':{kind:'armoury',stone:0xb9b5a6,trim:0x999487,storeys:2,roofColor:0x50575b},
 'County Museum':{kind:'museum',stone:0xd8d5c3,trim:0xe8e6d7,storeys:2,roofColor:0x4b5354,roof:{shape:'gable',rise:2.6}}
}
export const heritageNames=Object.keys(profiles).slice(0,6)
export const craftedNames=Object.keys(profiles)
export const profileFor=(b:Pick<Building,'name'>)=>profiles[b.name||'']
/** Interpret inherited flat roof masses as eave + roof without modifying source heights. */
export function landmarkMassing(b:Building){
 const p=profileFor(b),rise=p?.roof?Math.min(p.roof.rise,b.height*.40):0
 return {wallHeight:b.height-rise,roof:p?.roof?{...p.roof,rise}:undefined}
}
type Stamp={p:V;s:V;ry:number;color:T.Color}
type Face=(u:number,y:number,d:number)=>V
export type HistoricPanel=(kind:'shop'|'window',u:number,y:number,w:number,h:number,d:number,cell:number)=>boolean
type Style='round'|'pointed'|'square'|'fan'|'segment'
const GLASS=0x263b40,LIGHT=0xc5baa0,WOOD=0x63483b,ROOF=0x4d5656
/** Original landmark assemblies. Relief geometry and primitive instances are batched by tile. */
export class Heritage{
 private positions:number[]=[];private colors:number[]=[];private solids:Stamp[]=[];private cylinders:Stamp[]=[];private cones:Stamp[]=[];private squares:Stamp[]=[]
 private tri(a:V,b:V,c:V,col:number){const color=new T.Color(col);for(const v of [a,b,c]){this.positions.push(...v);this.colors.push(color.r,color.g,color.b)}}
 private quad(a:V,b:V,c:V,d:V,col:number){this.tri(a,b,c,col);this.tri(a,c,d,col)}
 private stamp(items:Stamp[],p:V,s:V,col:number,ry=0){if(s.every(v=>v>0&&Number.isFinite(v)))items.push({p,s,color:new T.Color(col),ry})}
 private box(p:V,s:V,col:number,ry=0){this.stamp(this.solids,p,s,col,ry)}
 private cyl(p:V,s:V,col:number,ry=0){this.stamp(this.cylinders,p,s,col,ry)}
 private cone(p:V,s:V,col:number,ry=0){this.stamp(this.cones,p,s,col,ry)}
 private pyramid(p:V,s:V,col:number,ry=0){this.stamp(this.squares,p,s,col,ry)}
 /** A depth-extruded triangular pediment; roof plane and fascia have separate relief. */
 private pediment(at:Face,u:number,y:number,w:number,h:number,d:number,depth:number,col:number,fill:number){
  const a=at(u-w/2,y,d),b=at(u+w/2,y,d),c=at(u,y+h,d),back=[at(u-w/2,y,d-depth),at(u+w/2,y,d-depth),at(u,y+h,d-depth)] as V[]
  this.tri(a,b,c,fill);this.quad(a,c,back[2],back[0],col);this.quad(c,b,back[1],back[2],col)
  const inset=w*.075,t=.10
  this.quad(a,c,at(u,y+h-t,d+.025),at(u-w/2+inset,y+t,d+.025),col)
  this.quad(c,b,at(u+w/2-inset,y+t,d+.025),at(u,y+h-t,d+.025),col)
 }
 facade(b:Building,a:Point,end:Point,base:number,top:number,nx:number,nz:number,front:boolean,detail=true,panel?:HistoricPanel){
  const p=profileFor(b);if(!p)return
  const dx=end[0]-a[0],dz=end[1]-a[1],len=Math.hypot(dx,dz),height=top-base
  if(len<1.2||height<1.5)return
  const ux=dx/len,uz=dz/len,ry=Math.atan2(nx,nz),at:Face=(u,y,d)=>[a[0]+ux*u+nx*d,base+y,a[1]+uz*u+nz*d]
  const box=(u:number,y:number,d:number,w:number,h:number,dep:number,c:number)=>this.box(at(u,y,d),[w,h,dep],c,ry)
  const col=p.stone,trim=p.trim,dark=0x69594b
  const museum=p.kind==='museum',market=p.kind==='market',church=p.kind==='baptist'||p.kind==='trinity'
  const band=(y:number,h:number,dep:number,c:number)=>box(len*.5,y,dep*.5,len+.03,h,dep,c)
  const pilaster=(u:number,y:number,h:number,w:number,dep:number=.23)=>{
   box(u,y+h/2,dep*.5,w,h,dep,trim);box(u,y+.12,dep*.65,w*1.37,.24,dep*1.3,trim);box(u,y+h-.10,dep*.7,w*1.53,.22,dep*1.4,trim)
  }
  // Layered plinth, apron and eave mouldings; large forms persist at mid LOD.
  band(.20,.40,.24,museum?0x9a9686:trim);band(.57,.13,.30,trim);band(height-.40,.20,.28,col);band(height-.22,.16,.44,trim);band(height-.06,.12,.51,trim)
  if(!church&&p.storeys>1)for(let s=1;s<p.storeys;s++)band(height*s/p.storeys,.15,.22,trim)
  if(detail&&!museum&&!(market&&front)){for(const u of [.12,len-.12])for(let y=.90;y<height-.6;y+=.71)box(u,y,.075,.27+(Math.floor(y/.71)%2)*.14,.58,.19,trim)}
  if(museum)for(const u of [.095,len-.095])box(u,height*.5,.075,.19,height-.55,.18,trim)
  if(detail&&(p.kind==='court'||p.kind==='civic'||market)&&len>3)for(let u=.20;u<len-.15;u+=.42)box(u,height-.52,.17,.19,.19,.25,trim)
  if(len<3)return
  const opening=(u:number,bottom:number,w:number,h:number,style:Style,door=false,stained=false)=>{
   if(h<.4||w<.3||bottom<.03||bottom+h>height+.02||u-w*.5<.13||u+w*.5>len-.13)return
   const r=w*.5,rise=style==='square'?0:style==='pointed'?Math.min(h*.43,r*1.38):style==='segment'?Math.min(h*.26,r*.52):Math.min(h*.42,r),spring=bottom+h-rise,border=detail?.14:.10
   const blind=style==='fan',body=door?WOOD:GLASS
   // Recess impression through a deep, dark surround and a second inset-look plane.
   box(u,(bottom+spring)/2,.065,w+.22,spring-bottom+.12,.11,dark)
   box(u,(bottom+spring)/2,.143,w,spring-bottom,.052,body)
   if(rise){
    const curve=(i:number,outer=false)=>{const t=i*Math.PI/16,c=Math.cos(t),y=style==='pointed'?1-.50*Math.abs(c)-.50*c*c:Math.sin(t);return [u+c*(r+(outer?border:0)),spring+y*(rise+(outer?border:0))]}
    for(let i=0;i<16;i++){const a=curve(i),b=curve(i+1),c=curve(i,true),d=curve(i+1,true)
     this.tri(at(u,spring,.181),at(a[0],a[1],.181),at(b[0],b[1],.181),blind?col:stained?0x475c65:GLASS)
     this.quad(at(a[0],a[1],.236),at(c[0],c[1],.236),at(d[0],d[1],.236),at(b[0],b[1],.236),i%4===0&&detail?trim:col)
     if(detail&&blind&&i%2===0){const q=curve(i+.5),t=curve(i+.62);this.tri(at(u,spring,.246),at(q[0],q[1],.246),at(t[0],t[1],.246),trim)}
    }
    if(detail)box(u,spring+rise+.05,.24,.20,.26,.15,trim)
   }else box(u,bottom+h+.07,.16,w+.27,.15,.27,trim)
   for(const side of [-1,1])box(u+side*(r+.06),(bottom+spring)/2,.153,border,spring-bottom+.06,.24,trim)
   box(u,bottom-.055,.18,w+.34,.12,.38,trim)
   if(door){
    box(u,(bottom+spring)/2,.193,.07,spring-bottom,.044,0x382e28)
    if(detail)for(const side of [-1,1]){box(u+side*w*.23,bottom+(spring-bottom)*.24,.196,w*.32,(spring-bottom)*.31,.036,0x866754);box(u+side*.11,bottom+(spring-bottom)*.43,.23,.06,.13,.08,0xbca476)}
   }else{
    if(stained){for(const side of [-1,1])for(let k=0;k<3;k++){box(u+side*w*.205,bottom+(k+.5)*(spring-bottom)/3,.184,w*.30,(spring-bottom)/3*.82,.029,[0x5e7274,0x846e42,0x625d77][(k+(side>0?1:0))%3])}}
    box(u,(bottom+spring)/2,.218,.056,spring-bottom,.038,stained?0x252c2a:LIGHT)
    box(u,bottom+(spring-bottom)*.54,.218,w,.058,.04,stained?0x252c2a:LIGHT)
    if(detail&&!stained&&!market){for(const side of [-1,1])box(u+side*w*.25,bottom+(spring-bottom)*.76,.202,.034,(spring-bottom)*.42,.028,LIGHT)}
   }
  }
  const steps=(u:number,w:number,count=3)=>{for(let i=0;i<count;i++)box(u,.07*(count-i),.28+i*.27,w,.14*(count-i),.36,0xb6ac9b)}
  if(p.kind==='court'&&front){
   const n=5,space=len/n,level=height*.48
   for(let i=0;i<n;i++){const u=(i+.5)*space,w=Math.min(1.54,space*.53)
    if(i===2){opening(u,.26,Math.min(2.05,space*.72),Math.min(level*.83,3.15),'round',true);steps(u,Math.min(3.4,space*.94));for(const side of [-1,1])for(let j=0;j<2;j++)pilaster(u+side*(space*.34+j*.23),.65,level*.77,.20,.44)
     if(detail)this.pediment(at,u,level*.88,Math.min(space*1.38,len*.50),.72,.49,.35,trim,col)}
    else opening(u,level*.16,w,level*.64,'fan')
    opening(u,level+level*.15,w,Math.min(3.0,(height-level)*.58),i===1||i===3?'fan':'square')
    if(detail&&i!==1&&i!==3)this.pediment(at,u,level+level*.15+Math.min(3.0,(height-level)*.58)+.10,Math.min(space*.82,w+.4),.45,.28,.19,trim,col)
   }
   return
  }
  if(p.kind==='post'&&front){
   const n=9,space=len/n,level=height*.50
   for(let i=0;i<n;i++){const u=(i+.5)*space,w=Math.min(1.14,space*.57),door=i===0||i===8
    opening(u,door?.22:level*.21,door?Math.min(1.40,space*.66):w,door?Math.min(2.85,level*.82):level*.57,'pointed',door)
    opening(u,level+level*.12,w,(height-level)*.67,'pointed')
    if(door)steps(u,space*.88,2)
   }
   return
  }
  if(p.kind==='civic'&&front){
   const space=len/7,level=height*.50,width=len*.82,cH=height*.76
   for(let i=0;i<7;i++){const u=(i+.5)*space,door=i===0;opening(u,door?.19:level*.22,Math.min(space*.58,door?1.7:1.35),door?3.0:level*.54,'square',door);opening(u,level+level*.16,Math.min(1.44,space*.58),level*.55,'square')}
   // Full-height Ionic interpretation, six distinct shafts, capitals and frieze.
   for(let i=0;i<6;i++){const u=len/2-width/2+i*width/5,rad=.30
    this.cyl(at(u,cH/2+.68,.76),[rad,cH,rad],0xb8b5a9,ry)
    box(u,.48,.76,.82,.26,.85,trim);box(u,.69,.76,.69,.19,.69,trim)
    box(u,cH+.67,.76,.90,.20,.86,trim);box(u,cH+.83,.76,1.03,.17,.94,trim)
    if(detail){for(let k=0;k<10;k++){const v=k*Math.PI/5;this.cyl(at(u+Math.cos(v)*rad,cH/2+.68,.76+Math.sin(v)*rad),[.018,cH*.95,.018],0x938f84,ry)}
     for(const side of [-1,1])this.cyl(at(u+side*.32,cH+.62,1.04),[.15,.20,.15],trim,ry)}
   }
   box(len*.5,cH+1.04,.71,width+1.2,.43,1.28,trim);box(len*.5,cH+1.31,.72,width+1.45,.18,1.46,trim)
   if(detail){for(let u=(len-width)/2;u<(len+width)/2;u+=.48)box(u,cH+1.04,1.37,.13,.26,.12,0x989487)}
   steps(space*.5,2.2);box(space*.5,3.45,.56,2.7,.19,1.4,0x626f62);this.cyl(at(space*.5,3.82,.81),[.30,.10,.30],0xc2b7a0,ry)
   return
  }
  if(church&&front){
   const n=p.kind==='baptist'?5:7,space=len/n
   for(let i=0;i<n;i++){const u=(i+.5)*space,entry=p.kind==='baptist'?i===1||i===n-2:i===1||i===Math.floor(n/2)
    if(entry){opening(u,.20,Math.min(space*.64,2.0),Math.min(height*.42,3.4),'pointed',true);steps(u,Math.min(space*.89,2.9));opening(u,height*.57,Math.min(space*.50,1.40),height*.29,'pointed',false,true)}
    else opening(u,height*.21,Math.min(space*.67,2.8),height*.64,'pointed',false,true)
    if(i<n-1){const q=(i+1)*space;box(q,height*.29,.27,.42,height*.58,.53,col);box(q,height*.59,.19,.50,.20,.64,trim);box(q,height*.70,.14,.32,height*.20,.30,col)}
   }
   if(detail&&len>12){const u=len*.5,w=Math.min(len*.29,7.1);this.pediment(at,u,height-.23,w,Math.min(2.0,height*.27),.39,.65,trim,col)}
   return
  }
  if(market&&front){
   const levels=height/3,bays=marketBays(len,height,detail?'near':'mid'),wood=0x4b564d,cream=0xc9b39a
   if(!bays.length)return
   band(levels*.96,.43,.46,wood);band(levels*.91,.08,.50,cream);band(levels*1.04,.13,.43,cream)
   band(height-.54,.29,.44,0x80604b);band(height-.22,.16,.62,trim)
   for(const [i,bay] of bays.entries()){
    const {u,width:w,entry,cell}=bay,head=levels*.84,baseY=.43,glazingH=head-baseY-.16
    // Inset glass is surrounded by deeply projecting, framed timber bays.
    box(u,(head+baseY)/2,.09,w,head-baseY,.15,0x3e4944)
    if(entry){
     opening(u,.17,Math.min(w*.75,2.15),Math.min(head-.22,3.15),'square',true)
     box(u,head-.25,.25,w*.86,.12,.20,cream)
     if(detail)steps(u,Math.min(w*.90,2.8),2)
    }else{
     if(!panel?.('shop',u,baseY+glazingH/2,w-.19,glazingH,.225,cell))box(u,baseY+glazingH/2,.211,w-.19,glazingH,.045,GLASS)
     box(u,.25,.245,w,.37,.32,wood)
     box(u,head-.06,.27,w,.13,.27,wood)
     box(u,baseY+glazingH*.72,.285,w-.14,.075,.11,cream)
     if(detail)for(const f of [-.17,.17])box(u+w*f,baseY+glazingH/2,.295,.065,glazingH,.09,wood)
    }
    for(const side of [-1,1]){
     box(u+side*(w/2-.035),head/2,.21,.16,head,.35,wood)
     if(detail){box(u+side*(w/2-.035),head-.20,.27,.26,.27,.42,cream);box(u+side*(w/2-.035),.19,.26,.26,.25,.40,cream)}
    }
    for(let f=1;f<3;f++){
     const bottom=levels*f+levels*.15,h=levels*.64,ww=Math.min(w*.64,2.1)
     if(!panel?.('window',u,bottom+h/2,ww+.28,h+.24,.085,historicOpeningCell(i,f)))opening(u,bottom,ww,h,f===2?'round':'segment')
     else if(detail){box(u,bottom-.075,.18,ww+.35,.13,.35,cream);box(u,bottom+h+.10,.095,ww*.90,.12,.16,trim)}
    }
    if(i<bays.length-1){const x=u+len/bays.length*.5;box(x,height*.65,.11,.20,height-levels-1.0,.24,col);if(detail)box(x,height-.64,.21,.36,.35,.34,trim)}
   }
   // A continuous fascia and inset transom line rather than generic blocks.
   if(detail)for(let x=.35;x<len-.3;x+=.56)box(x,height-.76,.22,.18,.24,.28,trim)
   return
  }
  if(museum&&front){
   const n=Math.max(3,Math.min(6,Math.round(len/3.1))),space=len/n,level=height*.5
   for(let i=0;i<n;i++){const u=(i+.5)*space,entry=i===Math.floor(n/2)
    if(entry){opening(u,.12,Math.min(space*.45,1.10),Math.min(2.15,level*.86),'square',true);steps(u,Math.min(space*.85,2.2),2)
     for(const side of [-1,1]){box(u+side*.78,1.17,.15,.24,1.78,.12,0x6c827f);pilaster(u+side*.99,.25,Math.min(2.40,level*.93),.16,.26)}this.pediment(at,u,Math.min(level*.92,2.45),2.35,.55,.47,.46,trim,col)}
    else opening(u,.38,Math.min(1.12,space*.55),level*.61,'square')
    opening(u,level+.23,Math.min(1.02,space*.49),level*.61,'square')
   }
   return
  }
  // Secondary elevations: style-appropriate rhythm rather than duplicating the front.
  const target=church?4.6:market?4.0:p.kind==='station'?4.7:3.6,n=Math.max(1,Math.min(12,Math.round(len/target))),space=len/n,level=height/p.storeys
  for(let i=0;i<n;i++){const u=(i+.5)*space
   if(church){opening(u,height*.19,Math.min(space*.52,1.80),height*.68,'pointed',false,true);if(detail&&i<n-1)box((i+1)*space,height*.38,.16,.30,height*.72,.36,col)}
   else if(p.kind==='station'){const door=front&&i%4===1;opening(u,door?.20:height*.24,Math.min(2.0,space*.67),door?height*.64:height*.51,'round',door);if(door)steps(u,2.2,1)}
   else for(let s=0;s<p.storeys;s++)opening(u,s*level+level*.18,Math.min(museum?1.05:1.35,space*.53),level*.59,market?'segment':p.kind==='post'?'pointed':p.kind==='court'?'round':'square')
  }
  if(p.kind==='station'&&len>12){
   const canopyY=height*.72
   for(const [u,e] of [[.3,len-.3]]){
    this.quad(at(u,canopyY+.5,.16),at(e,canopyY+.5,.16),at(e,canopyY,1.90),at(u,canopyY,1.90),ROOF)
    box(len/2,canopyY-.04,1.92,len-.4,.18,.17,trim)
    if(detail)for(let x=1.6;x<len-1.4;x+=3.8){box(x,canopyY-.83,.45,.16,1.65,.28,dark);this.quad(at(x-.10,canopyY-1.55,.22),at(x+.10,canopyY-1.55,.22),at(x+.10,canopyY,1.7),at(x-.10,canopyY,1.7),dark)}
   }
  }
 }
 /** The distinct stone entry, three arched portals, balcony and buttressed brick hall. */
 armoury(b:Building,base:number,front:number,detail:boolean,far=false){
  const mass=armouryMass(b,front);if(!mass)return
  const {at,entry,eave,tower,towers,split}=mass,p=b.points,a=p[front],q=p[(front+1)%4],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,sign=Math.sign(p.reduce((sum,v,i)=>{const n=p[(i+1)%p.length];return sum+v[0]*n[1]-n[0]*v[1]},0)),nx=uz*sign,nz=-ux*sign,ry=Math.atan2(nx,nz),stone=0xbab5a7,trim=0x979487,dark=0x55564e
  const point:Face=(u,y,d)=>[a[0]+ux*u+nx*d,base+y,a[1]+uz*u+nz*d]
  const box=(u:number,y:number,d:number,w:number,h:number,dep:number,c:number)=>this.box(point(u,y,d),[w,h,dep],c,ry)
  for(const t of towers){
   const u=(t.u+t.U)*.5*len,w=(t.U-t.u)*len,depth=Math.hypot(at(t.u,t.Vv,0)[0]-at(t.u,0,0)[0],at(t.u,t.Vv,0)[2]-at(t.u,0,0)[2])
   const v=at((t.u+t.U)/2,(t.v+t.Vv)/2,tower+.08);this.box([v[0],base+v[1],v[2]],[w+.30,.20,depth+.28],trim,ry)
   for(const side of [-1,1]){const v=at((t.u+t.U)/2+side*(t.U-t.u)*.33,t.Vv*.50,tower+.43);this.box([v[0],base+v[1],v[2]],[w*.24,.66,depth+.18],stone,ry)}
   if(far)continue
   box(u,tower-.42,.11,w+.08,.20,.28,trim)
   for(const y of [entry*.32,entry*.68,tower-.98]){
    box(u,y,.07,Math.min(w*.53,1.55),Math.min(y>entry?1.05:1.55,entry*.22),.14,GLASS)
    box(u,y,.16,.085,1.02,.09,trim);box(u,y-.54,.16,Math.min(w*.59,1.75),.13,.30,trim)
   }
   for(const side of [-1,1])box(u+side*w*.47,entry*.47,.15,.28,entry*.94,.36,stone)
  }
  if(far)return
  const space=len*.54/3,sy=entry*.40,r=Math.min(space*.38,1.7),bottom=.28
  for(let i=0;i<3;i++){
   const u=len*.23+(i+.5)*space
   // Outer stone voussoirs and side jambs project in front of a dark inset-look portal.
   box(u,(bottom+sy)/2,.09,r*2,sy-bottom,.17,0x4d453a)
   box(u,(bottom+sy)/2,.20,.055,sy-bottom,.08,0x272923)
   const n=detail?16:8
   for(let j=0;j<n;j++){const a=j*Math.PI/n,b=(j+1)*Math.PI/n,co=(ang:number,rad:number,d:number)=>point(u+Math.cos(ang)*rad,sy+Math.sin(ang)*rad,d)
    this.tri(point(u,sy,.18),co(a,r,.18),co(b,r,.18),dark)
    this.quad(co(a,r,.38),co(a,r+.26,.38),co(b,r+.26,.38),co(b,r,.38),j%3===0?trim:stone)
    this.quad(co(a,r,.18),co(a,r,.38),co(b,r,.38),co(b,r,.18),0x858176)
   }
   for(const s of [-1,1])box(u+s*(r+.13),(bottom+sy)/2,.27,.26,sy-bottom,.45,stone)
   if(detail)box(u,sy+r+.15,.37,.31,.36,.30,trim)
  }
  const balconyY=sy+r+.43
  box(len/2,balconyY,.39,len*.60,.27,.86,trim)
  box(len/2,balconyY+.70,.72,len*.60,.19,.22,stone)
  if(detail){const n=Math.round(len*.60/.49);for(let i=0;i<=n;i++)box(len*.20+len*.60*i/n,balconyY+.36,.72,.14,.61,.15,stone)}
  else box(len/2,balconyY+.36,.72,len*.60,.56,.14,stone)
  for(const u of [.30,.50,.70]){box(len*u,entry*.82,.10,1.65,1.08,.18,GLASS);box(len*u,entry*.82,.22,.074,1.08,.10,trim)}
  box(len/2,entry-.09,.12,len,.18,.32,trim)
  // Brick hall side walls with tall multi-pane glazing and regularly spaced stone buttresses.
  for(const u of [0,1]){
   const sideA=at(u,split,0),sideB=at(u,1,0),vx=sideB[0]-sideA[0],vz=sideB[2]-sideA[2],L=Math.hypot(vx,vz),sx=vx/L,sz=vz/L,ox=u===0?-ux:ux,oz=u===0?-uz:uz,ang=Math.atan2(ox,oz),n=Math.min(12,Math.max(4,Math.round(L/5.3)))
   const add=(x:number,y:number,d:number,w:number,h:number,depth:number,c:number)=>this.box([sideA[0]+sx*x+ox*d,base+y,sideA[2]+sz*x+oz*d],[w,h,depth],c,ang)
   for(let i=0;i<n;i++){const span=L/n,x=(i+.5)*span,wh=eave*.61,ww=Math.min(2.25,span*.62)
    add(x,eave*.53,.10,ww,wh,.20,GLASS);add(x,eave*.53-wh/2-.07,.16,ww+.24,.14,.31,trim)
    add(x,eave*.53,.23,ww,.075,.07,trim);add(x,eave*.53,.23,.07,wh,.07,trim)
    if(detail)for(const off of [-.28,.28])add(x+off*ww,eave*.53,.22,.05,wh,.07,trim)
    if(i<n-1){add((i+1)*span,eave*.39,.21,.39,eave*.75,.50,stone);if(detail)add((i+1)*span,eave*.79,.24,.54,.17,.60,trim)}
   }
  }
 }
 roof(b:Building,base:number,top:number,frontEdge:number,detail=true){
  const p=profileFor(b);if(!p||frontEdge<0)return
  const a=b.points[frontEdge],e=b.points[(frontEdge+1)%b.points.length],len=Math.hypot(e[0]-a[0],e[1]-a[1]);if(len<.1)return
  const ux=(e[0]-a[0])/len,uz=(e[1]-a[1])/len,sign=Math.sign(b.points.reduce((sum,v,i)=>{const q=b.points[(i+1)%b.points.length];return sum+v[0]*q[1]-q[0]*v[1]},0))
  const nx=uz*sign,nz=-ux*sign,ry=Math.atan2(nx,nz),at:Face=(u,y,d)=>[a[0]+ux*u+nx*d,y,a[1]+uz*u+nz*d]
  const anchor=(f:number,d:number,r:number)=>interiorAnchor(b,a,e,f,d,r)
  const pos=(q:Point,y:number):V=>[q[0],y,q[1]]
  const roofColor=p.roofColor
  const dormer=(u:number,w:number,h:number,d:number,pointed=false)=>{
   const q=anchor(u/len,d,w*.30);if(!q)return
   const frontD=-Math.hypot(q[0]-(a[0]+ux*u),q[1]-(a[1]+uz*u))+.5,y=top+.24
   this.box(at(u,y+h*.45,frontD),[w,h*.9,1.15],p.stone,ry);this.box(at(u,y+h*.44,frontD+.61),[w*.50,h*.54,.07],GLASS,ry)
   this.pediment(at,u,y+h*.90,w+.24,pointed?h*.62:h*.37,frontD+.67,1.38,p.trim,roofColor)
   if(detail)this.box(at(u,y+h*.45,frontD+.67),[.055,h*.52,.04],p.trim,ry)
  }
  const parapet=()=>{for(let i=0;i<b.points.length;i++){const a=b.points[i],e=b.points[(i+1)%b.points.length],length=Math.hypot(e[0]-a[0],e[1]-a[1]);this.box([(a[0]+e[0])/2,top+.23,(a[1]+e[1])/2],[length,.46,.29],p.stone,Math.atan2(-(e[1]-a[1]),e[0]-a[0]));this.box([(a[0]+e[0])/2,top+.49,(a[1]+e[1])/2],[length,.12,.39],p.trim,Math.atan2(-(e[1]-a[1]),e[0]-a[0]))}}
  if(p.kind==='post'){
   const q=anchor(.5,2.3,1.65);if(q){const h=5.8,w=3.35,y=top+h*.5
    this.box(pos(q,y),[w,h,w],p.stone,ry)
    for(const t of [.20,h*.46,h*.82,h-.10])this.box(pos(q,top+t),[w+.40,.21,w+.40],p.trim,ry)
    // The clock tower has four ornamental faces and a copper-toned cupola.
    const cy=top+h*.68,r=.73
    for(let i=0;i<4;i++){const ang=ry+i*Math.PI/2,fx=Math.sin(ang),fz=Math.cos(ang),tx=Math.cos(ang),tz=-Math.sin(ang)
     const local=(u:number,v:number,d=0):V=>[q[0]+fx*(w/2+.035+d)+tx*u,cy+v,q[1]+fz*(w/2+.035+d)+tz*u]
     for(let j=0;j<24;j++){const a=j*Math.PI/12,b=(j+1)*Math.PI/12;this.tri(local(0,0),local(r*Math.cos(a),r*Math.sin(a)),local(r*Math.cos(b),r*Math.sin(b)),0xe4dcc0);this.quad(local(r*Math.cos(a),r*Math.sin(a),.01),local((r+.10)*Math.cos(a),(r+.10)*Math.sin(a),.01),local((r+.10)*Math.cos(b),(r+.10)*Math.sin(b),.01),local(r*Math.cos(b),r*Math.sin(b),.01),p.trim)}
     for(let k=0;k<12;k++){const v=k*Math.PI/6;this.box(local(Math.cos(v)*.61,Math.sin(v)*.61,.025),[.043,.076,.032],0x3b3933,ang)}
     for(const [x,y] of [[-.32,.24],[.08,.53]]){const d=Math.hypot(x,y),tx=-y/d*.025,ty=x/d*.025;this.quad(local(tx,ty,.04),local(x+tx,y+ty,.04),local(x-tx,y-ty,.04),local(-tx,-ty,.04),0x353830)}
    }
    this.pyramid(pos(q,top+h+.78),[w*.81,1.8,w*.81],0x5d7770,ry+Math.PI/4);this.cyl(pos(q,top+h+1.63),[.72,.70,.72],0x6b8880,ry);this.cone(pos(q,top+h+2.26),[.88,1.15,.88],0x4e7469,ry)
    this.cyl(pos(q,top+h+3.0),[.05,.62,.05],0x645f4b)
   }
   dormer(len*.19,1.70,1.3,2.4,true);dormer(len*.81,1.70,1.3,2.4,true)
  }else if(p.kind==='baptist'){
   for(const [f,r,h] of [[.13,1.75,5.8],[.87,1.55,4.1]]){const q=anchor(f,2.1,r*.90);if(!q)continue
    this.cyl(pos(q,top-1.4+h*.48),[r,h+2.8,r],p.stone,ry)
    for(const y of [top-.8,top+h*.45,top+h-.2])this.cyl(pos(q,y),[r+.15,.24,r+.15],p.trim,ry)
    for(let k=0;k<6;k++){const ang=ry+k*Math.PI/3,fx=Math.sin(ang),fz=Math.cos(ang);this.box([q[0]+fx*(r+.015),top+h*.48,q[1]+fz*(r+.015)],[.31,h*.35,.08],GLASS,ang)}
    this.cone(pos(q,top+h+1.65),[r+.22,3.4,r+.22],roofColor,ry);this.cyl(pos(q,top+h+3.65),[.05,.71,.05],0x5f5c4d)
   }
  }else if(p.kind==='trinity'){
   const q=anchor(.86,2.8,2.0);if(q){const w=4.1,h=6.3
    this.box(pos(q,top+h/2-1),[w,h+2,w],p.stone,ry)
    for(const v of [.2,h*.55,h-.1])this.box(pos(q,top+v),[w+.38,.25,w+.38],p.trim,ry)
    for(let k=0;k<4;k++){const ang=ry+k*Math.PI/2,fx=Math.sin(ang),fz=Math.cos(ang),tx=Math.cos(ang),tz=-Math.sin(ang)
     for(const s of [-1,1]){const u=s*.58;this.box([q[0]+fx*(w/2+.05)+tx*u,top+h*.53,q[1]+fz*(w/2+.05)+tz*u],[.73,2.12,.09],GLASS,ang);this.box([q[0]+fx*(w/2+.13)+tx*u,top+h*.53,q[1]+fz*(w/2+.13)+tz*u],[.045,2.1,.045],p.trim,ang)}
     for(const u of [-1.65,-.55,.55,1.65])this.box([q[0]+fx*(w/2-.22)+tx*u,top+h+.37,q[1]+fz*(w/2-.22)+tz*u],[.68,.79,.55],p.stone,ang)
    }
   }
  }else if(p.kind==='court'){
   const w=Math.min(9,len*.63);this.pediment(at,len*.5,top-.12,w,1.6,.46,1.1,p.trim,p.stone)
   if(detail){for(const f of [.24,.76]){const q=anchor(f,4,0.45);if(q){this.box(pos(q,top+2.2),[.75,2.0,.80],p.stone,ry);this.box(pos(q,top+3.24),[.94,.18,.96],p.trim,ry)}}}
  }else if(p.kind==='civic'||p.kind==='market')parapet()
  else if(p.kind==='museum'){dormer(len*.5,Math.min(3.4,len*.25),1.65,1.3);for(const f of [.18,.82])dormer(len*f,1.20,1.05,1.7)}
  else if(p.kind==='station'){for(const f of [.27,.76]){const q=anchor(f,5,.44);if(q){this.box(pos(q,top+2.75),[.82,2.5,.82],p.stone,ry);this.box(pos(q,top+4.05),[1.04,.18,1.04],p.trim,ry)}}}
 }
 addTo(layer:T.Group,shadow=true){
  if(!this.positions.length&&!this.solids.length&&!this.cylinders.length&&!this.cones.length&&!this.squares.length)return
  const root=new T.Group();root.name='authored-landmark-details'
  if(this.positions.length){const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide}),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.computeVertexNormals();const relief=new T.Mesh(g,m);relief.name='architectural-relief';relief.castShadow=shadow;relief.receiveShadow=true;root.add(relief)}
  const material=new T.MeshStandardMaterial({roughness:.84}),o=new T.Object3D()
  for(const [geom,items,name] of [[new T.BoxGeometry(),this.solids,'mouldings'],[new T.CylinderGeometry(1,1,1,16),this.cylinders,'columns-and-turrets'],[new T.ConeGeometry(1,1,12),this.cones,'spire-roofs'],[new T.ConeGeometry(1,1,4),this.squares,'cupola-roof']] as const){
   if(!items.length){geom.dispose();continue}const mesh=new T.InstancedMesh(geom,material,items.length);mesh.name=name
   items.forEach((v,i)=>{o.position.set(...v.p);o.scale.set(...v.s);o.rotation.y=v.ry||0;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,v.color)});mesh.computeBoundingSphere();mesh.castShadow=shadow;mesh.receiveShadow=true;root.add(mesh)
  }
  layer.add(root)
 }
}
