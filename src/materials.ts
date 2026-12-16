import * as T from 'three'
import { seeded } from './world.ts'
type Kind='grass'|'asphalt'|'concrete'|'sandstone'|'brick'|'siding'|'roof'|'water'
function texture(kind:Kind){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d')!,r=seeded(1974+kind.length*41)
 const rgb=(v:number)=>'rgb('+v+','+v+','+v+')'
 const img=c.createImageData(256,256)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){let v=170+r()*50
 if(kind==='grass')v=150+r()*100+12*Math.sin(x*.11)*Math.sin(y*.09)
 if(kind==='asphalt')v=175+r()*45
 if(kind==='roof')v=160+r()*70
 let i=(y*256+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255}
 c.putImageData(img,0,0)
 if(kind==='brick'||kind==='sandstone'){
 const h=kind==='brick'?22:42,w=kind==='brick'?52:93;c.lineWidth=2
 for(let y=0,row=0;y<256;y+=h,row++){for(let x=-w;x<256;x+=w){let xx=x+(row%2)*w/2;c.fillStyle=rgb(174+Math.floor(r()*45));c.fillRect(xx+1,y+1,w-2,h-2);for(let k=0;k<55;k++){c.fillStyle='rgba(30,30,30,.09)';c.fillRect(xx+r()*w,y+r()*h,1+r()*3,1)}}c.strokeStyle='#91908b';c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke()}
 }else if(kind==='siding'||kind==='roof'){
  const h=kind==='siding'?22:36;for(let y=0;y<256;y+=h){c.strokeStyle='#777';c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke();c.strokeStyle='#ddd';c.beginPath();c.moveTo(0,y+2);c.lineTo(256,y+2);c.stroke()}
 }else if(kind==='concrete'){c.strokeStyle='#a2a2a2';c.strokeRect(0,0,256,256)}
 const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex
}
export function makeMaterials(){
 const standard=(kind:Kind,color:number,roughness=.9)=>new T.MeshStandardMaterial({map:texture(kind),color,roughness,side:T.DoubleSide})
 const wall=(kind:Kind)=>new T.MeshStandardMaterial({map:texture(kind),vertexColors:true,roughness:.88,side:T.DoubleSide})
 return {grass:standard('grass',0x637c43),asphalt:standard('asphalt',0x606064),concrete:standard('concrete',0xbfb6a2),park:standard('grass',0x799657),gravel:standard('concrete',0xaba08c),water:new T.MeshStandardMaterial({color:0x436e77,roughness:.31,metalness:.25,side:T.DoubleSide}),sandstone:wall('sandstone'),brick:wall('brick'),siding:wall('siding'),roof:wall('roof'),yellow:new T.MeshStandardMaterial({color:0xdec365,roughness:.9,side:T.DoubleSide}),white:new T.MeshStandardMaterial({color:0xdeddd1,roughness:.9,side:T.DoubleSide}),rail:new T.MeshStandardMaterial({color:0x49413a,roughness:.75,side:T.DoubleSide}),glass:new T.MeshStandardMaterial({color:0x273940,roughness:.19,metalness:.42}),frame:new T.MeshStandardMaterial({color:0xd8c7a8,roughness:.8}),door:new T.MeshStandardMaterial({color:0x51413b,roughness:.7}),metal:new T.MeshStandardMaterial({color:0x474c49,roughness:.5,metalness:.5})}
}
