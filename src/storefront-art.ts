import {COMMERCIAL_CELL_START,COMMERCIAL_CELL_COUNT,commercialCellStyle,commercialCellLit,commercialArchTop,commercialPaneReflectivity} from './commercial-facades.ts'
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

/** A single original atlas includes complete window casing, sash, glass, privacy patterns and doors.
 * 32 domestic window cells (16 day + 16 lit), eight doors and 24 commercial/civic window cells. Texture-space trim means mobile
 * glass, architraves, lintels and door panels take two triangles instead of multiple boxes. */
export const HOUSE_GLASS_ATLAS={columns:8,rows:8,cellWidth:128,cellHeight:128,gutter:5} as const
/** Reflectivity authored in cell space, glass only: no polish on timber frames or solid doors. */
export function housePaneReflectivity(index:number,x:number,y:number){
 const inside=(a:number,b:number,w:number,h:number)=>x>=a&&x<a+w&&y>=b&&y<b+h
 if(index>=COMMERCIAL_CELL_START)return commercialPaneReflectivity(index,x,y)
 if(index<0)return 0
 if(index>=32){
  if(index%3===1||!inside(32,25,64,38)||inside(62,25,4,38)||index%2===0&&inside(32,43,64,3))return 0
  return .83
 }
 if(!inside(19,17,90,95))return 0
 const style=Math.floor((index%16)/4),privacy=index%4
 if(style===3?(inside(61,15,7,100)||inside(19,65,90,5)):inside(17,62,94,7)||((style===1||style===2)&&(inside(47,15,3,style===2?48:100)||inside(77,15,3,style===2?48:100)||inside(17,38,94,3)||style===1&&inside(17,89,94,3))))return 0
 if(privacy<2&&(inside(19,17,16,95)||inside(93,17,16,95)))return .46
 if(privacy===2&&inside(19,17,90,69))return .38
 return .90
}
/** Straight RGBA storage avoids losing painted RGB when reflection mask is zero.
 * Reverse canvas rows for WebGL UV orientation; preserve existing guttered atlas. */
function packedHouseAtlas(c:HTMLCanvasElement){
 const a=HOUSE_GLASS_ATLAS,{width:w,height:h}=c,src=c.getContext('2d')!.getImageData(0,0,w,h).data,data=new Uint8Array(src.length)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const col=Math.floor(x/a.cellWidth),row=Math.floor(y/a.cellHeight),index=row*a.columns+col,
   local=(v:number,size:number)=>Math.max(0,Math.min(127.999,128*((v%size)+.5-a.gutter)/(size-2*a.gutter))),
   i=(y*w+x)*4,j=((h-1-y)*w+x)*4
  data[j]=src[i];data[j+1]=src[i+1];data[j+2]=src[i+2];data[j+3]=Math.round(housePaneReflectivity(index,local(x,a.cellWidth),local(y,a.cellHeight))*255)
 }
 const t=new T.DataTexture(data,w,h,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
 return t
}
/** Original stone, segmental-arch and metal sash studies, drawn into existing spare cells.
 * The depth is painted into the atlas; near road-facing sills and lintels use real relief. */
function commercialWindowArt(index:number){
 const style=commercialCellStyle(index),variant=style%4,lit=commercialCellLit(index),segmental=style>=4&&style<8,metal=style>=8,
 cell=canvas(128,128),glow=canvas(128,128),g=cell.getContext('2d')!,e=glow.getContext('2d')!,r=seeded(31010+style)
 const rect=(x:number,y:number,w:number,h:number,col:string)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 const mask=(x:number,y:number,w:number,h:number,col:string)=>{e.fillStyle=col;e.fillRect(x,y,w,h)}
 const surround=segmental?'#a39481':metal?'#626b69':variant%2?'#b7b3a4':'#c7bdab',light=metal?'#c3ccca':'#e9dfc9',dark=metal?'#353f40':'#706a5f'
 rect(0,0,128,128,dark);rect(3,2,122,123,surround);rect(4,3,120,3,light);rect(4,4,3,116,light)
 rect(10,10,108,108,segmental?'#86715e':metal?'#414a48':'#969084')
 if(segmental){
  // Discrete voussoirs and a centred keystone above a gently curved reveal.
  for(let i=0;i<7;i++){const x=9+i*16,y=13+Math.abs(3-i)*1.8;rect(x,y,14,11, i===3?'#c4b6a1':i%2?'#997c65':'#b29173')}
  rect(58,4,12,14,'#c8bba5')
 }else{rect(5,6,118,11,light);rect(7,17,114,3,dark);if(style<4)rect(2,3,124,4,surround)}
 rect(12,18,104,96,'#303b3d');rect(15,20,98,94,'#51595a')
 const path=(ctx:CanvasRenderingContext2D)=>{ctx.beginPath();ctx.moveTo(18,111);ctx.lineTo(18,commercialArchTop(style,18));for(let x=18;x<=110;x+=2)ctx.lineTo(x,commercialArchTop(style,x));ctx.lineTo(110,111);ctx.closePath()}
 path(g);g.save();g.clip()
 const glass=g.createLinearGradient(0,18,25,112);glass.addColorStop(0,'#45595f');glass.addColorStop(.13,'#789399');glass.addColorStop(.50,'#52676b');glass.addColorStop(.87,'#263a40');glass.addColorStop(1,'#1f3034');g.fillStyle=glass;g.fillRect(18,12,92,100)
 if(variant===3){rect(18,18,92,54,'#a4a7a0');for(let y=24;y<73;y+=5){rect(18,y,92,1,'#7a817d');rect(18,y+1,92,1,'#c0bfb3')}}
 else{g.fillStyle='rgba(184,204,206,.15)';g.beginPath();g.moveTo(22,20);g.lineTo(42,14);g.lineTo(99,111);g.lineTo(84,111);g.closePath();g.fill()}
 rect(18,commercialArchTop(style,64),92,4,'rgba(20,30,32,.34)');g.restore()
 mask(0,0,128,128,'#000000')
 if(lit){path(e);e.fillStyle=variant===3?'#554a39':'#937147';e.fill();mask(24,80,82,12,'#b5975b')}
 const sash=metal?'#a1b0b3':variant%2?'#b0bab7':'#d6d8ca'
 const bar=(x:number,y:number,w:number,h:number)=>{rect(x,y,w,h,sash);rect(x,y,w,1,light);rect(x+w-1,y,1,h,dark);mask(x,y,w,h,'#000000')}
 bar(62,segmental?17:22,4,segmental?94:89);bar(18,61,92,6)
 if(variant===1){bar(40,24,4,87);bar(84,24,4,87)}if(variant===2)bar(18,39,92,4)
 rect(11,112,106,5,dark);rect(3,117,122,5,light);rect(5,122,118,4,dark)
 for(let i=0;i<230;i++){const x=r()*128,y=r()*128;if(commercialPaneReflectivity(index,x,y)===0)rect(x,y,.6+r()*1.6,.7,r()<.5?'rgba(255,255,255,.14)':'rgba(20,24,20,.09)')}
 return {cell,glow}
}
export function createHouseWindowMaterial(){
 const a=HOUSE_GLASS_ATLAS,c=canvas(a.columns*a.cellWidth,a.rows*a.cellHeight),em=canvas(c.width,c.height)
 for(let index=0;index<40;index++){
  const isDoor=index>=32,lit=!isDoor&&index>=16,style=Math.floor((index%16)/4),privacy=index%4,cell=canvas(128,128),mask=canvas(128,128),g=cell.getContext('2d')!,e=mask.getContext('2d')!,r=seeded(41271+index)
  const rect=(x:number,y:number,w:number,h:number,col:string)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
  const glow=(x:number,y:number,w:number,h:number,col:string)=>{e.fillStyle=col;e.fillRect(x,y,w,h)}
  const bevel=(x:number,y:number,w:number,h:number,light:string,dark:string)=>{rect(x,y,w,2,light);rect(x,y,2,h,light);rect(x,y+h-2,w,2,dark);rect(x+w-2,y,2,h,dark)}
  glow(0,0,128,128,'#000000')
  rect(0,0,128,128,'#595950');rect(3,2,122,124,'#d4d4cb');rect(7,5,114,118,'#eeeeE5');bevel(4,3,120,123,'#faf9ef','#92948d')
  rect(14,12,100,104,'#777d78');rect(17,15,94,99,'#303c3d')
  const glass=g.createLinearGradient(0,0,0,128);glass.addColorStop(0,'#a0b4bb');glass.addColorStop(.24,'#789098');glass.addColorStop(.51,'#42575b');glass.addColorStop(1,'#283d40')
  if(isDoor){
   const color=['#344d4b','#465a70','#785548','#b0b4aa','#565350','#52604b','#783f3b','#b1a087'][index-32]
   rect(19,14,90,112,color);bevel(19,14,90,112,'#a1a49c','#303c3a')
   if(index%3!==1){
    g.fillStyle=glass;g.fillRect(32,25,64,38);rect(30,23,68,3,'#b5b7a9');rect(30,62,68,3,'#3d4441')
    rect(62,25,4,38,'#b8b8ab');if(index%2===0)rect(32,43,64,3,'#b8b8ab')
   }else{rect(32,23,64,41,'#434c49');bevel(32,23,64,41,'#272d2c','#a3a79b')}
   for(const x of [29,66]){rect(x,76,33,38,color);bevel(x,76,33,38,'#373f3c','#979a90');bevel(x+4,80,25,30,'#a0a298','#343c3b')}
   rect(96,70,6,13,'#494e47');rect(97,72,5,5,'#c3a878')
  }else{
   g.fillStyle=glass;g.fillRect(19,17,90,95);if(lit)glow(19,17,90,95,'#866648')
   if(privacy===0||privacy===1){
    const fabric=privacy===0?'#bbb4a1':'#a0afa9',shadow=privacy===0?'#817d70':'#62736e'
    for(const x of [19,93]){rect(x,17,16,95,fabric);for(let k=2;k<16;k+=4)rect(x+k,17,1,95,shadow);if(lit)glow(x,17,16,95,'#665d43')}
   }else if(privacy===2){
    rect(19,17,90,69,'#b2b6aa');for(let y=20;y<86;y+=6){rect(19,y,90,1,'#717d75');rect(19,y+1,90,1,'#d3d2bf')}
    if(lit)glow(19,17,90,69,'#474233')
   }else{
    g.fillStyle='rgba(201,220,219,.27)';g.beginPath();g.moveTo(21,17);g.lineTo(41,17);g.lineTo(103,112);g.lineTo(91,112);g.closePath();g.fill()
   }
   // White painted sash with shaded rebate: 1-over-1, 6-over-6, ornate and paired picture windows.
   const bar=(x:number,y:number,w:number,h:number)=>{rect(x,y,w,h,'#d8dfd5');bevel(x,y,w,h,'#fafbf1','#919d95');glow(x,y,w,h,'#000000')}
   if(style===3){bar(61,15,7,100);bar(19,65,90,5)}
   else {bar(17,62,94,7);if(style===1||style===2){for(const x of [47,77])bar(x,15,3,style===2?48:100);bar(17,38,94,3);if(style===1)bar(17,89,94,3)}}
   bevel(16,13,96,102,'#6e7a75','#e4e8db')
   rect(6,116,116,6,'#f0eee3');rect(3,122,122,4,'#797d74')
   if(style===2){rect(4,3,120,5,'#f4f0e4');rect(9,8,110,3,'#b0b3a8')}
  }
  // Low-amplitude brush grain, not a photograph.
  for(let n=0;n<180;n++){const x=r()*128,y=r()*128;if(x<15||x>113||y<12||y>115)rect(x,y,1+r()*2,.6,r()<.5?'rgba(255,255,255,.17)':'rgba(40,50,45,.07)')}
  stamp(c,cell,index,a);stamp(em,mask,index,a)
 }
 for(let index=COMMERCIAL_CELL_START;index<COMMERCIAL_CELL_START+COMMERCIAL_CELL_COUNT;index++){const art=commercialWindowArt(index);stamp(c,art.cell,index,a);stamp(em,art.glow,index,a)}
 return new T.MeshStandardMaterial({color:0xffffff,map:packedHouseAtlas(c),emissive:0xffdeb0,emissiveMap:texture(em),emissiveIntensity:0,roughness:.55,metalness:.015,side:T.DoubleSide})
}
