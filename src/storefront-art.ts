import * as T from 'three'
import {SHOP_STYLES,SHOP_GLASS_ATLAS,SHOP_SIGN_ATLAS} from './storefront.ts'
import {seeded} from './world.ts'

function canvas(w:number,h:number){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
type Atlas={columns:number;rows:number;cellWidth:number;cellHeight:number;gutter:number}
/** Replicate edge pixels into gutters. Mip filtering remains stable at normal viewing distances. */
function stamp(atlas:HTMLCanvasElement,cell:HTMLCanvasElement,id:number,a:Atlas){
 const g=atlas.getContext('2d')!,x=(id%a.columns)*a.cellWidth,y=Math.floor(id/a.columns)*a.cellHeight,p=a.gutter,w=a.cellWidth-p*2,h=a.cellHeight-p*2
 g.drawImage(cell,x+p,y+p,w,h)
 g.drawImage(cell,0,0,1,cell.height,x,y+p,p,h);g.drawImage(cell,cell.width-1,0,1,cell.height,x+p+w,y+p,p,h)
 g.drawImage(cell,0,0,cell.width,1,x+p,y,w,p);g.drawImage(cell,0,cell.height-1,cell.width,1,x+p,y+p+h,w,p)
 for(const [sx,sy,dx,dy] of [[0,0,x,y],[cell.width-1,0,x+p+w,y],[0,cell.height-1,x,y+p+h],[cell.width-1,cell.height-1,x+p+w,y+p+h]])g.drawImage(cell,sx,sy,1,1,dx,dy,p,p)
}
function signCell(i:number){
 const style=SHOP_STYLES[i],c=canvas(512,128),g=c.getContext('2d')!,r=seeded(4011+i)
 g.fillStyle=style.sign;g.fillRect(0,0,512,128)
 // Painted signboard grain: original, subtle strokes rather than photographic marks.
 for(let k=0;k<450;k++){g.fillStyle=r()<.5?'rgba(255,244,216,.045)':'rgba(10,15,12,.045)';g.fillRect(r()*512,r()*128,3+r()*40,.6+r()*1.5)}
 g.strokeStyle=style.accent;g.lineWidth=i===2||i===5?3:4;g.strokeRect(7,7,498,114)
 g.strokeStyle=style.ink;g.lineWidth=1.2;g.strokeRect(13,13,486,102)
 const classic=i===0||i===3||i===4
 g.font=(classic?'bold 62px Georgia':'bold 55px sans-serif');g.textBaseline='middle';g.textAlign='center'
 g.fillStyle='rgba(13,20,16,.40)';g.fillText(style.label,257,68,437);g.fillStyle=style.ink;g.fillText(style.label,256,64,437)
 return c
}
function displayCell(i:number,variant:number){
 const style=SHOP_STYLES[i],c=canvas(256,256),glow=canvas(256,256),g=c.getContext('2d')!,e=glow.getContext('2d')!,r=seeded(9893+i*159+variant*421)
 const rect=(x:number,y:number,w:number,h:number,color:string)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
 const glowRect=(x:number,y:number,w:number,h:number,color:string)=>{e.fillStyle=color;e.fillRect(x,y,w,h)}
 const path=(p:number[][],color:string)=>{g.fillStyle=color;g.beginPath();p.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
 const grad=g.createLinearGradient(0,0,0,256);grad.addColorStop(0,'#524f42');grad.addColorStop(.24,'#343c39');grad.addColorStop(.7,'#3d4741');grad.addColorStop(1,'#222c2a')
 g.fillStyle=grad;g.fillRect(0,0,256,256);e.fillStyle='#080a0a';e.fillRect(0,0,256,256)
 // Recess-like perspective, original silhouettes and warm ceiling light. This is a painted view,
 // not an accessible interior or reflection of real shop contents.
 path([[0,0],[47,36],[209,36],[256,0]],'#7c7560')
 path([[0,0],[47,36],[47,204],[0,256]],'#384843')
 path([[256,0],[209,36],[209,204],[256,256]],'#2b3837')
 path([[0,256],[47,204],[209,204],[256,256]],'#6e6652')
 rect(47,36,162,168,'#4a4c40');rect(47,36,162,8,'#353c35')
 rect(68,51,120,6,'#a79d75');glowRect(68,51,120,6,'#b29656')
 if(i===3||i===4){
  // Small tables, chairs and a counter, deliberately abstract.
  rect(58,91,140,54,'#73644b');rect(58,91,140,8,'#c3ac82');rect(68,105,120,36,'#5b5041')
  for(let k=0;k<4;k++){const x=76+k*31;rect(x,111,22,25,'#7c7a65');rect(x+2,114,18,2,'#a9aa87')}
  for(let k=0;k<2;k++){
   const x=48+k*104+(variant?11:0),y=173+(k%2)*11
   rect(x,y-27,20,47,'#352e28');rect(x+53,y-22,19,41,'#352e28')
   rect(x+16,y+5,45,4,'#967653');rect(x+35,y+7,5,50,'#564939')
   g.fillStyle='#c5a77c';g.beginPath();g.ellipse(x+38,y,28,9,0,0,Math.PI*2);g.fill()
   rect(x+32,y-15,10,11,'#d2c2a0')
   const px=x+38;rect(px,56,1.8,21,'#352f2a');path([[px-11,77],[px+11,77],[px+16,91],[px-16,91]],style.accent);rect(px-9,91,18,3,'#e1cc98');glowRect(px-10,91,20,4,'#d4ad65')
  }
 }else if(i===5||i===2){
  // Service and contemporary display windows: simple counter, framed neutral artwork and plants.
  rect(64,67,57,60,'#353f3d');rect(69,72,47,50,'#9b9f87');rect(75,80,35,10,'#d6be94');rect(75,97,24,15,'#677c77')
  rect(142,82,48,42,'#3f4d48');rect(146,86,40,34,'#87988b');rect(150,90,32,8,'#bac6b2');rect(150,102,27,13,'#53665f')
  rect(54,151,146,37,'#777464');rect(52,148,150,9,'#b1a68b');rect(74,137,38,11,'#263b3a');rect(80,122,26,18,'#344c4a');rect(83,125,20,12,'#91a4a0')
  for(let k=0;k<2;k++){const x=k?205:27;rect(x-8,199,16,30,'#967d59');for(let n=0;n<8;n++){g.fillStyle=n%2?'#627b57':'#80966b';g.beginPath();g.ellipse(x+(r()-.5)*25,190-r()*28,5+r()*6,12+r()*8,(r()-.5)*2,0,Math.PI*2);g.fill()}}
 }else{
  // Generic merchandise silhouettes, no real products or storefront brands.
  for(let j=0;j<3;j++){
   const y=92+j*39;rect(54,y+18,148,5,'#1f2a29');rect(54,y+15,148,4,'#a58f67')
   for(let x=61;x<195;){const w=8+r()*15,h=8+r()*22,palette=['#a99774','#6e877d','#ad795d','#b7ad91','#798486','#6d554b'];rect(x,y+15-h,w,h,palette[Math.floor(r()*palette.length)]);rect(x+2,y+17-h,w-4,3,'#d7c4a1');x+=w+4}
  }
  rect(54,196,148,21,'#635f4b');rect(54,196,148,5,'#ac9770')
  // Raised display volume.
  rect(variant?148:62,169,44,26,'#343b35');rect(variant?148:62,167,44,4,style.accent)
 }
 // Muted glass-overlay: cool vertical gradient and an off-centre reflection band.
 const glass=g.createLinearGradient(0,0,0,256);glass.addColorStop(0,'rgba(150,184,191,.38)');glass.addColorStop(.48,'rgba(120,155,165,.14)');glass.addColorStop(1,'rgba(51,88,92,.28)');g.fillStyle=glass;g.fillRect(0,0,256,256)
 path([[10,0],[40,0],[170,256],[147,256]],'rgba(204,223,218,.13)');path([[48,0],[58,0],[190,256],[181,256]],'rgba(220,230,219,.075)')
 rect(0,0,256,5,'rgba(197,211,200,.32)');rect(0,250,256,6,'rgba(18,32,33,.38)')
 // Warm tint is deliberately weak; only lamps and ceiling strips emit at night.
 return {c,glow}
}
function texture(c:HTMLCanvasElement){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
export function createStorefrontMaterials(){
 const a=SHOP_GLASS_ATLAS,b=SHOP_SIGN_ATLAS,g=canvas(a.columns*a.cellWidth,a.rows*a.cellHeight),em=canvas(g.width,g.height),sign=canvas(b.columns*b.cellWidth,b.rows*b.cellHeight)
 const fill=(c:HTMLCanvasElement,color:string)=>{const x=c.getContext('2d')!;x.fillStyle=color;x.fillRect(0,0,c.width,c.height)}
 fill(g,'#3c4b48');fill(em,'#080a09');fill(sign,'#635c4b')
 for(let i=0;i<SHOP_STYLES.length;i++){
  stamp(sign,signCell(i),i,b)
  for(let j=0;j<2;j++){const {c,glow}=displayCell(i,j);stamp(g,c,i*2+j,a);stamp(em,glow,i*2+j,a)}
 }
 return {shopWindow:new T.MeshStandardMaterial({color:0xffffff,map:texture(g),emissive:0xffe3ba,emissiveMap:texture(em),emissiveIntensity:0,roughness:.5,metalness:.04,side:T.DoubleSide}),
 shopSign:new T.MeshStandardMaterial({color:0xffffff,map:texture(sign),roughness:.87,side:T.DoubleSide})}
}

/** Residential glazing uses a separate shared atlas: three privacy patterns, two illumination
 * choices, and two empty/neutral panes. No real interiors or occupancy are represented. */
export const HOUSE_GLASS_ATLAS={columns:4,rows:2,cellWidth:128,cellHeight:128,gutter:5} as const
export function createHouseWindowMaterial(){
 const a=HOUSE_GLASS_ATLAS,c=canvas(a.columns*a.cellWidth,a.rows*a.cellHeight),em=canvas(c.width,c.height)
 for(let index=0;index<8;index++){
  const lit=index>=4,pattern=index%4,cell=canvas(128,128),mask=canvas(128,128),g=cell.getContext('2d')!,e=mask.getContext('2d')!
  const bg=g.createLinearGradient(0,0,0,128);bg.addColorStop(0,'#8b9c9c');bg.addColorStop(.25,'#5b777c');bg.addColorStop(1,'#334950');g.fillStyle=bg;g.fillRect(0,0,128,128)
  e.fillStyle=lit?'#97764d':'#030404';e.fillRect(0,0,128,128)
  if(pattern===0||pattern===1){
   const curtain=pattern===0?'#b9af97':'#9eaaa4',shadow=pattern===0?'#827b6c':'#6d7c77'
   for(const side of [0,1]){const x=side?101:0;g.fillStyle=curtain;g.fillRect(x,0,27,128);for(let k=3;k<27;k+=7){g.fillStyle=shadow;g.fillRect(x+k,0,2,128)}}
   if(lit){e.fillStyle='#655d46';e.fillRect(0,0,27,128);e.fillRect(101,0,27,128)}
  }else if(pattern===2){
   g.fillStyle='#a3a99a';g.fillRect(0,2,128,93);for(let y=5;y<95;y+=9){g.fillStyle='#677973';g.fillRect(0,y,128,2);g.fillStyle='#c0c0a9';g.fillRect(0,y+2,128,1)}
   if(lit){e.fillStyle='#494330';e.fillRect(0,0,128,95);for(let y=5;y<95;y+=9){e.fillStyle='#bb9560';e.fillRect(0,y,128,2)}}
  }else{
   g.fillStyle='rgba(164,190,193,.25)';g.beginPath();g.moveTo(6,0);g.lineTo(24,0);g.lineTo(101,128);g.lineTo(89,128);g.fill()
  }
  g.fillStyle='rgba(193,213,211,.13)';g.fillRect(0,0,128,10)
  stamp(c,cell,index,a);stamp(em,mask,index,a)
 }
 return new T.MeshStandardMaterial({color:0xffffff,map:texture(c),emissive:0xffdeb0,emissiveMap:texture(em),emissiveIntensity:0,roughness:.44,metalness:.06,side:T.DoubleSide})
}
